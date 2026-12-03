# Institution router
from fastapi import APIRouter

# Create router instance for institution endpoints
institution_router = APIRouter(prefix="/institutions", tags=["institutions"])

# Import endpoint functions
from . import institution
institution_router.include_router(institution.router)

# Create router instance for offers endpoints
offers_router = APIRouter(prefix="/offers", tags=["offers"])

# Import endpoint functions
from . import offers
offers_router.include_router(offers.router)

# Agents: the contact persons of an institution
agents_router = APIRouter(prefix="/agents", tags=["agents"])

from . import agents
agents_router.include_router(agents.router)

# Login (token exchange) and the current user
auth_router = APIRouter(prefix="/auth", tags=["auth"])

from . import auth
auth_router.include_router(auth.router)

# Natural-language search over the catalogue
search_router = APIRouter(prefix="/search", tags=["search"])

from . import search
search_router.include_router(search.router)
