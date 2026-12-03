"""Connection settings and lazy engine/session setup in `app/database.py`.

Pins down:
- `database_url()` fails loudly without `INSTITUTIONS_DB_PASSWORD` (no
  default password), uses `DB_HOST` / `DB_PORT` (default `localhost:3306`),
  always connects as `institutions` to the `institutions` database with
  `charset=utf8mb4`, and percent-encodes the password so characters like
  `@`, `/` or `%` cannot change the host or the password SQLAlchemy sees.
- `get_engine()` / `AsyncSessionLocal()` create the engine and the session
  factory only on first use and reuse them afterwards; `DB_ECHO` switches SQL
  echo on for `1` / `true` / `yes` (case-insensitive) only.
- `get_async_session()` yields a working session and closes it afterwards,
  also when used as a FastAPI dependency.

The module globals `_engine` / `_session_factory` are reset with
`monkeypatch`, so these tests never touch MariaDB and leave the module as
they found it.
"""

import httpx
import pytest
from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app import database

PASSWORD_ENV = "INSTITUTIONS_DB_PASSWORD"


@pytest.fixture
def db_env(monkeypatch):
    """A clean DB environment with only the password set."""
    for name in ("DB_HOST", "DB_PORT", "DB_ECHO"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv(PASSWORD_ENV, "secret")
    return monkeypatch


@pytest.fixture
def fresh_globals(monkeypatch):
    """Start without a cached engine / session factory."""
    monkeypatch.setattr(database, "_engine", None)
    monkeypatch.setattr(database, "_session_factory", None)


@pytest.fixture
async def sqlite_engine(tmp_path, monkeypatch, fresh_globals):
    """Make `get_engine()` return a throw-away SQLite engine."""
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path}/database_test.db")
    monkeypatch.setattr(database, "_engine", engine)
    try:
        yield engine
    finally:
        await engine.dispose()


class TestDatabaseUrl:
    @pytest.mark.parametrize(
        "password",
        [pytest.param(None, id="unset"), pytest.param("", id="empty")],
    )
    def test_missing_password_raises(self, db_env, password):
        if password is None:
            db_env.delenv(PASSWORD_ENV)
        else:
            db_env.setenv(PASSWORD_ENV, password)

        with pytest.raises(RuntimeError, match=PASSWORD_ENV):
            database.database_url()

    def test_defaults(self, db_env):
        assert database.database_url() == (
            "mysql+aiomysql://institutions:secret@localhost:3306/institutions?charset=utf8mb4"
        )

    def test_host_and_port_from_env(self, db_env):
        db_env.setenv("DB_HOST", "bne_db")
        db_env.setenv("DB_PORT", "3307")

        url = make_url(database.database_url())

        assert url.drivername == "mysql+aiomysql"
        assert (url.username, url.host, url.port, url.database) == (
            "institutions", "bne_db", 3307, "institutions",
        )
        assert url.query == {"charset": "utf8mb4"}

    @pytest.mark.parametrize(
        "password",
        [
            pytest.param("p@ss", id="at-sign"),
            pytest.param("a/b?c#d", id="slash-question-hash"),
            pytest.param("x:y", id="colon"),
            pytest.param("100%40", id="percent"),
            pytest.param("with space+plus", id="space-plus"),
            pytest.param("ünïcödé", id="non-ascii"),
        ],
    )
    def test_password_with_special_characters_survives_parsing(self, db_env, password):
        db_env.setenv("DB_HOST", "db")
        db_env.setenv(PASSWORD_ENV, password)

        url = make_url(database.database_url())

        assert url.password == password
        assert url.host == "db"
        assert url.port == 3306
        assert url.database == "institutions"


class TestGetEngine:
    @pytest.mark.parametrize(
        "echo_value, expected",
        [
            pytest.param(None, False, id="unset"),
            pytest.param("", False, id="empty"),
            pytest.param("1", True, id="one"),
            pytest.param("true", True, id="true"),
            pytest.param("TRUE", True, id="true-uppercase"),
            pytest.param("Yes", True, id="yes-mixed-case"),
            pytest.param("0", False, id="zero"),
            pytest.param("false", False, id="false"),
            pytest.param("on", False, id="on-not-accepted"),
        ],
    )
    async def test_creates_engine_lazily_with_echo(
        self, db_env, fresh_globals, echo_value, expected
    ):
        if echo_value is not None:
            db_env.setenv("DB_ECHO", echo_value)

        engine = database.get_engine()
        try:
            assert database._engine is engine
            assert engine.echo is expected
            assert engine.url.drivername == "mysql+aiomysql"
            assert engine.url.password == "secret"
            assert engine.url.query == {"charset": "utf8mb4"}
        finally:
            await engine.dispose()

    async def test_engine_is_reused(self, db_env, fresh_globals):
        first = database.get_engine()
        try:
            db_env.setenv("DB_HOST", "elsewhere")
            assert database.get_engine() is first
            assert first.url.host == "localhost"
        finally:
            await first.dispose()

    def test_without_password_no_engine_is_cached(self, db_env, fresh_globals):
        db_env.delenv(PASSWORD_ENV)

        with pytest.raises(RuntimeError, match=PASSWORD_ENV):
            database.get_engine()
        assert database._engine is None


class TestAsyncSessionLocal:
    async def test_session_is_bound_to_app_engine(self, sqlite_engine):
        async with database.AsyncSessionLocal() as session:
            assert isinstance(session, AsyncSession)
            assert session.bind is sqlite_engine
            assert (await session.execute(text("SELECT 1"))).scalar_one() == 1

    async def test_factory_is_created_once(self, sqlite_engine):
        first = database.AsyncSessionLocal()
        factory = database._session_factory
        second = database.AsyncSessionLocal()
        try:
            assert factory is not None
            assert database._session_factory is factory
            assert first is not second
            assert first.sync_session.expire_on_commit is False
        finally:
            await first.close()
            await second.close()


class TestGetAsyncSession:
    async def test_yields_one_session_and_closes_it(self, sqlite_engine):
        generator = database.get_async_session()

        session = await generator.__anext__()
        assert session.bind is sqlite_engine
        await session.execute(text("SELECT 1"))
        assert session.in_transaction()

        with pytest.raises(StopAsyncIteration):
            await generator.__anext__()
        assert not session.in_transaction()

    async def test_works_as_fastapi_dependency(self, sqlite_engine):
        app = FastAPI()

        @app.get("/probe")
        async def probe(session: AsyncSession = Depends(database.get_async_session)):
            return {"value": (await session.execute(text("SELECT 41 + 1"))).scalar_one()}

        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            response = await client.get("/probe")

        assert response.status_code == 200, response.text
        assert response.json() == {"value": 42}
