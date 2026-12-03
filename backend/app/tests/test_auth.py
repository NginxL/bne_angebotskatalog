"""Token validation and permissions in `app/auth.py`."""
from uuid import UUID

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from joserfc.jwk import RSAKey

from app import auth
from app.auth import (
    CurrentUser,
    Editor,
    authentik_settings,
    current_agent,
    get_current_user,
    get_editor,
    require_redaktion,
    validate_token,
)
from app.routers.tests.helpers import seed_address, seed_agent, seed_institution, uid
from app.tests.authentik_mock import CLIENT_ID, ISSUER, JWKS_URL, TOKEN_URL


def uuid(number: int) -> UUID:
    """`uid(number)` as the `UUID` the ORM and the routers hand to `Editor`."""
    return UUID(uid(number))


def bearer(token: str) -> HTTPAuthorizationCredentials:
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


async def rejected(coro) -> HTTPException:
    with pytest.raises(HTTPException) as info:
        await coro
    return info.value


class TestSettings:
    def test_none_without_env(self):
        assert authentik_settings() is None

    @pytest.mark.parametrize("missing", [
        "AUTHENTIK_ISSUER", "AUTHENTIK_APPLICATION", "AUTHENTIK_CLIENT_ID",
        "AUTHENTIK_CLIENT_SECRET", "AUTHENTIK_REDIRECT_URI",
    ])
    def test_none_if_any_variable_is_missing(self, authentik_env, monkeypatch, missing):
        monkeypatch.delenv(missing)
        assert authentik_settings() is None

    def test_urls(self, authentik_env):
        settings = authentik_settings()
        assert settings.issuer == ISSUER
        assert settings.jwks_url == JWKS_URL
        assert settings.token_url == TOKEN_URL
        assert settings.client_id == CLIENT_ID

    def test_issuer_without_trailing_slash(self, authentik_env, monkeypatch):
        monkeypatch.setenv("AUTHENTIK_ISSUER", "https://auth.example.org/application/o")
        assert authentik_settings().issuer == ISSUER

    def test_authorize_url_defaults_to_the_issuer(self, authentik_env):
        assert authentik_settings().authorize_url == "https://auth.example.org/application/o/authorize/"

    @pytest.mark.parametrize("public", [
        "http://localhost:9000/application/o/",
        "http://localhost:9000/application/o",
    ])
    def test_public_issuer_changes_only_the_authorize_url(self, authentik_env, monkeypatch, public):
        monkeypatch.setenv("AUTHENTIK_PUBLIC_ISSUER", public)
        settings = authentik_settings()
        assert settings.authorize_url == "http://localhost:9000/application/o/authorize/"
        # The backend's own calls and the `iss` check stay on AUTHENTIK_ISSUER
        assert settings.issuer == ISSUER
        assert settings.jwks_url == JWKS_URL
        assert settings.token_url == TOKEN_URL

    def test_public_issuer_alone_does_not_enable_login(self, monkeypatch):
        monkeypatch.setenv("AUTHENTIK_PUBLIC_ISSUER", "http://localhost:9000/application/o/")
        assert authentik_settings() is None


