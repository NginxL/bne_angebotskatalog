# Router for the login (authorization-code flow with PKCE) and the current user
import logging
from typing import Optional
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from .. import auth
from ..auth import (
    CurrentUser,
    authentik_settings,
    current_agent,
    get_current_user,
    require_settings,
)
from ..database import get_async_session

logger = logging.getLogger(__name__)

router = APIRouter()


class TokenExchangeRequest(BaseModel):
    code: str
    code_verifier: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    scope: Optional[str] = None


class MeResponse(BaseModel):
    email: Optional[str]
    username: Optional[str]
    roles: list[str]
    is_redaktion: bool
    # The user's agent row and its institution; null without an agent row
    agent_id: Optional[UUID]
    institution_id: Optional[UUID]


class AuthConfig(BaseModel):
    enabled: bool
    authorize_url: Optional[str] = None
    client_id: Optional[str] = None
    redirect_uri: Optional[str] = None


@router.get("/config", response_model=AuthConfig)
async def config():
    """The public part of the Authentik settings, for the frontend's login link.

    Serving it from here keeps the frontend free of build-time settings, and
    the redirect URI identical to the one the token exchange sends.
    """
    settings = authentik_settings()
    if settings is None:
        return AuthConfig(enabled=False)
    return AuthConfig(
        enabled=True,
        authorize_url=settings.authorize_url,
        client_id=settings.client_id,
        redirect_uri=settings.redirect_uri,
    )


@router.post("/token", response_model=TokenResponse)
async def exchange_code_for_token(request: TokenExchangeRequest):
    """Exchange the authorization code for an access token.

    The client secret stays on the server. The refresh token is not passed on:
    the frontend logs in again when the access token expires.
    """
    settings = require_settings()
    data = {
        "grant_type": "authorization_code",
        "client_id": settings.client_id,
        "client_secret": settings.client_secret,
        "redirect_uri": settings.redirect_uri,
        "code": request.code,
        "code_verifier": request.code_verifier,
    }
    try:
        async with auth.http_client() as client:
            response = await client.post(settings.token_url, data=data)
    except httpx.HTTPError as exc:
        logger.error("Token exchange with %s failed: %r", settings.token_url, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Authentication service unavailable",
        )
    if response.status_code != 200:
        logger.warning("Token exchange rejected (%s): %s", response.status_code, response.text)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Login failed")
    return response.json()


@router.get("/me", response_model=MeResponse)
async def me(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
):
    """The logged-in user and, for an agent, their agent row and institution."""
    agent = await current_agent(user, db)
    return MeResponse(
        email=user.email,
        username=user.username,
        roles=list(user.roles),
        is_redaktion=user.is_redaktion,
        agent_id=agent.id if agent else None,
        institution_id=agent.institution_id if agent else None,
    )
