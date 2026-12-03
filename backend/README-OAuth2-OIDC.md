# Login with Authentik (OAuth2 / OIDC)

Reading the catalog needs no login. Changing it does: every write endpoint needs an access token from Authentik.

## Who may write

| User                                                       | May                                                         |
|------------------------------------------------------------|-------------------------------------------------------------|
| member of the Authentik group `redaktion`                  | everything: institutions (incl. logos and deleting), offers, agents |
| an **agent** (row in `agent`) whose `email` = token email  | update their institution (not its type, not its logo), create/update/delete its offers and their images, update their own agent row (not email or institution) and photo |
| anybody else                                               | nothing (403)                                               |

- The agent match is case-insensitive (emails are stored lower-cased). One login = one agent = one institution:
  `agent.email` is unique. Someone who represents two institutions needs two logins with two emails; the redaktion
  sets that up. An institution can have several agents.
- If the token says `email_verified: false`, the email matches no agent. Make sure users can't set an arbitrary email
  in Authentik (no self-service email change without verification), because the email decides the rights.
- Moving an offer to another institution needs the right to edit both.
- Only `redaktion` creates and deletes institutions and agents.
- Agent reads are public, but `phone` only goes to editors of the agent's institution: those endpoints take an
  optional token (`get_optional_user`); a missing or invalid one means anonymous, not 401.
- Without the `AUTHENTIK_*` settings, write endpoints answer **503** and the frontend shows no login button. The
  catalog itself keeps working.

Endpoints and dependencies (`app/auth.py`):

| Dependency          | Used by                                                  |
|---------------------|----------------------------------------------------------|
| `get_current_user`  | `/api/auth/me`; validates the Bearer token               |
| `require_redaktion` | `POST /api/institutions/`, `DELETE /api/institutions/{id}`, `PUT/DELETE …/logo`, `POST /api/agents/`, `DELETE /api/agents/{id}` |
| `get_editor`        | `PUT /api/institutions/{id}`, offers `POST/PUT/DELETE` (+ `…/image`): the endpoint then calls `editor.ensure_can_edit(institution_id)`; `PUT /api/agents/{id}` (+ `…/image`): `editor.ensure_can_edit_agent(agent_id)` |
| `get_optional_editor` | `GET /api/agents/` (+ `/{id}`): decides who sees `phone` |

## Authentik setup

1. **Provider:** *Applications → Providers → Create → OAuth2/OpenID Provider*
   - Client type: **Confidential** (the backend holds the secret)
   - Redirect URI: `https://<your host>/callback` (dev: `http://localhost:<PORT>/callback`)
   - Signing key: any RSA certificate (tokens must be **RS256**)
   - Scopes: the defaults `openid`, `email`, `profile` (the `profile` mapping emits the `groups` claim)
   - **Access token validity:** there is no token refresh; the frontend logs out when the access token expires. The
     default of 5 minutes is too short for editing, so set e.g. `hours=8`.
2. **Application:** *Applications → Create*, using that provider. Its **slug** is `AUTHENTIK_APPLICATION`.
3. **Group:** *Directory → Groups → Create* `redaktion` and add the editors.
   Agents need no group, only an `agent` row with their Authentik email.

## Configuration (root `.env`)

| Variable                  | Example                                         |
|---------------------------|-------------------------------------------------|
| `AUTHENTIK_ISSUER`        | `https://auth.example.org/application/o/`       |
| `AUTHENTIK_APPLICATION`   | `bne-angebotskatalog` (the application slug)    |
| `AUTHENTIK_CLIENT_ID`     | from the provider                               |
| `AUTHENTIK_CLIENT_SECRET` | from the provider                               |
| `AUTHENTIK_REDIRECT_URI`  | `https://<your host>/callback`; must match the provider exactly |
| `AUTHENTIK_PUBLIC_ISSUER` | optional, see below                             |

All five must be set, or login is off. The backend derives:

- issuer (`iss`): `AUTHENTIK_ISSUER` + slug + `/`
- keys: `<issuer>jwks/`
- authorize: `AUTHENTIK_PUBLIC_ISSUER` (or `AUTHENTIK_ISSUER`) + `authorize/`
- token: `AUTHENTIK_ISSUER` + `token/`