class TestValidateToken:
    async def test_valid_token_returns_claims(self, fake_authentik):
        claims = await validate_token(fake_authentik.token(email="a@b.de"), authentik_settings())
        assert claims["email"] == "a@b.de"
        assert fake_authentik.jwks_calls == 1

    async def test_keys_are_cached(self, fake_authentik):
        settings = authentik_settings()
        await validate_token(fake_authentik.token(), settings)
        await validate_token(fake_authentik.token(), settings)
        assert fake_authentik.jwks_calls == 1

    async def test_audience_list_containing_the_client(self, fake_authentik):
        token = fake_authentik.token(aud=["other-client", CLIENT_ID])
        assert (await validate_token(token, authentik_settings()))["sub"] == "user-1"

    @pytest.mark.parametrize("claims", [
        pytest.param({"aud": "other-client"}, id="other audience"),
        pytest.param({"aud": None}, id="no audience"),
        pytest.param({"iss": "https://auth.example.org/application/o/other/"}, id="other issuer"),
        pytest.param({"iss": None}, id="no issuer"),
    ])
    async def test_wrong_or_missing_iss_aud_is_rejected(self, fake_authentik, claims):
        error = await rejected(validate_token(fake_authentik.token(**claims), authentik_settings()))
        assert (error.status_code, error.detail) == (401, "Invalid token")
        assert error.headers == {"WWW-Authenticate": "Bearer"}

    async def test_expired_token(self, fake_authentik):
        token = fake_authentik.token(exp=1_000_000_000)
        error = await rejected(validate_token(token, authentik_settings()))
        assert (error.status_code, error.detail) == (401, "Token expired")

    async def test_token_signed_by_an_unpublished_key(self, fake_authentik):
        forged = RSAKey.generate_key(2048, parameters={"kid": fake_authentik.key.kid})
        error = await rejected(validate_token(fake_authentik.token(key=forged), authentik_settings()))
        assert (error.status_code, error.detail) == (401, "Invalid token")

    async def test_malformed_token(self, fake_authentik):
        error = await rejected(validate_token("not.a.jwt", authentik_settings()))
        assert (error.status_code, error.detail) == (401, "Invalid token")

    async def test_key_rotation_refetches_the_keys_once(self, fake_authentik, monkeypatch):
        settings = authentik_settings()
        await validate_token(fake_authentik.token(), settings)
        monkeypatch.setattr(auth, "JWKS_REFETCH_INTERVAL_SECONDS", 0)
        new_key = fake_authentik.rotate()

        claims = await validate_token(fake_authentik.token(key=new_key), settings)

        assert claims["sub"] == "user-1"
        assert fake_authentik.jwks_calls == 2

    async def test_unknown_key_id_refetches_at_most_once_per_interval(self, fake_authentik):
        settings = authentik_settings()
        await validate_token(fake_authentik.token(), settings)
        stranger = RSAKey.generate_key(2048, parameters={"kid": "unknown"})

        for _ in range(3):
            error = await rejected(validate_token(fake_authentik.token(key=stranger), settings))
            assert error.status_code == 401

        assert fake_authentik.jwks_calls == 1

    @pytest.mark.parametrize("failure", ["status", "network"])
    async def test_unreachable_jwks_is_503_and_not_cached(self, fake_authentik, failure):
        if failure == "status":
            fake_authentik.jwks_status = 500
        else:
            fake_authentik.network_error = True
        settings = authentik_settings()

        error = await rejected(validate_token(fake_authentik.token(), settings))
        assert (error.status_code, error.detail) == (503, "Authentication service unavailable")

        fake_authentik.jwks_status = 200
        fake_authentik.network_error = False
        assert (await validate_token(fake_authentik.token(), settings))["sub"] == "user-1"


class TestGetCurrentUser:
    async def test_not_configured_is_503(self):
        error = await rejected(get_current_user(bearer("whatever")))
        assert (error.status_code, error.detail) == (503, "Authentication is not configured")

    async def test_missing_token_is_401(self, authentik_env):
        error = await rejected(get_current_user(None))
        assert (error.status_code, error.detail) == (401, "Not authenticated")

    async def test_maps_the_claims(self, fake_authentik):
        token = fake_authentik.token(
            email="red@example.org", preferred_username="red", groups=["redaktion", 7, "x"]
        )
        user = await get_current_user(bearer(token))
        assert user == CurrentUser(
            email="red@example.org", username="red", roles=("redaktion", "x"), email_verified=True
        )
        assert user.is_redaktion

    async def test_username_falls_back_to_sub(self, fake_authentik):
        token = fake_authentik.token(preferred_username=None, groups=None, email_verified=None)
        user = await get_current_user(bearer(token))
        assert (user.username, user.roles, user.email_verified) == ("user-1", (), None)


