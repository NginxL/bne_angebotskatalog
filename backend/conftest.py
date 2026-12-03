"""Fixtures shared by every backend test module.

The tests live next to the code they cover (`app/tests/`,
`app/routers/tests/`), so this file sits at the backend root - the only place
from which pytest applies it to all of them.
"""

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

from app.auth import CurrentUser, get_current_user, get_optional_user, jwks_cache
from app.database import get_async_session
from app.institutions import Base
from app.main import app
from app.tests.authentik_mock import AUTHENTIK_ENV, AUTHENTIK_OPTIONAL_ENV, FakeAuthentik
from app import auth

# Shared in-memory SQLite database for the unit-level tests
TEST_DATABASE_URL = "sqlite+aiosqlite:///file::memory:?cache=shared&uri=true"

REDAKTION_USER = CurrentUser(
    email="redaktion@example.org", username="redaktion", roles=("redaktion",)
)
# Matches the agent that `seed_agent` creates by default
AGENT_USER = CurrentUser(email="agent@example.org", username="agent", roles=())
OUTSIDER_USER = CurrentUser(email="outsider@example.org", username="outsider", roles=())


def sqlite_engine(url: str):
    """An engine that enforces foreign keys like MariaDB: allowed values are lookup-table references."""
    engine = create_async_engine(url)

    @event.listens_for(engine.sync_engine, "connect")
    def _enforce_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")

    return engine


@pytest.fixture(autouse=True)
def no_authentik(monkeypatch):
    """Every test starts without Authentik settings and without cached keys,
    whatever the environment of the test run holds."""
    for name in [*AUTHENTIK_ENV, *AUTHENTIK_OPTIONAL_ENV]:
        monkeypatch.delenv(name, raising=False)
    jwks_cache.clear()
    yield
    jwks_cache.clear()


@pytest.fixture
def authentik_env(monkeypatch):
    """Configure Authentik (with the values of AUTHENTIK_ENV)."""
    for name, value in AUTHENTIK_ENV.items():
        monkeypatch.setenv(name, value)
    return dict(AUTHENTIK_ENV)


@pytest.fixture
def fake_authentik(authentik_env, monkeypatch):
    """Authentik configured and answered by `FakeAuthentik` (keys, token endpoint)."""
    fake = FakeAuthentik()
    monkeypatch.setattr(auth, "http_client", fake.client)
    return fake


@pytest.fixture(scope="session")
def engine():
    """Engine of the shared unit-level test database."""
    return sqlite_engine(TEST_DATABASE_URL)


@pytest.fixture
async def db_session(engine):
    """A session on the shared database, with all tables in place.

    Committed rows survive into later tests, so key test data by a value that
    is unique per test. `create_all` skips existing tables, so only the first
    test actually creates them.
    """
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session
        await session.rollback()

# ---------------------------------------------------------------------------
# HTTP-level test infrastructure
#
# These fixtures give every test its own SQLite database file and wire it into
# the FastAPI app via app.dependency_overrides. Patching the dependency
# callables with unittest.mock does NOT work, because FastAPI resolves
# Depends(...) at route-registration time - dependency_overrides is the only
# supported mechanism.
# ---------------------------------------------------------------------------


@pytest.fixture
async def api_engine(tmp_path):
    """Engine for an isolated, per-test SQLite database.

    A file (instead of ':memory:') is used so the app's session and the test's
    own session can connect independently to the same database.
    """
    engine = sqlite_engine(f"sqlite+aiosqlite:///{tmp_path}/api_test.db")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    try:
        yield engine
    finally:
        await engine.dispose()


@pytest.fixture
def api_session_factory(api_engine):
    """Session factory for the per-test database.

    Use as `async with api_session_factory() as session:` to seed data or to
    verify what an endpoint persisted. Leaving the context manager closes the
    session, which releases the SQLite lock for the next request.
    """
    return sessionmaker(api_engine, class_=AsyncSession, expire_on_commit=False)


@pytest.fixture
async def client(api_session_factory):
    """httpx AsyncClient talking to the real app over ASGI.

    `get_async_session` is overridden with the per-test database. Seeding
    helpers for these tests live in `app/routers/tests/helpers.py`.
    """
    async def override_get_async_session():
        async with api_session_factory() as session:
            yield session

    app.dependency_overrides[get_async_session] = override_get_async_session
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as async_client:
            yield async_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def as_user():
    """Authenticate subsequent requests as the given `CurrentUser`.

    Only `get_current_user` and `get_optional_user` (public reads that show
    editors more) are overridden, so the real permission logic
    (`require_redaktion`, `get_editor`, the agent lookup) still runs.
    """
    def _as_user(user: CurrentUser) -> CurrentUser:
        app.dependency_overrides[get_current_user] = lambda: user
        app.dependency_overrides[get_optional_user] = lambda: user
        return user

    try:
        yield _as_user
    finally:
        app.dependency_overrides.pop(get_current_user, None)
        app.dependency_overrides.pop(get_optional_user, None)


@pytest.fixture
def as_redaktion(as_user):
    return as_user(REDAKTION_USER)