`AUTHENTIK_ISSUER` is the URL the **backend** uses (JWKS, token exchange, `iss` check). The authorize URL is opened
by the **browser**; if the browser reaches Authentik under another host, set `AUTHENTIK_PUBLIC_ISSUER`. Typical in
dev, with Authentik in a container on port 9000:

```dotenv
AUTHENTIK_ISSUER=http://host.docker.internal:9000/application/o/   # from the backend container
AUTHENTIK_PUBLIC_ISSUER=http://localhost:9000/application/o/       # from the browser on the host
```

Authentik puts the host of the token request into `iss`; the token exchange goes through the backend, so `iss`
uses `AUTHENTIK_ISSUER`'s host.

The frontend needs **no** settings: it reads the public part from `GET /api/auth/config`. That also keeps the
redirect URI the same on both sides.

## Flow

1. **Anmelden** (`components/auth/loginFlow.ts`): the frontend creates a random `state` and a PKCE `code_verifier`,
   keeps both in `sessionStorage`, and redirects to Authentik's authorize URL with the S256 `code_challenge`.
2. Authentik redirects to `/callback?code=…&state=…`. The frontend checks the `state`, then sends `code` and
   `code_verifier` to `POST /api/auth/token`.
3. The backend exchanges them at Authentik with the client secret and returns the access token only (no refresh
   token).
4. The frontend loads `GET /api/auth/me` (email, groups, `is_redaktion`, the agent's `agent_id` and `institution_id`,
   both null without an agent row) and keeps the
   session in `sessionStorage`: it survives reloads, not closing the tab. It logs out when the token expires.
5. API calls send `Authorization: Bearer <token>`.

**Abmelden** only ends the session in this app, not the Authentik session: the next **Anmelden** may log in again
without asking for the password.

## Token validation

`app/auth.py` accepts a token only if:

- it is signed with RS256 by a key of the application's JWKS;
- `iss` is this application's issuer and `aud` contains `AUTHENTIK_CLIENT_ID`;
- it hasn't expired (`exp`, `nbf`, `iat` are checked).

The JWKS is fetched at startup (`lifespan`) and cached. An unknown key id (Authentik rotated its key) triggers one
refetch, at most once per minute. If Authentik is unreachable, the backend still starts and logs a warning;
requests that need a token get 503 until the keys can be fetched.

Error responses carry fixed messages (`Invalid token`, `Token expired`, `Login failed`, …). The details go to
the backend log, never to the client.

## Uploads

Every image belongs to one entity: `PUT /api/institutions/{id}/logo` (redaktion), `PUT /api/offers/{id}/image`
(editors of the offer's institution), `PUT /api/agents/{id}/image` (redaktion or the agent). Each takes multipart,
field `file`, PNG, JPEG or WebP up to 5 MB, and answers the updated entity. `DELETE` on the same path removes the
image (`app/images.py`).

- The type is judged by the file content, not by the name or the `Content-Type`.
- SVG is refused: served from our origin, it could run scripts.
- Files get random names and are served at `/public/<name>`. `logo_url` / `image_url` can't be set through the JSON
  endpoints.
- Replacing or removing an image, and deleting its institution, offer or agent, deletes the file.
- Prod keeps the files in the `uploads` volume (`docker-compose.yml`). Dev keeps them in `backend/public/`
  (git-ignored).

## Tests

- `app/tests/authentik_mock.py` is a fake Authentik: real RSA keys, a JWKS endpoint and a token endpoint behind an
  httpx `MockTransport`.
- `app/tests/test_auth.py` uses it to cover validation (iss/aud/exp, forged and rotated keys, an unreachable JWKS)
  and the permission helpers.
- The HTTP tests log in with the `as_user` fixture (`conftest.py`), which overrides only `get_current_user`, so the
  real permission logic runs.
- `app/routers/tests/test_permissions.py` checks every write endpoint for no settings (503), no token (401), an
  outsider (403), an agent (own vs. other institution) and `redaktion`.
