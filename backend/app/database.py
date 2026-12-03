# Database configuration and async session provider
import os
from urllib.parse import quote

from sqlalchemy.ext.asyncio import create_async_engine, AsyncEngine, AsyncSession
from sqlalchemy.orm import sessionmaker

# The app database and its user are both called 'institutions' (see database/00_init.sh).
DB_USER = "institutions"
DB_NAME = "institutions"


def database_url() -> str:
    """Connection URL of the app database.

    The password has no default on purpose: a missing INSTITUTIONS_DB_PASSWORD
    should fail loudly instead of silently trying a well-known password.
    """
    password = os.getenv("INSTITUTIONS_DB_PASSWORD")
    if not password:
        raise RuntimeError("Missing required environment variable: INSTITUTIONS_DB_PASSWORD")
    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "3306")
    # Percent-encode the password: '@', '/', '%' etc. would otherwise change
    # how the URL is parsed (wrong host / wrong password).
    return (
        f"mysql+aiomysql://{DB_USER}:{quote(password, safe='')}@{host}:{port}/{DB_NAME}"
        "?charset=utf8mb4"
    )


_engine: AsyncEngine | None = None
_session_factory: sessionmaker | None = None


def get_engine() -> AsyncEngine:
    """The app engine, created on first use.

    Creating it lazily keeps importing this module side-effect free, so the
    tests (which use SQLite via dependency overrides) need no DB settings.
    """
    global _engine
    if _engine is None:
        echo = os.getenv("DB_ECHO", "").lower() in ("1", "true", "yes")
        _engine = create_async_engine(database_url(), echo=echo, future=True)
    return _engine


def AsyncSessionLocal() -> AsyncSession:
    """A new session on the app engine (use as `async with AsyncSessionLocal()`)."""
    global _session_factory
    if _session_factory is None:
        _session_factory = sessionmaker(
            get_engine(), class_=AsyncSession, expire_on_commit=False
        )
    return _session_factory()


async def get_async_session() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session
