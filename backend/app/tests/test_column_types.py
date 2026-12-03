"""Drift between `database/*.sql` (the source of truth) and `app/institutions.py`.

The tests run against SQLite tables created from the ORM, so an ORM that
disagrees with the SQL makes them test a schema MariaDB doesn't have. This
module parses the `CREATE TABLE` statements and compares, per table: the
columns, the primary key, nullability, the type family, foreign keys, the
`IN (...)` value lists of CHECK constraints and UNIQUE constraints. It also
compares the rows the SQL inserts into the lookup tables with `LOOKUP_VALUES`.

Known drift is pinned with `xfail(strict=True)` and listed in found_bugs.md.
When it is fixed, the test passes, `strict` turns that into a failure, and
the marker has to be removed in the same change.

The `database/` directory is not part of the backend container's bind mount,
so inside the container this module is skipped.
"""

import re
from pathlib import Path

import pytest
import sqlalchemy as sa

from app.institutions import LOOKUP_LENGTH, LOOKUP_VALUES, Base, Uuid

DATABASE_DIR = Path(__file__).resolve().parents[3] / "database"

if not DATABASE_DIR.is_dir():
    pytest.skip(f"{DATABASE_DIR} not found", allow_module_level=True)

TYPE_FAMILIES = {
    "uuid": ("UUID",),
    "integer": ("INTEGER", "INT", "BIGINT", "SMALLINT"),
    "text": ("TEXT", "VARCHAR", "CHAR", "MEDIUMTEXT", "LONGTEXT"),
    "boolean": ("BOOLEAN", "BOOL", "TINYINT"),
    "float": ("REAL", "FLOAT", "DOUBLE", "DECIMAL"),
}
TABLE_CONSTRAINT_KEYWORDS = ("CHECK", "PRIMARY", "UNIQUE", "FOREIGN", "CONSTRAINT", "KEY", "INDEX")
CREATE_TABLE = re.compile(r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?\s*\(", re.IGNORECASE)
IN_LIST = re.compile(r"(\w+)\s+IN\s*\(\s*('[^)]*)\)", re.IGNORECASE)
REFERENCES = re.compile(
    r"REFERENCES\s+`?(\w+)`?\s*\(\s*`?(\w+)`?\s*\)",
    re.IGNORECASE | re.DOTALL,
)
FK_ACTION = r"ON\s+{}\s+(SET\s+NULL|SET\s+DEFAULT|CASCADE|RESTRICT|NO\s+ACTION)"
# Foreign-key actions that change the referencing column
CHANGING_ACTIONS = {("UPDATE", "CASCADE"), ("UPDATE", "SET NULL"), ("UPDATE", "SET DEFAULT"),
                    ("DELETE", "SET NULL"), ("DELETE", "SET DEFAULT")}
FOREIGN_KEY_COLUMN = re.compile(r"FOREIGN\s+KEY\s*\(\s*`?(\w+)`?\s*\)", re.IGNORECASE)
LOOKUP_INSERT = re.compile(
    r"INSERT\s+(?:IGNORE\s+)?INTO\s+`?(\w+)`?\s*\(\s*name\s*\)\s*VALUES\s*(.*?);", re.IGNORECASE | re.DOTALL,
)


def _split_top_level(body: str) -> list[str]:
    """Split a CREATE TABLE body at the commas outside parentheses."""
    items, depth, current = [], 0, []
    for char in body:
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        if char == "," and depth == 0:
            items.append("".join(current).strip())
            current = []
        else:
            current.append(char)
    items.append("".join(current).strip())
    return [item for item in items if item]


def _closing_paren(sql: str, start: int) -> int:
    depth = 0
    for index in range(start, len(sql)):
        if sql[index] == "(":
            depth += 1
        elif sql[index] == ")":
            depth -= 1
            if depth == 0:
                return index
    raise ValueError("unbalanced parentheses")


def _type_family(type_name: str) -> str:
    for family, names in TYPE_FAMILIES.items():
        if type_name.upper() in names:
            return family
    raise ValueError(f"unknown SQL type {type_name}")


def _values(raw: str) -> frozenset[str]:
    return frozenset(re.findall(r"'([^']*)'", raw))


def _action(event: str, item: str) -> str | None:
    match = re.search(FK_ACTION.format(event), item, re.IGNORECASE)
    return " ".join(match.group(1).upper().split()) if match else None


def _foreign_key(column: str, item: str) -> tuple | None:
    reference = REFERENCES.search(item)
    if not reference:
        return None
    target_table, target_column = reference.groups()
    return column, target_table, target_column, _action("UPDATE", item), _action("DELETE", item)


def _parse_sql_tables() -> dict[str, dict]:
    tables = {}
    for path in sorted(DATABASE_DIR.glob("*.sql")):
        sql = re.sub(r"--[^\n]*", "", path.read_text(encoding="utf-8"))
        for match in CREATE_TABLE.finditer(sql):
            open_paren = match.end() - 1
            body = sql[open_paren + 1:_closing_paren(sql, open_paren)]
            table = {
                "columns": {}, "primary_key": set(), "foreign_keys": set(),
                "in_lists": {}, "unique": set(), "checks": [],
            }
            for item in _split_top_level(body):
                for column, raw in IN_LIST.findall(item):
                    table["in_lists"][column] = _values(raw)
                if check := re.search(r"\bCHECK\s*\(", item, re.IGNORECASE):
                    table["checks"].append(item[check.start():])
                first_word = item.split()[0].upper()
                if first_word in TABLE_CONSTRAINT_KEYWORDS:
                    columns = re.search(r"\(([^)]*)\)", item)
                    names = frozenset(c.strip(" `") for c in columns.group(1).split(",")) if columns else None
                    if first_word == "PRIMARY":
                        table["primary_key"] = set(names)
                    elif first_word == "UNIQUE":
                        table["unique"].add(names)
                    elif first_word == "FOREIGN":
                        table["foreign_keys"].add(
                            _foreign_key(FOREIGN_KEY_COLUMN.search(item).group(1), item)
                        )
                    continue
                name, type_name = item.split()[0].strip("`"), re.match(r"\w+", item.split()[1]).group()
                flags = " ".join(item.upper().split())
                is_primary = "PRIMARY KEY" in flags
                table["columns"][name] = {
                    "family": _type_family(type_name),
                    "nullable": not (is_primary or "NOT NULL" in flags),
                    "auto_increment": "AUTO_INCREMENT" in flags,
                }
                if is_primary:
                    table["primary_key"].add(name)
                if re.search(r"\bUNIQUE\b", flags):
                    table["unique"].add(frozenset([name]))
                if foreign_key := _foreign_key(name, item):
                    table["foreign_keys"].add(foreign_key)
            tables[match.group(1)] = table
    return tables


def _parse_sql_lookup_rows() -> dict[str, frozenset[str]]:
    rows = {}
    for path in sorted(DATABASE_DIR.glob("*.sql")):
        sql = re.sub(r"--[^\n]*", "", path.read_text(encoding="utf-8"))
        for table, values in LOOKUP_INSERT.findall(sql):
            rows[table] = rows.get(table, frozenset()) | _values(values)
    return rows


def _orm_family(column: sa.Column) -> str:
    if isinstance(column.type, Uuid):
        return "uuid"
    for family, sa_type in (
        ("boolean", sa.Boolean), ("integer", sa.Integer), ("float", sa.Float), ("text", sa.String),
    ):
        if isinstance(column.type, sa_type):
            return family
    raise ValueError(f"unknown ORM type {column.type!r}")


def _parse_orm_table(table: sa.Table) -> dict:
    in_lists, unique = {}, set()
    for constraint in table.constraints:
        if isinstance(constraint, sa.CheckConstraint):
            for column, raw in IN_LIST.findall(str(constraint.sqltext)):
                in_lists[column] = _values(raw)
        elif isinstance(constraint, sa.UniqueConstraint):
            unique.add(frozenset(c.name for c in constraint.columns))
    unique |= {frozenset([c.name]) for c in table.columns if c.unique}
    return {
        "columns": {
            c.name: {"family": _orm_family(c), "nullable": c.nullable}
            for c in table.columns
        },
        "primary_key": {c.name for c in table.primary_key.columns},
        "foreign_keys": {
            (fk.parent.name, fk.column.table.name, fk.column.name,
             fk.constraint.onupdate.upper() if fk.constraint.onupdate else None,
             fk.ondelete.upper() if fk.ondelete else None)
            for fk in table.foreign_keys
        },
        "in_lists": in_lists,
        "unique": unique,
    }


SQL_TABLES = _parse_sql_tables()
SQL_LOOKUP_ROWS = _parse_sql_lookup_rows()
ORM_TABLES = {name: _parse_orm_table(table) for name, table in Base.metadata.tables.items()}


def _xfail(reason: str):
    return pytest.mark.xfail(strict=True, reason=reason)


def _tables(known_drift: dict[str, pytest.MarkDecorator] | None = None):
    known_drift = known_drift or {}
    return [
        pytest.param(name, id=name, marks=known_drift.get(name, ()))
        for name in sorted(SQL_TABLES)
    ]


def _common_columns(table: str) -> list[str]:
    return sorted(SQL_TABLES[table]["columns"].keys() & ORM_TABLES[table]["columns"].keys())


def test_sql_files_define_tables():
    assert SQL_TABLES, f"no CREATE TABLE found in {DATABASE_DIR}/*.sql"


def test_same_tables():
    assert sorted(ORM_TABLES) == sorted(SQL_TABLES)


@pytest.mark.parametrize("table", _tables())
def test_columns(table):
    assert sorted(ORM_TABLES[table]["columns"]) == sorted(SQL_TABLES[table]["columns"])


@pytest.mark.parametrize("table", _tables())
def test_primary_key(table):
    assert ORM_TABLES[table]["primary_key"] == SQL_TABLES[table]["primary_key"]


@pytest.mark.parametrize("table", _tables())
def test_nullability(table):
    mismatches = {
        column: (SQL_TABLES[table]["columns"][column]["nullable"],
                 ORM_TABLES[table]["columns"][column]["nullable"])
        for column in _common_columns(table)
        if SQL_TABLES[table]["columns"][column]["nullable"]
        != ORM_TABLES[table]["columns"][column]["nullable"]
    }
    assert mismatches == {}, "column: (SQL nullable, ORM nullable)"


@pytest.mark.parametrize("table", _tables())
def test_type_family(table):
    mismatches = {
        column: (SQL_TABLES[table]["columns"][column]["family"],
                 ORM_TABLES[table]["columns"][column]["family"])
        for column in _common_columns(table)
        if SQL_TABLES[table]["columns"][column]["family"]
        != ORM_TABLES[table]["columns"][column]["family"]
    }
    assert mismatches == {}, "column: (SQL type, ORM type)"


@pytest.mark.parametrize("table", _tables())
def test_foreign_keys(table):
    assert ORM_TABLES[table]["foreign_keys"] == SQL_TABLES[table]["foreign_keys"]


@pytest.mark.parametrize("table", _tables())
def test_check_value_lists(table):
    assert ORM_TABLES[table]["in_lists"] == SQL_TABLES[table]["in_lists"]


def test_allowed_values_are_lookup_tables_not_check_lists():
    assert {
        f"{name}.{column}": values
        for name, table in SQL_TABLES.items()
        for column, values in table["in_lists"].items()
    } == {}


@pytest.mark.parametrize("table", _tables())
def test_no_check_on_a_column_that_a_foreign_key_action_changes(table):
    """MariaDB refuses such a table (error 1901); SQLite, which the tests use, allows it."""
    changed = {
        column
        for column, _, _, on_update, on_delete in SQL_TABLES[table]["foreign_keys"]
        if {("UPDATE", on_update), ("DELETE", on_delete)} & CHANGING_ACTIONS
    }
    assert sorted(
        column for column in changed
        for check in SQL_TABLES[table]["checks"]
        if re.search(rf"\b{column}\b", check)
    ) == []


def test_lookup_rows():
    assert SQL_LOOKUP_ROWS == {name: frozenset(values) for name, values in LOOKUP_VALUES.items()}


def test_lookup_values_fit_their_columns():
    assert [value for values in LOOKUP_VALUES.values() for value in values if len(value) > LOOKUP_LENGTH] == []


@pytest.mark.parametrize("table", _tables())
def test_unique_constraints(table):
    assert ORM_TABLES[table]["unique"] == SQL_TABLES[table]["unique"]


def test_nothing_is_auto_increment():
    """The backend generates the primary keys, not the database."""
    assert sorted(
        f"{name}.{column}"
        for name, table in SQL_TABLES.items()
        for column, info in table["columns"].items()
        if info["auto_increment"]
    ) == []


@pytest.mark.parametrize(
    "table",
    sorted(name for name, table in ORM_TABLES.items() if len(table["primary_key"]) == 1 and name not in LOOKUP_VALUES),
)
def test_single_primary_keys_are_generated_uuids(table):
    (column,) = Base.metadata.tables[table].primary_key.columns
    assert isinstance(column.type, Uuid)
    assert column.default is not None and column.default.is_callable
