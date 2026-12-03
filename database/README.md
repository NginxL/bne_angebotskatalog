# Database

MariaDB schema and seed data for the BNE-Angebotskatalog. Docker Compose mounts
this directory at `/docker-entrypoint-initdb.d` of the `db` container, so the
scripts run in name order — but only on an **empty** `db_data` volume.

## Database and user

The official MariaDB entrypoint creates them before it runs the scripts, from
the `db` service's environment in `docker-compose.yml`:

| Database       | User           | Password                                           | Used by |
|----------------|----------------|----------------------------------------------------|---------|
| `institutions` | `institutions` | `INSTITUTIONS_DB_PASSWORD` (as `MARIADB_PASSWORD`) | Backend |

The user gets `ALL` on `institutions` only. `MARIADB_ROOT_PASSWORD` sets the
root password. Both variables come from the root `.env`; compose refuses to
start without `INSTITUTIONS_DB_PASSWORD`.

Vereinsverwaltung creates its three databases with a sourced `00_init.sh`
instead. That pattern isn't used here: with one database the entrypoint
variables are enough, and on Docker Desktop for Mac the entrypoint's `[ -x ]`
check is true for root on bind-mounted files, so it tries to *execute* the
non-executable script and the init aborts with "Permission denied".

## Scripts

| Script                     | Purpose |
|----------------------------|---------|
| `30_institutions-init.sql` | Sets the database to `utf8mb4`, creates the app tables. **The source of truth for the schema.** |
| `40_institutions-seed.sql` | Mock data for development with fixed IDs (`INSERT IGNORE`). |

The numbering follows Vereinsverwaltung: `00_` users and databases (unused
here, see above), `30_` app schema, then data.

`INSERT IGNORE` keeps the seed re-runnable, but it also turns errors such as a
CHECK violation into warnings and skips the row. After changing the seed data,
compare the row counts with the file.

The seed is mock data, free to change. Its agents are invented: one email per
agent, `@example.org`. To log in as an agent in dev, give an Authentik user one
of those emails. Every address and link row belongs to exactly one institution,
agent or offer; the API creates and deletes them together with their owner.

Some institutions, offers and agents refer to demo images (`/public/demo-*.png`).
The files are in `assets/images/`; `task dev:up` copies them into the upload
folder (`task demo:images`, prod: `task demo:images:prod`). Rows without an image
show a placeholder.

## Schema

- `link_type`, `institution_type`, `offer_type`, `recurrence_unit`,
  `cost_type`, `currency`, `location` — lookup tables of the allowed values,
  keyed by the value (`name VARCHAR(32)`); filled by the init script, not the seed
- `address`, `link` — shared by institutions, agents and offers
- `institution` — the providers
- `agent` — contact persons of an institution. One login = one agent: the
  token email finds the row, so `email` is unique (stored trimmed and
  lower-cased). An institution can have several agents.
- `offer` — the offers; timeframe and cost are flattened into `timeframe_*` and `cost_*` columns
- `offer_location`, `offer_target_group`, `offer_sdg` — the multi-valued attributes of an offer, with a composite primary key `(offer_id, value)`

Conventions:

- Single-column primary keys and the foreign keys to them are MariaDB `UUID`
  columns. The backend generates the IDs (UUIDv4) on create; the API never
  accepts an ID for a new row. The seed uses fixed UUIDs whose first block
  names the table: `a…` address, `b…` link, `c…` institution, `d…` agent,
  `e…` offer.
- Foreign keys are declared as table-level `FOREIGN KEY` clauses.
- Value columns that are part of a key or index are `VARCHAR`: MariaDB can't
  key a `TEXT` column without a prefix length.
- Allowed values (types, units, locations, currency) are rows of a lookup table;
  the column using them is a `VARCHAR(32)` foreign key with `ON UPDATE RESTRICT
  ON DELETE RESTRICT`, so a value in use can't be renamed or removed. Not
  `CASCADE`: MariaDB refuses a CHECK on a column that a foreign-key action
  changes (error 1901), and offer CHECKs use `cost_type` and
  `timeframe_recurrence_unit`. A new value is an `INSERT` into the lookup table
  plus the same value in `LOOKUP_VALUES` (`backend/app/institutions.py`), in
  `frontend/src/types/enums.ts` and a German label in `labels.ts`.
- Other rules (lengths, ranges, combinations) are CHECK constraints.

### Changing the schema

1. Change `30_institutions-init.sql` (and the seed data if needed).
2. Change the ORM in `backend/app/institutions.py` to match.
   `backend/app/tests/test_column_types.py` parses the SQL and fails on drift
   (columns, keys, nullability, types, foreign keys, UNIQUE, lookup rows).
3. Recreate the dev database (below). There are no migrations.

## Changing a password

The init scripts only run on an empty volume, so changing `.env` later has no
effect on the database. Change the password in MariaDB **and** in `.env`:

```bash
docker exec -it bne_db mariadb -u root -p \
  -e "ALTER USER 'institutions'@'%' IDENTIFIED BY 'new_password';"
# then update INSTITUTIONS_DB_PASSWORD in .env and restart the backend
```

## Resetting the dev database

Drop the volume; the next start runs all scripts again:

```bash
docker compose -f docker-compose.dev.yml down -v
```

The prod stack (`docker-compose.yml`) uses the same volume name; never run
`down -v` there unless you mean to delete the data. Prod schema changes are
manual `ALTER` statements.

## Prod schema changes

Apply in order on a prod database created before the change.

### Agent photo and unique agent email (prototype.md A1)

```sql
UPDATE agent SET email = LOWER(TRIM(email));
-- Must return no rows; give duplicates their own email (one login per agent) first:
SELECT email, COUNT(*) FROM agent GROUP BY email HAVING COUNT(*) > 1;
ALTER TABLE agent
    MODIFY email VARCHAR(255) NOT NULL CHECK (length(trim(email)) > 0),
    ADD UNIQUE (email),
    ADD COLUMN image_url TEXT AFTER email;
```
