# BNE Angebotskatalog Magdeburg

An interactive version of the city of Magdeburg's catalogue of offers for *Bildung für nachhaltige Entwicklung* (BNE,
education for sustainable development): institutions and the workshops, excursions, project days etc. they offer to
schools and other groups.

## Overview

- **Backend:** FastAPI with async SQLAlchemy on MariaDB (`backend/`)
- **Frontend:** React 19 + TypeScript, built with Vite (`frontend/`)
- **Database:** MariaDB; the SQL in `database/` is the schema's source of truth
- **Login:** Authentik (OAuth2/OIDC), only for editing. Reading the catalogue is public.
- **Deployment:** Docker Compose behind one nginx (`nginx/`)

Status: a working prototype (`prototype.md`). Visitors search the catalogue in free text (a keyword mock for now; an
LLM later) and browse institutions and offers. Behind the login, agents edit their institution, its offers and their
profile, and the redaktion manages everything.

## Roles

| Who                  | May                                                                                     |
|----------------------|-----------------------------------------------------------------------------------------|
| Visitor (no login)   | read all institutions, offers and agents (agents without phone number), search          |
| Agent                | edit their institution (not its type), create / edit / delete its offers and their images, edit their own profile and photo (not email or institution) |
| Redaktion            | everything: create / edit / delete institutions, offers and agents, upload logos       |

- Redaktion = Authentik group `redaktion`.
- One login = one agent = one institution: the backend finds the agent row by the login's email (unique,
  case-insensitive). An institution can have several agents; someone working for two institutions needs two logins.
- A logged-in user who is neither can read, but edit nothing. The frontend's start for editing is `/verwaltung`.

## Structure

```
.
├── backend/                # FastAPI app, tests (README.md, README-Tests.md, README-OAuth2-OIDC.md)
├── frontend/               # React app (README.md)
├── assets/                 # demo images for the seed (images/) and the script that draws them
├── database/               # init SQL: schema + seed data (README.md)
├── nginx/                  # reverse proxy configs, prod and dev (README.md)
├── docker-compose.yml      # prod: db, backend, frontend, nginx
├── docker-compose.dev.yml  # dev: db, backend, nginx; Vite runs on the host
├── taskfile.yml            # dev:up, dev:down, demo:images, test, test:cov, fe:*
├── prototype.md            # the prototype plan: decisions, API, steps
├── .env.example            # template for the root .env
├── AGENTS.md               # notes for coding agents (commands, gotchas)
└── .opencode/agents/       # agent prompts (develop, plan, schema guard, tests)
```

## Getting started

