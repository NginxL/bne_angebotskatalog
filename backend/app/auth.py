"""Authentik OIDC: Bearer-token validation and write permissions.

Reading the catalog needs no login. Writing needs a valid access token and either
- the Authentik group `redaktion`: may edit everything, or
- an `agent` row whose email matches the token's email: may edit that agent's
  institution, its offers and the agent's own row. One login = one agent = one
  institution (`agent.email` is unique); an institution can have several agents.

See README-OAuth2-OIDC.md for the Authentik setup.
"""
import logging
import os
import time
from dataclasses import dataclass
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from joserfc import jwt
from joserfc.errors import ExpiredTokenError, InvalidKeyIdError, JoseError
from joserfc.jwk import KeySet
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .database import get_async_session
from .institutions import Agent

logger = logging.getLogger(__name__)

REDAKTION_GROUP = "redaktion"
# Only RS256-signed tokens (Authentik's default) are accepted
JWT_ALGORITHMS = ["RS256"]
# An unknown key id triggers a JWKS refetch (key rotation), at most this often
JWKS_REFETCH_INTERVAL_SECONDS = 60


@dataclass(frozen=True)
class AuthentikSettings:
    issuer_base: str  # e.g. https://auth.example.org/application/o/
    application: str  # the application slug in Authentik
    client_id: str
    client_secret: str
    redirect_uri: str
    # Base URL as the browser reaches Authentik (AUTHENTIK_PUBLIC_ISSUER), for the
    # authorize redirect; empty means the same as issuer_base. The backend's own
    # calls (JWKS, token) and the `iss` check always use issuer_base.
    public_issuer_base: str = ""

    @property
    def issuer(self) -> str:
        """`iss` of the application's tokens."""
        return f"{self.issuer_base}{self.application}/"

    @property
    def jwks_url(self) -> str:
        return f"{self.issuer}jwks/"

    @property
    def token_url(self) -> str:
        return f"{self.issuer_base}token/"

    @property
    def authorize_url(self) -> str:
        return f"{self.public_issuer_base or self.issuer_base}authorize/"


def authentik_settings() -> AuthentikSettings | None:
    """Settings from the AUTHENTIK_* variables, or None if any is missing.

    Read on every call (not at import), so the app starts without them: the
    catalog stays readable and the write endpoints answer 503.
    """
    values = {
        "issuer_base": os.getenv("AUTHENTIK_ISSUER", ""),
        "application": os.getenv("AUTHENTIK_APPLICATION", ""),
        "client_id": os.getenv("AUTHENTIK_CLIENT_ID", ""),
        "client_secret": os.getenv("AUTHENTIK_CLIENT_SECRET", ""),
        "redirect_uri": os.getenv("AUTHENTIK_REDIRECT_URI", ""),
    }
    if not all(values.values()):
        return None
    # Optional: only needed when the browser reaches Authentik under another
    # host than the backend (dev: host.docker.internal vs. localhost)
    values["public_issuer_base"] = os.getenv("AUTHENTIK_PUBLIC_ISSUER", "")
    for name in ("issuer_base", "public_issuer_base"):
        if values[name] and not values[name].endswith("/"):
            values[name] += "/"
    return AuthentikSettings(**values)


def require_settings() -> AuthentikSettings:
    settings = authentik_settings()
    if settings is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured",
        )
    return settings


def http_client() -> httpx.AsyncClient:
    """Client for the calls to Authentik; tests replace it with a mock transport."""
    return httpx.AsyncClient(timeout=10)


class JwksCache:
    """The application's signing keys, fetched on first use."""

    def __init__(self):
        self._keys: KeySet | None = None
        self._fetched_at = 0.0

    def clear(self):
        self._keys = None
        self._fetched_at = 0.0

    async def get(self, settings: AuthentikSettings, *, refresh: bool = False) -> KeySet:
        """The cached keys; `refresh` refetches unless the last fetch is too recent."""
        recently_fetched = time.monotonic() - self._fetched_at < JWKS_REFETCH_INTERVAL_SECONDS
        if self._keys is None or (refresh and not recently_fetched):
            async with http_client() as client:
                response = await client.get(settings.jwks_url)
            response.raise_for_status()
            self._keys = KeySet.import_key_set(response.json())
            self._fetched_at = time.monotonic()
        return self._keys