class TestPermissions:
    @pytest.fixture
    async def agents(self, api_session_factory):
        """Agents 1 ('agent@example.org') and 2 of institution 1, agent 3 of institution 2."""
        await seed_address(api_session_factory)
        for number in (1, 2):
            await seed_institution(api_session_factory, uid(number))
        await seed_agent(api_session_factory, uid(1), institution_id=uid(1))
        await seed_agent(api_session_factory, uid(2), institution_id=uid(1), email="colleague@example.org")
        await seed_agent(api_session_factory, uid(3), institution_id=uid(2), email="other@example.org")

    @pytest.mark.usefixtures("agents")
    @pytest.mark.parametrize("email, verified, expected", [
        ("agent@example.org", True, uuid(1)),
        (" AGENT@Example.org ", None, uuid(1)),
        ("other@example.org", True, uuid(3)),
        ("agent@example.org", False, None),
        ("nobody@example.org", True, None),
        (None, True, None),
    ])
    async def test_current_agent(self, api_session_factory, email, verified, expected):
        user = CurrentUser(email=email, username="u", roles=(), email_verified=verified)
        async with api_session_factory() as db:
            agent = await current_agent(user, db)
        assert (agent.id if agent else None) == expected

    @pytest.mark.usefixtures("agents")
    async def test_get_editor_for_an_agent(self, api_session_factory):
        user = CurrentUser(email="agent@example.org", username="a", roles=())
        async with api_session_factory() as db:
            editor = await get_editor(user, db)
        assert (editor.agent_id, editor.institution_id) == (uuid(1), uuid(1))
        assert [editor.can_edit(uuid(i)) for i in (1, 2)] == [True, False]
        assert [editor.can_edit_agent(uuid(i)) for i in (1, 2, 3)] == [True, False, False]

    @pytest.mark.usefixtures("agents")
    async def test_get_editor_rejects_users_without_rights(self, api_session_factory):
        user = CurrentUser(email="nobody@example.org", username="n", roles=("other-group",))
        async with api_session_factory() as db:
            error = await rejected(get_editor(user, db))
        assert error.status_code == 403

    async def test_redaktion_may_edit_everything(self, api_session_factory):
        user = CurrentUser(email=None, username="r", roles=("redaktion",))
        async with api_session_factory() as db:
            editor = await get_editor(user, db)
        assert (editor.agent_id, editor.institution_id) == (None, None)
        assert editor.can_edit(uuid(12345))
        assert editor.can_edit_agent(uuid(12345))

    def test_ensure_can_edit(self):
        editor = Editor(user=CurrentUser(email="a", username="a", roles=()), agent_id=uuid(5), institution_id=uuid(1))
        editor.ensure_can_edit(uuid(1))
        editor.ensure_can_edit_agent(uuid(5))
        with pytest.raises(HTTPException) as info:
            editor.ensure_can_edit(uuid(2))
        assert (info.value.status_code, info.value.detail) == (403, "Not allowed to edit this institution")
        with pytest.raises(HTTPException) as info:
            editor.ensure_can_edit_agent(uuid(6))
        assert (info.value.status_code, info.value.detail) == (403, "Not allowed to edit this agent")

    def test_an_editor_without_agent_row_edits_nothing(self):
        editor = Editor(user=CurrentUser(email="a", username="a", roles=()))
        assert not editor.can_edit(uuid(1))
        assert not editor.can_edit_agent(uuid(1))

    async def test_require_redaktion(self):
        redaktion = CurrentUser(email=None, username="r", roles=("redaktion",))
        assert await require_redaktion(redaktion) is redaktion
        error = await rejected(require_redaktion(CurrentUser(email=None, username="u", roles=("redaktion2",))))
        assert error.status_code == 403