Prerequisites: Docker with Compose. For development also Node.js 22 and Python ≥ 3.11, and optionally
[Task](https://taskfile.dev).

1. Create the root `.env` from the template and set at least `PORT`, `MARIADB_ROOT_PASSWORD` and
   `INSTITUTIONS_DB_PASSWORD` (see [Configuration](#configuration)):
   ```bash
   cp .env.example .env
   ```

### Production stack

```bash
docker compose up -d --build
```

Everything is served on `http://localhost:${PORT}`. The frontend is built into its own nginx container, and the
outer nginx routes by path (see [Services and routes](#services-and-routes)).

### Development stack

```bash
task dev:up      # = docker compose -f docker-compose.dev.yml up -d --build
                 #   + cd frontend && npm run dev -- --host 0.0.0.0
task dev:down
```

The DB, backend and nginx run in containers. Vite runs on the host, and nginx proxies `/` to it
(`host.docker.internal:5173`, with HMR). Open the app at `http://localhost:${PORT}`, not on Vite's port, so that
`/api` works. The backend reloads on changes in `backend/app/`.

`task dev:up` first copies the demo images the seed refers to into `backend/public/` (`task demo:images`). For the
prod stack, whose uploads live in a volume, run `task demo:images:prod` once the stack is up.

The official SDG icons the frontend shows for each offer (`sdg-01.png` … `sdg-17.png`) are part of the app, not
uploads: they live in `frontend/public/sdg/` and are served by Vite (dev) or the frontend container (prod) under
`/sdg/`.

Without Task: `cp assets/images/*.png backend/public/` and the two commands from the comment above. `task dev:up` also runs `npm ci` when
`frontend/package-lock.json` changed or `node_modules` is missing.

Dev and prod use the same container names (`bne_*`) and the same DB volume, so run one at a time.

## Configuration

Everything comes from the root `.env`; compose passes each service only what it needs.

| Variable                   | Required | Used by        | Meaning                                                    |
|----------------------------|----------|----------------|------------------------------------------------------------|
| `PORT`                     | yes      | nginx          | host port of the app                                       |
| `MARIADB_ROOT_PASSWORD`    | yes      | db             | MariaDB root password                                      |
| `INSTITUTIONS_DB_PASSWORD` | yes      | db, backend    | password of the app user `institutions`; compose refuses to start without it |
| `DB_ECHO`                  | no       | backend        | `true` logs every SQL statement (default `false`)          |
| `AUTHENTIK_ISSUER`         | no¹      | backend        | e.g. `https://auth.example.org/application/o/`             |
| `AUTHENTIK_APPLICATION`    | no¹      | backend        | application slug in Authentik                              |
| `AUTHENTIK_CLIENT_ID`      | no¹      | backend        | from the Authentik provider                                |
| `AUTHENTIK_CLIENT_SECRET`  | no¹      | backend        | from the Authentik provider                                |
| `AUTHENTIK_REDIRECT_URI`   | no¹      | backend        | `https://<host>/callback`, exactly as in the provider      |
| `AUTHENTIK_PUBLIC_ISSUER`  | no       | backend        | `AUTHENTIK_ISSUER` as the browser reaches it, if different (dev: `http://localhost:9000/application/o/`) |

¹ All five or none (`AUTHENTIK_PUBLIC_ISSUER` is extra and defaults to `AUTHENTIK_ISSUER`). Without them the catalogue is read-only: write endpoints answer 503 and the frontend shows no
login. Setup and roles: `backend/README-OAuth2-OIDC.md`.

The frontend has no settings of its own: it calls `/api` relative to its origin and reads the login settings from
`GET /api/auth/config`.

The DB password only takes effect when the DB volume is created. To change it later, see `database/README.md`.

## Services and routes

```
browser ──► nginx :${PORT} ──┬─ /api/, /public/, /docs, /redoc, /openapi.json ──► backend :8000 ──► db :3306
                             └─ everything else ──► frontend :80 (prod) / Vite on the host :5173 (dev)
```

| Path            | Service  | Notes                                                    |
|-----------------|----------|----------------------------------------------------------|
| `/api/…`        | backend  | REST API; request bodies up to 5 MB                       |
| `/public/…`     | backend  | uploaded images (prod: `uploads` volume)                  |
| `/docs`, `/redoc`, `/openapi.json` | backend | API documentation                      |
| `/callback`     | frontend | end of the Authentik login                                |
| `/`             | frontend | search (`?suche=` + filters); `/institutionen` lists all institutions |
| `/institutionen/:id`, `/angebote/:id` | frontend | institution and offer pages        |
| `/verwaltung`, `…/bearbeiten`, `…/neu`, `/profil` | frontend | forms behind the login  |
| `/…`            | frontend | the app (SPA fallback to `index.html`)                    |

Main endpoints:

| Endpoint                                   | Access                                   |
|--------------------------------------------|------------------------------------------|
| `GET /api/institutions/`, `GET /api/offers/`, `GET /api/agents/` (+ `/{id}`) | public (agents' phone only for editors of their institution) |
| `POST/DELETE /api/institutions/…`, `…/logo`, `POST/DELETE /api/agents/…` | group `redaktion`  |
| `PUT /api/institutions/{id}`, `POST/PUT/DELETE /api/offers/…` (+ `…/image`) | `redaktion`, or an agent of that institution |
| `PUT /api/agents/{id}` (+ `…/image`)        | `redaktion`, or the agent themself      |
| `POST /api/search/` (`{"query": "…"}`)       | public; offers ranked for a free-text query |
| `GET /api/auth/config`, `POST /api/auth/token`, `GET /api/auth/me` | login                 |

The DB has no host port. `/health` is only reachable inside the compose network.

## Development workflow

| Task                           | Command (Task / plain)                                             |
|--------------------------------|---------------------------------------------------------------------|
| Backend tests                  | `task test` / `cd backend && .venv/bin/python -m pytest`            |
| Backend coverage               | `task test:cov` (HTML in `backend/htmlcov/`)                         |
| Frontend tests                 | `task fe:test` / `cd frontend && npm test`                          |
| Frontend lint                  | `task fe:lint` / `cd frontend && npm run lint`                      |
| Frontend type check + build    | `cd frontend && npm run build`                                      |

- The backend tests need a venv once: `cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`.
  They run on SQLite and need no running services (`backend/README-Tests.md`).
- Run `npm ci` in `frontend/` on the machine that runs the commands: `node_modules` holds platform-specific binaries.
- **Schema changes:** edit `database/30_institutions-init.sql` and `backend/app/institutions.py` together.
  `test_column_types.py` fails on drift. There are no migrations: reset the dev DB (below) and change prod by hand.
- **API changes:** keep `backend/app/models.py`, `frontend/src/types/` and `frontend/src/api/` in sync.

## Maintenance

```bash
docker compose ps
docker compose logs -f backend                      # or db, nginx, frontend
docker exec bne_db sh -c 'mariadb-dump -u root -p"$MARIADB_ROOT_PASSWORD" institutions' > backup.sql
docker compose -f docker-compose.dev.yml down -v    # reset the dev DB (deletes its data)
```

Updating prod: `git pull && docker compose up -d --build`. Uploaded images live in the `uploads` volume; back it up
together with the DB.

## Troubleshooting

| Symptom                                                    | Cause / fix                                                                 |
|------------------------------------------------------------|------------------------------------------------------------------------------|
| `docker compose` stops with `INSTITUTIONS_DB_PASSWORD must be set` | `.env` missing or incomplete.                                         |
| Backend logs `Access denied for user 'institutions'`        | The DB volume was created with another password. Reset (dev) or `ALTER USER` (see `database/README.md`). |
| nginx exits with `host not found in upstream`               | An upstream service isn't running; check `docker compose ps`.              |
| Dev: 502 on `/`                                             | Vite isn't running on the host, or not with `--host 0.0.0.0`.              |
| Vite fails with a missing native binary (rollup, lightningcss) | `node_modules` was installed on another platform: `rm -rf node_modules && npm ci`. |
| No login button                                             | `AUTHENTIK_*` not (completely) set; `GET /api/auth/config` says `enabled: false`. |
| Write requests answer 503 `Authentication service unavailable` | The backend can't reach Authentik's JWKS; check `AUTHENTIK_ISSUER` and the backend log. |
| Logged out after a few minutes                              | Raise the access token validity of the Authentik provider (no token refresh). |
| Schema change has no effect                                 | Init scripts only run on an empty volume: `docker compose -f docker-compose.dev.yml down -v`. |
