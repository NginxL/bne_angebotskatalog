# Main FastAPI application
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .auth import authentik_settings, jwks_cache
from .images import UPLOAD_DIR
from .routers import agents_router, auth_router, institution_router, offers_router, search_router

logger = logging.getLogger(__name__)


async def prefetch_jwks():
    """Fetch Authentik's signing keys at startup.

    Failing is not fatal: the catalog stays readable, and the keys are fetched
    again on the first request that needs them.
    """
    settings = authentik_settings()
    if settings is None:
        logger.warning("Authentik is not configured (AUTHENTIK_*): write endpoints answer 503")
        return
    try:
        await jwks_cache.get(settings)
    except Exception as exc:
        logger.warning("JWKS prefetch from %s failed, retrying on demand: %r", settings.jwks_url, exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await prefetch_jwks()
    yield


app = FastAPI(title="Institution API", lifespan=lifespan)

app.include_router(institution_router, prefix="/api")
app.include_router(offers_router, prefix="/api")
app.include_router(agents_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(search_router, prefix="/api")

# Health check endpoint
@app.get("/health")
async def health_check():
    return {"status": "ok"}

# Uploaded images (see app/images.py)
app.mount("/public", StaticFiles(directory=UPLOAD_DIR), name="public")
