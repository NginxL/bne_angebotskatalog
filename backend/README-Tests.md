# Backend Tests

The tests live next to the code they cover, in a `tests/` package inside the
directory they test.

```
backend/
├── conftest.py                      # fixtures shared by every test module
├── pytest.ini                       # test paths, asyncio mode
├── pyproject.toml                   # coverage settings
└── app/
    ├── tests/                       # app/*.py
    │   ├── authentik_mock.py        # fake Authentik (keys, JWKS, token endpoint) for the auth tests
    │   ├── test_auth.py             # token validation, permissions (auth.py)
    │   ├── test_column_types.py     # database/*.sql vs. the ORM (schema drift)
    │   ├── test_database.py         # connection settings, lazy engine/session
    │   ├── test_institutions_orm.py # relationships, defaults, CHECK constraints
    │   └── test_main.py             # /health, routers under /api, JWKS prefetch
    └── routers/
        └── tests/                   # app/routers/*.py
            ├── helpers.py           # seeding helpers and request bodies
            ├── test_agents.py
            ├── test_auth_router.py  # /api/auth: config, token exchange, me
            ├── test_errors.py       # fixed 400/500 texts, details only in the log
            ├── test_images.py       # logo / image uploads (app/images.py)
            ├── test_institutions.py
            ├── test_offers.py
            └── test_permissions.py  # who may call which write endpoint
```

`helpers.py` is named deliberately: `pytest.ini` only collects `test_*.py`, so
the module is not picked up as a test.

## Running Tests

There is no checked-in virtualenv. Create one once (Python ≥ 3.11, like the
backend image):

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

Then:

```bash
cd backend
.venv/bin/python -m pytest                        # everything (pytest.ini sets testpaths = app)
.venv/bin/python -m pytest app/routers/tests      # the API layer
.venv/bin/python -m pytest app/tests              # the data layer
```

`./run_tests.sh` runs `python -m pytest` from the backend directory with
whatever `python` is on the `PATH` (activate the venv first); extra arguments
are passed on to pytest.

Inside the backend container (`requirements.txt` includes the test
dependencies) the same works with `docker compose exec backend python -m pytest`.
The container only mounts `backend/`, so `test_column_types.py` is skipped
there - it needs `database/`.

## Test Configuration

Tests use SQLite instead of MariaDB, with tables created from the ORM. There
are two levels, with one fixture set each (all in `backend/conftest.py`):

- **HTTP level** (`app/routers/tests/`, `app/tests/test_main.py`): a fresh
  database file per test via `api_engine` / `api_session_factory`, reached
  through an `httpx.AsyncClient` (the `client` fixture). Rows are seeded with
  the helpers in `app/routers/tests/helpers.py`.
- **Unit level** (`app/tests/test_institutions_orm.py`): the shared in-memory
  `db_session`. It keeps committed rows between tests, so every test uses its
  own IDs.

`get_async_session` is replaced with the per-test database through
`app.dependency_overrides` by the `client` fixture. Patching the dependency
callables with `unittest.mock.patch` does **not** work, because FastAPI
resolves `Depends(...)` at route-registration time.

Authentication (see `README-OAuth2-OIDC.md`):

- `as_user(user)` / `as_redaktion` override only `get_current_user`, so the real
  permission checks run. `REDAKTION_USER`, `AGENT_USER` (matches the agent
  `seed_agent` creates) and `OUTSIDER_USER` are in `conftest.py`.
- The autouse fixture `no_authentik` removes every `AUTHENTIK_*` variable and the
  cached keys, so a test never depends on the environment it runs in.
  `authentik_env` configures Authentik; `fake_authentik` also answers its HTTP
  calls.

SQLite enforces CHECK constraints, and `sqlite_engine` in `conftest.py` turns
on foreign keys, which SQLite leaves off by default. Allowed values (types,
units, locations) are lookup-table references, so an unknown one fails with
`FOREIGN KEY constraint failed`.

## Schema drift (`test_column_types.py`)

Because the tests run on ORM-created tables, an ORM that disagrees with
`database/*.sql` makes them test a schema MariaDB doesn't have. The module
parses every `CREATE TABLE` in `database/*.sql` and compares, per table:
columns, primary key, nullability, type family, foreign keys (with
`ON DELETE`), the `IN (...)` value lists of CHECK constraints (there should be
none left) and UNIQUE constraints, and the rows the SQL inserts into the lookup
tables against `LOOKUP_VALUES` in `app/institutions.py`. It also fails on a
CHECK that uses a column a foreign-key action changes (`ON UPDATE CASCADE`,
`SET NULL`, ...): MariaDB refuses such a table, SQLite doesn't. And it requires the
other single-column primary keys to be UUIDs with a
Python-side default (the backend generates them) and nothing to be
`AUTO_INCREMENT`.

## Known defects

Known bugs are pinned with `xfail(strict=True)`: the test asserts the
behaviour the code *should* have, so a normal run reports them as `xfailed`.
None are pinned at the moment:

```
243 passed
```

Those xfails are pinned defects, not a flaky-test allowance. When a bug is
fixed, its tests pass, which `strict` turns into a failure - remove the
markers in the same change. `pytest --runxfail` shows why each one fails.

## Measuring coverage

```bash
cd backend
.venv/bin/python -m pytest --cov=app --cov-report=html --cov-report=term-missing
```

SQLAlchemy's async layer runs parts of the request inside greenlets, which
coverage.py does not trace by default. `pyproject.toml` sets
`concurrency = ["greenlet", "thread"]`, without which the endpoint bodies would
be reported as uncovered even though they ran. It also excludes the test
packages from the report.