jwks_cache = JwksCache()


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def _signing_keys(settings: AuthentikSettings, *, refresh: bool = False) -> KeySet:
    try:
        return await jwks_cache.get(settings, refresh=refresh)
    except (httpx.HTTPError, ValueError, JoseError) as exc:
        logger.error("Could not fetch the JWKS from %s: %r", settings.jwks_url, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service unavailable",
        )


async def validate_token(token: str, settings: AuthentikSettings) -> dict:
    """Claims of a valid access token for this application; 401 otherwise."""
    claims_registry = jwt.JWTClaimsRegistry(
        iss={"essential": True, "value": settings.issuer},
        aud={"essential": True, "value": settings.client_id},
    )
    keys = await _signing_keys(settings)
    try:
        try:
            decoded = jwt.decode(token, keys, algorithms=JWT_ALGORITHMS)
        except InvalidKeyIdError:
            # Authentik may have rotated its key: refetch once and retry
            keys = await _signing_keys(settings, refresh=True)
            decoded = jwt.decode(token, keys, algorithms=JWT_ALGORITHMS)
        claims_registry.validate(decoded.claims)
        return decoded.claims
    except ExpiredTokenError:
        raise _unauthorized("Token expired")
    except JoseError as exc:
        # Bad signature, wrong iss/aud, malformed token, unknown key id, ...
        logger.warning("Rejected token: %r", exc)
        raise _unauthorized("Invalid token")


@dataclass(frozen=True)
class CurrentUser:
    email: str | None
    username: str | None
    roles: tuple[str, ...]
    # None if the token has no email_verified claim
    email_verified: bool | None = None

    @property
    def is_redaktion(self) -> bool:
        return REDAKTION_GROUP in self.roles


bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser:
    settings = require_settings()
    if credentials is None:
        raise _unauthorized("Not authenticated")
    claims = await validate_token(credentials.credentials, settings)
    groups = claims.get("groups") or []
    return CurrentUser(
        email=claims.get("email"),
        username=claims.get("preferred_username") or claims.get("sub"),
        roles=tuple(group for group in groups if isinstance(group, str)),
        email_verified=claims.get("email_verified"),
    )


async def current_agent(user: CurrentUser, db: AsyncSession) -> Agent | None:
    """The user's agent row, matched by email (stored lower-cased, so case-insensitive).

    An email that Authentik explicitly marks as unverified matches nothing.
    """
    if not user.email or user.email_verified is False:
        return None
    result = await db.execute(select(Agent).where(Agent.email == user.email.strip().lower()))
    return result.scalar_one_or_none()


@dataclass(frozen=True)
class Editor:
    user: CurrentUser
    # The user's agent row and its institution; None for redaktion without an agent row
    agent_id: UUID | None = None
    institution_id: UUID | None = None

    @property
    def is_redaktion(self) -> bool:
        return self.user.is_redaktion

    def can_edit(self, institution_id: UUID) -> bool:
        return self.is_redaktion or (self.institution_id is not None and institution_id == self.institution_id)

    def can_edit_agent(self, agent_id: UUID) -> bool:
        return self.is_redaktion or (self.agent_id is not None and agent_id == self.agent_id)

    def ensure_can_edit(self, institution_id: UUID) -> None:
        if not self.can_edit(institution_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not allowed to edit this institution",
            )

    def ensure_can_edit_agent(self, agent_id: UUID) -> None:
        """Redaktion, or the agent themself."""
        if not self.can_edit_agent(agent_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not allowed to edit this agent",
            )


async def _editor(user: CurrentUser, db: AsyncSession) -> Editor | None:
    """The user as an editor, or None if they may edit nothing."""
    agent = await current_agent(user, db)
    if agent is not None:
        return Editor(user=user, agent_id=agent.id, institution_id=agent.institution_id)
    return Editor(user=user) if user.is_redaktion else None


async def get_editor(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Editor:
    """A user who may edit something: `redaktion`, or an agent."""
    editor = await _editor(user, db)
    if editor is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Editing requires the 'redaktion' group or an agent entry with your email",
        )
    return editor


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser | None:
    """The user behind a valid token, for public reads that show editors more.

    No token, an invalid one or missing Authentik settings mean anonymous, not
    an error: the read itself is public.
    """
    if credentials is None or authentik_settings() is None:
        return None
    try:
        return await get_current_user(credentials)
    except HTTPException:
        return None


async def get_optional_editor(
    user: CurrentUser | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_async_session),
) -> Editor | None:
    return None if user is None else await _editor(user, db)


async def require_redaktion(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if not user.is_redaktion:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requires the 'redaktion' group",
        )
    return user
