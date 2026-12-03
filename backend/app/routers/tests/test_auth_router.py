"""/api/auth endpoints (`app/routers/auth.py`): code exchange and current user."""
import pytest

from app.routers.tests.helpers import seed_address, seed_agent, seed_institution, uid
from app.tests.authentik_mock import AUTHENTIK_ENV
from conftest import REDAKTION_USER

EXCHANGE = {"code": "the-code", "code_verifier": "the-verifier"}


class TestConfig:
    async def test_disabled_without_settings(self, client):
        response = await client.get("/api/auth/config")
        assert response.status_code == 200
        assert response.json() == {
            "enabled": False, "authorize_url": None, "client_id": None, "redirect_uri": None,
        }

    @pytest.mark.usefixtures("authentik_env")
    async def test_public_settings_without_the_secret(self, client):
        response = await client.get("/api/auth/config")
        assert response.json() == {
            "enabled": True,
            "authorize_url": "https://auth.example.org/application/o/authorize/",
            "client_id": AUTHENTIK_ENV["AUTHENTIK_CLIENT_ID"],
            "redirect_uri": AUTHENTIK_ENV["AUTHENTIK_REDIRECT_URI"],
        }
        assert AUTHENTIK_ENV["AUTHENTIK_CLIENT_SECRET"] not in response.text

    @pytest.mark.usefixtures("authentik_env")
    async def test_authorize_url_uses_the_public_issuer(self, client, monkeypatch):
        monkeypatch.setenv("AUTHENTIK_PUBLIC_ISSUER", "http://localhost:9000/application/o/")
        response = await client.get("/api/auth/config")
        assert response.status_code == 200
        assert response.json()["authorize_url"] == "http://localhost:9000/application/o/authorize/"

    async def test_public_issuer_does_not_change_the_token_exchange(self, client, fake_authentik, monkeypatch):
        monkeypatch.setenv("AUTHENTIK_PUBLIC_ISSUER", "http://localhost:9000/application/o/")
        response = await client.post("/api/auth/token", json=EXCHANGE)
        # FakeAuthentik answers only on AUTHENTIK_ISSUER's token URL
        assert response.status_code == 200, response.text
        assert len(fake_authentik.token_requests) == 1


class TestTokenExchange:
    async def test_not_configured_is_503(self, client):
        response = await client.post("/api/auth/token", json=EXCHANGE)
        assert response.status_code == 503

    async def test_exchanges_the_code_with_pkce(self, client, fake_authentik):
        response = await client.post("/api/auth/token", json=EXCHANGE)

        assert response.status_code == 200, response.text
        assert response.json() == {
            "access_token": "access-token",
            "token_type": "Bearer",
            "expires_in": 300,
            "scope": "openid email profile",
        }
        assert fake_authentik.token_requests == [{
            "grant_type": "authorization_code",
            "client_id": AUTHENTIK_ENV["AUTHENTIK_CLIENT_ID"],
            "client_secret": AUTHENTIK_ENV["AUTHENTIK_CLIENT_SECRET"],
            "redirect_uri": AUTHENTIK_ENV["AUTHENTIK_REDIRECT_URI"],
            "code": "the-code",
            "code_verifier": "the-verifier",
        }]

    async def test_rejected_code_is_400_without_upstream_details(self, client, fake_authentik):
        fake_authentik.token_status = 400

        response = await client.post("/api/auth/token", json=EXCHANGE)

        assert response.status_code == 400
        assert response.json() == {"detail": "Login failed"}

    async def test_unreachable_authentik_is_502(self, client, fake_authentik):
        fake_authentik.network_error = True

        response = await client.post("/api/auth/token", json=EXCHANGE)

        assert response.status_code == 502
        assert response.json() == {"detail": "Authentication service unavailable"}

    @pytest.mark.usefixtures("authentik_env")
    async def test_code_verifier_is_required(self, client):
        response = await client.post("/api/auth/token", json={"code": "the-code"})
        assert response.status_code == 422


class TestMe:
    async def test_with_a_real_token(self, client, fake_authentik, api_session_factory):
        await seed_address(api_session_factory)
        await seed_institution(api_session_factory, uid(1))
        await seed_institution(api_session_factory, uid(2))
        await seed_agent(api_session_factory, uid(1), institution_id=uid(1), email="bernd@example.org")
        await seed_agent(api_session_factory, uid(2), institution_id=uid(2), email="anna@example.org")
        token = fake_authentik.token(email="Anna@Example.org", preferred_username="anna", groups=["x"])

        response = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

        assert response.status_code == 200, response.text
        assert response.json() == {
            "email": "Anna@Example.org",
            "username": "anna",
            "roles": ["x"],
            "is_redaktion": False,
            "agent_id": uid(2),
            "institution_id": uid(2),
        }

    async def test_redaktion_without_agent_entry(self, client, as_user):
        as_user(REDAKTION_USER)

        response = await client.get("/api/auth/me")

        assert response.status_code == 200, response.text
        assert response.json()["is_redaktion"] is True
        assert (response.json()["agent_id"], response.json()["institution_id"]) == (None, None)

    async def test_invalid_token_is_401(self, client, fake_authentik):
        response = await client.get("/api/auth/me", headers={"Authorization": "Bearer nope"})
        assert response.status_code == 401
