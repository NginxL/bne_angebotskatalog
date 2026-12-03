# AGENTS.md

BNE offer catalogue: FastAPI backend (`backend/app`), React 19 + Vite + TS frontend (`frontend/src`), MariaDB
(`database/`), nginx (`nginx/conf`). No CI, no pre-commit hooks: run the checks below yourself.

## Commands

Backend (from `backend/`, with the venv: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`):
- All tests: `.venv/bin/python -m pytest -q` (`testpaths = app`). A few seconds, no DB or services needed.
- Focused: `.venv/bin/python -m pytest app/routers/tests/test_permissions.py -k agent`
- Coverage: `.venv/bin/python -m pytest -q --cov=app --cov-report=term-missing` (`pyproject.toml` sets
  `concurrency = ["greenlet", "thread"]` and `branch = true`; without greenlet, async endpoint bodies look uncovered).
- `task test` / `task test:cov` use `backend/.venv`. `run_tests.sh` uses whatever `python` is on the `PATH`.
- No backend linter or type checker.
- Expected result: `492 passed`, no xfails and no warnings summary.

Frontend (from `frontend/`, after `npm ci` on the machine that runs it):
- `npm test` (Jest 30, ts-jest, jsdom); one file: `npx jest src/components/auth/__tests__/Callback.test.tsx`
- `npm run lint` is clean; keep it that way. Type check + build: `npm run build` (`tsc -b && vite build`).
- Coverage: `npm run test:coverage`.

Dev stack: `task dev:up` (= `docker compose -f docker-compose.dev.yml up -d --build`, then Vite on the host with
`--host 0.0.0.0`). nginx on `${PORT}` proxies `/` to `host.docker.internal:5173`. Prod: `docker compose up -d --build`.
Dev and prod share container names (`bne_*`) and the DB volume.

## Backend gotchas

- Tests run on SQLite/aiosqlite, with tables created from the ORM (`Base.metadata.create_all`, which also fills the
  lookup tables). `conftest.py`'s `sqlite_engine` turns on foreign keys, so an unknown type fails like on MariaDB.
  Fixtures are in `backend/conftest.py` (root, on purpose):
  - HTTP tests: `client` + `api_session_factory` (fresh DB file per test), seed with
    `app/routers/tests/helpers.py` (`seed_address`, `seed_institution`, `seed_offer`, `seed_agent`). Name rows with
    `uid(n)` (a fixed UUID string, as the API sends it); ORM attributes are `uuid.UUID`, so compare `str(row.id)`.
  - Unit tests: the shared in-memory `db_session` keeps committed rows between tests; let the ORM generate the IDs.
- IDs: every primary key is a UUIDv4 that the ORM generates on create (`uuid_primary_key()` and the `Uuid` column
  type in `app/institutions.py`, MariaDB `UUID` in the SQL). Schemas and path parameters are `uuid.UUID`, so a
  malformed ID answers 422. Lists are ordered by name, not by ID.
- Override DB and auth only through `app.dependency_overrides` (`client`, `as_user`); `unittest.mock.patch` on a
  `Depends` callable does nothing.
  - `as_user(CurrentUser(...))` / `as_redaktion` override only `get_current_user`, so the real permission checks run.
  - Users: `REDAKTION_USER`, `AGENT_USER` (matches `seed_agent`'s default email) and `OUTSIDER_USER` in `conftest.py`.
- Auth tests:
  - The autouse `no_authentik` fixture clears every `AUTHENTIK_*` variable and the JWKS cache.
  - `authentik_env` configures Authentik. `fake_authentik` (`app/tests/authentik_mock.py`) also answers its HTTP
    calls with real RSA keys through `monkeypatch.setattr(auth, "http_client", …)`, so tests can send real Bearer
    tokens.
- Permissions (`app/auth.py`):
  - Group `redaktion` may write everything.
  - An agent (an `agent` row whose `email` matches the token, case-insensitive) may edit their institution and its
    offers. One login = one agent = one institution (`agent.email` is unique, stored lower-cased); an institution
    can have several agents. `GET /api/auth/me` returns `agent_id` and `institution_id`.
  - Every new write endpoint needs `require_redaktion` or `get_editor` + `editor.ensure_can_edit(institution_id)`
    (or `ensure_can_edit_agent(agent_id)`), and rows in `test_permissions.py`'s matrix.
  - Agent reads use `get_optional_editor` (phone only for editors); `as_user` overrides `get_optional_user` too.
- Search: `POST /api/search/` calls `search(query, db)` in `app/search.py`, a keyword mock that the LLM replaces
  later (prototype.md phase E). Keep the response shape (`SearchResponse`: `offer_id`, `score`, `reason` per hit,
  prototype.md D11); the frontend shows the offers with their `reason`.
- Address and link rows are owned by one institution / agent / offer, written nested (`routers/owned.py`), and
  deleted with it. Images change only through `PUT/DELETE …/logo|image` (`app/images.py`), which delete replaced
  files; tests monkeypatch `images.UPLOAD_DIR` to a `tmp_path` subfolder.
- Without `AUTHENTIK_*` the app starts, reads work, and writes answer 503. Error details go to the log, not the
  response: a constraint violation answers 400 `Constraint violation`, anything else 500 `Internal server error`
  (`app/routers/tests/test_errors.py`).
- `ASGITransport` re-raises unhandled exceptions, so a 500 from an uncaught error surfaces as an exception in the
  test. The routers catch everything and answer 500, so their 500s do come back as responses.
- `app/database.py` creates the engine lazily, so importing the app needs no DB settings. Keep it that way.
- Routers are mounted under `/api` (`app/main.py`). `test_main.py` asserts that nothing but `/health` lives outside
  it.
- Tests live in `tests/` packages next to the code. Non-test modules there must not be named `test_*.py`
  (`helpers.py`, `authentik_mock.py`).

## Database

- No migrations. `database/30_institutions-init.sql` is the schema and `app/institutions.py` must match it:
  `app/tests/test_column_types.py` parses the SQL and fails on drift. Seed data: `40_institutions-seed.sql`
  (`INSERT IGNORE`, fixed IDs).
- Seed rows refer to demo images (`/public/demo-*.png`) from `assets/images/` (drawn by
  `assets/make_demo_images.py`); `task demo:images` copies them into `backend/public/`, `task dev:up` does it too.
- Init scripts run only on an empty volume. Reset dev with `docker compose -f docker-compose.dev.yml down -v`.
- The DB and its user (`institutions`) come from the MariaDB entrypoint variables in compose. There is no
  `00_init.sh` (see `database/README.md` for why).
- Charset `utf8mb4`. Key/index value columns are `VARCHAR` (MariaDB can't key `TEXT`).

## Frontend gotchas

- All HTTP goes through `src/api/request.ts` (`request()`, `ApiError` with the backend's `detail`). Paths are
  relative to `/api`; there are no env settings (`import.meta.env` is unused, which keeps ts-jest happy).
- Types: `src/types/models.ts` mirrors the backend's `*Out` schemas, `src/types/enums.ts` the SQL lookup tables,
  `src/types/labels.ts` their German labels (a test fails when a value has none). Offer texts (duration, cost, …) are
  in `utils/format.ts`.
- `request()` answers `undefined` for 204 and leaves the content type to the browser for `FormData` (image uploads).
- Pages load single rows with `hooks/useAsync.ts` (memoize the loader with `useCallback`/`useMemo`; a new loader
  starts a new call). The Redux slices hold only the full institution and offer lists of the start page.
- Edit buttons follow `utils/permissions.ts` (`isRedaktion`, `canEditInstitution`, `canEditAgent`); the backend
  still checks every write. Deletes use `components/form/DeleteButton.tsx` (`ConfirmDialog` + `hooks/useDelete.ts`).
- Pages behind the login wrap their content in `RequireAuth` (`allowed(me)`, children may be a function of the
  session). Forms: `components/form/` (fields, `values.ts` for string state ↔ request body), `hooks/useSubmit.ts`,
  `noValidate` with own German checks that mirror the SQL rules. Images upload only for existing rows (D3).
- Show API errors through `components/common/errorText.ts`, which maps the backend's fixed `detail` texts to German;
  add new backend texts there.
- UI texts and URLs are German (`/institutionen/:id`, `/angebote/:id`, `?suche=`); code and tests English.
- Store: `makeStore(preloaded)` for tests. The app `store` persists only `auth.session`, to `sessionStorage`
  (`store/sessionStorage.ts`).
- Login: `components/auth/` (`AuthProvider` in `App.tsx`, `loginFlow.ts` with state + PKCE, `Callback` on
  `/callback`, `UserMenu` in the header). The redirect goes through `browser.assign` so tests can spy on it.
- Tests:
  - They go in `__tests__/` next to the source. Query by role or label. Use `fireEvent`: `@testing-library/user-event`
    isn't installed.
  - Pages with routes and login: `renderRoutes({ path: element }, route, user)` + `await authLoaded()`, and
    `currentLocation()` for where navigation went (mock `api/auth`'s `getAuthConfig`).
  - Helpers in `src/test/utils.tsx`: `renderWithProviders(ui, { preloadedState, route, withAuth })`, `mockFetch`,
    `jsonResponse` and the fixtures `institution()`, `offer()`, `agent()`, `authConfig()`, `me()`, `session()`.
  - Anything rendering `AuthProvider` fetches `/api/auth/config`: mock `api/auth` and wait for
    `store.getState().auth.config` before the test ends, or React prints act() warnings.
  - A clean run prints no console output.
- ts-jest type-checks tests with `noUnusedLocals`/`noUnusedParameters`.
- Asset imports (`*.svg`, images) are mapped to a string stub (`src/test/fileStub.cjs`), like Vite's URLs.
- jsdom has no `crypto.subtle`; `src/testSetup.cjs` installs Node's webcrypto (PKCE needs it).

## Stale docs to ignore

- `upgradeDevStack.md` is the log of the dev-stack upgrade. Early sections describe intermediate states (e.g. "the
  prod stack is broken until §7", `.example.env`); the final state is in the READMEs.
- `.env.example` may lag behind the variables in `README.md` → Configuration; the README is right.
