---
description: Writes pytest tests for a backend file until it reaches 100 % statement and branch coverage with the full backend suite passing. Use for "add backend tests for X" tasks.
mode: all
permission:
  edit: allow
  webfetch: allow
  bash:
    "*": allow
    "git commit *": deny
    "git push *": deny
    "git reset *": ask
    "git rebase *": ask
    "git checkout *": ask
    "git restore *": ask
    "git clean *": deny
    "git push --force*": deny
    "rm -rf *": ask
    "docker compose * down -v*": ask
    "pip install *": allow
    "*/pip install *": allow
---

# Task: add tests for `${filePath}`

Write pytest tests for `${filePath}` (relative to `backend/`). Don't stop until:

- coverage of `${filePath}` is **100 %** for statements and branches,
- the **whole** backend suite passes (`.venv/bin/python -m pytest -q`), and
- your tests add no warnings (the summary may only hold the known Pydantic deprecations from `models.py` and `routers/offers.py`).

Don't change production code to make coverage easier, except for a real bug (see "Unreachable code / bugs"). No `# pragma: no cover`. Don't change `pytest.ini`, `pyproject.toml`, `requirements.txt`, the behaviour of the root `conftest.py` fixtures, or `database/*.sql`.

## Project facts

- Commands run in `backend/` with the venv (`python3 -m venv .venv && .venv/bin/pip install -r requirements.txt` once).
- pytest with `pytest-asyncio` in `asyncio_mode = auto`: `async def test_…` needs no marker. `testpaths = app`, `python_files = test_*.py`. The suite takes a few seconds and needs no DB, Docker or network.
- Tests run on SQLite (aiosqlite) with tables from `Base.metadata.create_all` (`app/institutions.py`). SQLite enforces CHECK constraints but **not foreign keys**, and has no MariaDB charset or length rules.
- Source layout (`app/`):
  - `main.py`: routers under `/api`, `/health`, `/public` mount, `lifespan` → `prefetch_jwks`
  - `database.py`: lazy engine, `get_async_session`
  - `institutions.py`: ORM; `models.py`: Pydantic
  - `auth.py`: `AuthentikSettings`, `JwksCache`, `validate_token`, `get_current_user`, `Editor`, `get_editor`, `require_redaktion`
  - `images.py`: image uploads (`store_image`, `replace_image`, `clear_image`, `remove_images`)
  - `routers/`: `institution`, `offers`, `agents`, `auth`, `owned` (nested address / link rows)
- Permissions: group `redaktion` may write everything. An agent (`agent.email` = token email, case-insensitive; one login = one agent) may edit their institution, its offers and their own agent row.

## Fixtures and helpers

Root `backend/conftest.py`:

