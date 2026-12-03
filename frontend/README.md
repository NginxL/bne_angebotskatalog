# Frontend

React 19 + TypeScript single-page app, built with Vite. It talks to the FastAPI backend under `/api`.

## Stack

- Vite, React 19, TypeScript (project-reference tsconfigs), react-router-dom
- Redux Toolkit (`store/`), typed hooks in `hooks/redux.ts`
- Tailwind 4 (`@tailwindcss/vite`) for styling; styled-components where a component needs prop-driven CSS (e.g. `Loading`)
- `@tabler/icons-react` for icons
- Jest + React Testing Library (jsdom, ts-jest ESM), ESLint flat config

## Structure

```
frontend/
├── src/
│   ├── api/          # request.ts (fetch wrapper, ApiError) + one module per resource
│   ├── assets/       # imported by components (bundled)
│   ├── components/   # <feature>/Component.tsx (+ Styled.ts), __tests__/
│   ├── hooks/        # useAppDispatch / useAppSelector, useAsync (load on a page), useDelete, useSubmit
│   ├── pages/        # one component per route (see Pages)
│   ├── store/        # makeStore(), slices/
│   ├── test/         # renderWithProviders, fetch mocks, fixtures
│   ├── types/        # models.ts (API responses), enums.ts (SQL CHECK value lists), labels.ts (German labels)
│   ├── utils/        # format.ts (offer texts), permissions.ts (which edit buttons to show), routeId.ts, pkce.ts
│   ├── App.tsx       # routes
│   └── main.tsx
├── public/           # copied as-is into dist (favicon)
├── Dockerfile        # node:22-alpine build -> nginx:alpine serving dist
└── nginx.conf        # SPA fallback inside the frontend container
```

## Commands

Run in `frontend/` after `npm ci`:

| Command                 | What it does                               |
|-------------------------|--------------------------------------------|
| `npm run dev`           | Vite dev server on `http://localhost:5173` |
| `npm run build`         | type check (`tsc -b`) and build to `dist/` |
| `npm run preview`       | serve `dist/` locally                      |
| `npm run lint`          | ESLint                                     |
| `npm test`              | Jest                                       |
| `npm run test:coverage` | Jest with coverage report in `coverage/`   |

`node_modules` contains platform-specific binaries (Vite/Rolldown, Tailwind). Install on the machine that runs the
commands: a `node_modules` installed in a Linux container doesn't work on macOS, and vice versa.

## API

`src/api/request.ts` prefixes every path with `/api`. In the running stack nginx forwards `/api/` to the backend, so
the frontend uses relative URLs only and has no API base-URL setting.

`src/types/models.ts` mirrors the backend's `*Out` schemas in `backend/app/models.py`; `src/types/enums.ts` mirrors the
CHECK value lists in `database/30_institutions-init.sql`. Change them together.

Errors are thrown as `ApiError` with `status` and the backend's `detail` (a string, or the joined `msg`s of a 422).

## Pages

URLs are English; the texts on the pages are German.

| Route                  | Page              | Loads                                                          |
|------------------------|-------------------|----------------------------------------------------------------|
| `/`                    | `Home`            | the search and "Stöbern"; `?search=` shows the offers `POST /api/search/` ranks, with filters (`institution`, `type`, `location`, `price_from`, `price_to`, `utils/offerFilters.ts`) |
| `/institutions`        | `InstitutionsPage`| all institutions and offers (Redux)                            |
| `/institutions/:id`    | `InstitutionPage` | the institution, its offers and agents                         |
| `/offers/:id`          | `OfferPage`       | the offer, its institution and contact agent                   |
| `/settings/:tab`       | `SettingsPage`    | redaktion: tabs `institutions`, `offers`, `agents` (lists with edit links, `components/settings/`); agent: only `profile` (agent form, no tabs), they edit their institution and offers from its page. `/settings` and unknown tabs open the first one |
| `/institutions/new`, `/institutions/:id/edit` | `InstitutionFormPage` | institution form (create: redaktion) |
| `/institutions/:id/offers/new`, `/offers/:id/edit` | `OfferFormPage` | offer form                  |
| `/institutions/:id/agents/new`, `/agents/:id/edit` | `AgentFormPage` | agent form (create: redaktion) |

Agents are loaded with the session token when there is one, so editors of the institution also see phone numbers.
Edit and delete controls show only to users who may use them (`utils/permissions.ts`); the backend checks again.
The form pages sit behind `RequireAuth`, which starts the login and returns to the page afterwards. Forms are
built from `components/form/` and laid out like the detail page they edit (`InstitutionForm`, `OfferForm`,
`AgentForm` like the agent card): placeholders instead of visible labels (the labels stay for screen readers),
required fields have an amber border while empty, images change through a pencil overlay and a bin
(`ImageUpload`), places, target groups and goals through chips or SDG tiles with a "+" list (`ChoicePicker`).
Save, cancel and delete sit in a bar fixed at the bottom of the window (`FormFooter`). A new row opens its edit
form, where images can be uploaded. On `/settings/profile` the agent form stays after saving
(`savedTo`) and confirms it. Detail pages put "Bearbeiten" on the line of the back link (`PageTopBar`); new offers
and agents are dashed cards after the existing ones (`AddCardLink`). Header: agents get icon links to their profile
and institution, everyone else "Verwaltung".

## Login

Login is only needed for editing; see `backend/README-OAuth2-OIDC.md` for the whole flow.

- `components/auth/AuthContext.tsx`: `AuthProvider` (in `App.tsx`) loads `GET /api/auth/config`, and `useAuth()`
  offers `login()` / `logout()`. The provider logs out when the access token expires.
- `components/auth/loginFlow.ts` handles the redirect to Authentik (`state` + PKCE) and the code exchange.
  `components/auth/Callback.tsx` is the `/callback` route.
- `components/auth/UserMenu.tsx` is the header's Anmelden / Abmelden. It shows nothing when the backend has no
  Authentik settings.
- `store/slices/authSlice.ts` holds the session (token, expiry, `GET /api/auth/me`). `store/sessionStorage.ts` keeps
  it in `sessionStorage`, so a reload keeps the login and closing the tab ends it.

The frontend has no build-time settings: the authorize URL, client ID and redirect URI come from the backend.

## Tests

Tests live next to the code in `__tests__/`. `src/test/utils.tsx` has `renderWithProviders` (fresh store + router),
`mockFetch`/`jsonResponse` for the API layer, and `institution()`/`offer()`/`agent()`/`authConfig()`/`me()`/`session()`
fixtures. `renderWithProviders(ui, { withAuth: true })` adds the `AuthProvider`; mock `api/auth` then.

Asset imports (`*.svg`, images) resolve to a string in Jest (`src/test/fileStub.cjs`), as they resolve to a URL in
Vite. VV's `jest-transformer-svg` turns them into React components instead, which breaks `<img src={logo}>`.

## Docker

```bash
docker build -t bne_frontend frontend
```

The image serves the built app on port 80 with an SPA fallback (`frontend/nginx.conf`). The outer nginx is meant to
route `/` to it and `/api/` to the backend; that wiring is still open (`upgradeDevStack.md` §6/§7).