- **HTTP tests:** `client` (httpx `AsyncClient` over ASGI, per-test SQLite file; the lifespan doesn't run). `api_session_factory` is a session factory on the same DB, for seeding and for re-reading what an endpoint wrote (`async with api_session_factory() as session:`).
- **Auth:**
  - `as_user(CurrentUser(...))` overrides only `get_current_user` and `get_optional_user`, so the real permission logic runs. `as_redaktion` logs in as `REDAKTION_USER`.
  - Users: `REDAKTION_USER`, `AGENT_USER` (email `agent@example.org`, the default of `seed_agent`), `OUTSIDER_USER`.
  - The autouse `no_authentik` fixture removes `AUTHENTIK_*` and clears `jwks_cache`. `authentik_env` sets them.
  - `fake_authentik` = `authentik_env` + `FakeAuthentik` (`app/tests/authentik_mock.py`): real RSA keys, a JWKS endpoint, a token endpoint, `rotate()`, `token(**claims)` (a claim set to `None` is left out), switches for `jwks_status`, `token_status` and `network_error`, and counters (`jwks_calls`, `token_requests`).
- **Unit tests:** `db_session` on a shared in-memory engine that **keeps committed rows between tests**. Use IDs no other test uses, or use `api_session_factory` instead.
- **Seed helpers** (`app/routers/tests/helpers.py`, all commit): `seed_address`, `seed_institution`, `seed_offer`, `seed_agent`; bodies: `address_payload`, `institution_payload`, `offer_payload`, `agent_payload`.

## Conventions (follow the existing tests)

- Tests live in a `tests/` package next to the code (`app/foo.py` → `app/tests/test_foo.py`, `app/routers/x.py` → `app/routers/tests/test_x.py`). Extend an existing file instead of duplicating it. Non-test modules there must not be named `test_*.py`.
- Start each module with a docstring that says what it pins down.
- Override dependencies only through `app.dependency_overrides` (done by `client` / `as_user`). `unittest.mock.patch` on a `Depends(...)` callable does nothing, because FastAPI resolves it when the route is registered.
- `pytest.mark.parametrize` with `pytest.param(..., id=...)` for matrices. Permission matrix: `app/routers/tests/test_permissions.py`.
- Assert status **and** body (`assert response.status_code == 403, response.text`), and re-read the DB after writes.
- `monkeypatch` for env vars and module attributes. `tmp_path` for files, but put uploads in a **subfolder**: the per-test SQLite file lives in `tmp_path` too.
- Examples to copy from:
  - CRUD over HTTP: `app/routers/tests/test_institutions.py`, `test_offers.py`
  - permissions: `test_permissions.py`
  - outbound HTTP to Authentik: `test_auth_router.py`, `app/tests/test_auth.py`
  - files: `test_images.py`
  - schema: `app/tests/test_column_types.py`

## Workflow

1. Read `${filePath}` completely, plus what it imports. List every function and route, every branch (`if`/`else`, conditional expressions, `try`/`except`, early returns, loops that may run zero times) and every error path.
2. Look for existing tests and the examples above (`git status` / `git diff` too).
3. Write the tests: success paths, every relevant user (anonymous, outsider, agent of this / another institution, `redaktion`), Authentik not configured (503), 401/403/404/413/415/422, empty and `None` inputs.
4. Measure:
   ```bash
   .venv/bin/python -m pytest -q --cov=app --cov-report=term-missing <your test files>
   ```
   `pyproject.toml` sets `branch = true` and `concurrency = ["greenlet", "thread"]`. In the Missing column, `51->53` is a partial branch and `->exit` the branch that leaves the function.
5. Repeat until statements and branches are 100 %.
6. Run the whole suite: `.venv/bin/python -m pytest -q`.
7. Add concrete, verified, project-specific learnings (gotcha, cause, fix) to "Learnings" below. Merge them into the list; don't add a per-file section.

## Unreachable code / bugs

- If a branch can't be reached through the public API, don't fake it. Get as close as possible and explain the line and why.
- If you find a real bug, write a test for the correct behaviour. Fix it only if the fix is small and obvious. Otherwise mark the test `pytest.mark.xfail(strict=True, reason="found_bugs.md #N: …")`, add the bug to `found_bugs.md`, and report it.

## Reporting

1. The test files you created or changed.
2. The coverage line of `${filePath}`, e.g. `app/images.py   57   0   16   0   100%`.
3. The full-suite result (passed / failed / xfailed).
4. Bugs found (fixed or not), unreachable code (`file:line` and why), production-code changes.

## Learnings

- **`ASGITransport` re-raises unhandled app exceptions**, so a crash surfaces as an exception in the test, not as a 500 response. The routers here catch everything, log it and answer 500 `Internal server error`, so their 500s do come back as responses; `test_errors.py` makes a session method raise to reach them.
- **Response-model validation errors** happen after the endpoint returns, outside its `try`: assert them with `pytest.raises(fastapi.exceptions.ResponseValidationError)`.
- **Close seeding sessions before the request.** The per-test DB is an SQLite file; an open session that holds a write lock fails the request with `database is locked`. The helpers use `async with`.
- **SQLite doesn't enforce foreign keys**, so a test can't rely on an FK violation, and "orphan" rows are possible.
- **Faking Authentik:** don't mock `validate_token`. Sign real tokens with `FakeAuthentik.token()` and send `Authorization: Bearer …`. `auth.http_client` is the single place that creates the outbound client, and `fake_authentik` replaces it. `routers/auth.py` calls `auth.http_client()` through the module, so the patch reaches it too.
- **joserfc errors:**
  - every token problem is a `JoseError`: `ExpiredTokenError`, `InvalidClaimError` (wrong `iss`/`aud`), `DecodeError` (malformed), `BadSignatureError`, `InvalidKeyIdError` (unknown `kid`)
  - `app/auth.py` maps expiry to `Token expired` and everything else to `Invalid token`
  - a token without `kid` is still verified against the key set
- **`JwksCache` refetch guard:** an unknown `kid` refetches only if the last fetch is older than `JWKS_REFETCH_INTERVAL_SECONDS`. To test a rotation, monkeypatch that constant to `0`.
- **`HTTPBearer(auto_error=False)`** gives `None` without a header. `get_current_user` checks the settings first (503) and the header second (401).
- **`app.database` globals:** reset `_engine` / `_session_factory` with `monkeypatch.setattr(database, "_engine", None)`. `create_async_engine` with the `mysql+aiomysql` URL doesn't connect, so `get_engine()` can be tested without MariaDB. Passwords in URLs must be `quote(pw, safe="")`'d; check with `make_url(url).password`.
- **Included routers aren't in `app.routes`** (lazy wrappers). Check where routers are mounted through `GET /openapi.json` `["paths"]`.
- **The `/public` mount binds `UPLOAD_DIR` at import time.** Tests monkeypatch `images.UPLOAD_DIR` for writing, but GETs through `/public` still read the real folder. Test serving in the compose stack, not with `client`.
- **Pydantic 2 only:** use `.model_dump()`, not `.dict()`, and `model_config = ConfigDict(...)`, not `class Config`; the deprecated forms add warnings to a clean run.
