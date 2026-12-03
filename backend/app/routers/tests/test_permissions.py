"""Who may call the write endpoints.

- no Authentik settings: 503; no token: 401
- `redaktion`: everything
- an agent (matched by email): their institution, its offers and their own agent row only
- anybody else: 403

Reading stays public.
"""
import pytest

from app import images
from app.institutions import Agent, Institution, Offer
from app.routers.tests.helpers import (
    agent_payload,
    institution_payload,
    offer_payload,
    seed_address,
    seed_agent,
    seed_institution,
    seed_offer,
    uid,
)
from conftest import AGENT_USER, OUTSIDER_USER, REDAKTION_USER

# (method, path, json body) of every write endpoint, on institution 1 / offer 1
WRITE_ENDPOINTS = [
    pytest.param("POST", "/api/institutions/", institution_payload(), id="create institution"),
    pytest.param("PUT", f"/api/institutions/{uid(1)}", {"name": "Neu"}, id="update institution"),
    pytest.param("DELETE", f"/api/institutions/{uid(1)}", None, id="delete institution"),
    pytest.param("POST", "/api/offers/", offer_payload(uid(1)), id="create offer"),
    pytest.param("PUT", f"/api/offers/{uid(1)}", {"name": "Neu"}, id="update offer"),
    pytest.param("DELETE", f"/api/offers/{uid(1)}", None, id="delete offer"),
    pytest.param("POST", "/api/agents/", agent_payload(uid(1)), id="create agent"),
    pytest.param("PUT", f"/api/agents/{uid(1)}", {"first_name": "Neu"}, id="update agent"),
    pytest.param("DELETE", f"/api/agents/{uid(1)}", None, id="delete agent"),
    pytest.param("PUT", f"/api/institutions/{uid(1)}/logo", None, id="upload logo"),
    pytest.param("DELETE", f"/api/institutions/{uid(1)}/logo", None, id="delete logo"),
    pytest.param("PUT", f"/api/offers/{uid(1)}/image", None, id="upload offer image"),
    pytest.param("DELETE", f"/api/offers/{uid(1)}/image", None, id="delete offer image"),
    pytest.param("PUT", f"/api/agents/{uid(1)}/image", None, id="upload agent photo"),
    pytest.param("DELETE", f"/api/agents/{uid(1)}/image", None, id="delete agent photo"),
]
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 10


@pytest.fixture
async def catalog(api_session_factory):
    """Institutions 1 and 2 with one offer each; AGENT_USER is agent 1 of institution 1, next to
    agent 2 of institution 1 and agent 3 of institution 2."""
    await seed_address(api_session_factory, uid(1))
    await seed_address(api_session_factory, uid(2))
    await seed_institution(api_session_factory, uid(1), address_id=uid(1))
    await seed_institution(api_session_factory, uid(2), address_id=uid(2))
    await seed_offer(api_session_factory, uid(1), institution_id=uid(1))
    await seed_offer(api_session_factory, uid(2), institution_id=uid(2))
    await seed_agent(api_session_factory, uid(1), institution_id=uid(1), email=AGENT_USER.email)
    await seed_agent(api_session_factory, uid(2), institution_id=uid(1), email="kollegin@example.org")
    await seed_agent(api_session_factory, uid(3), institution_id=uid(2), email="andere@example.org")


@pytest.fixture(autouse=True)
def upload_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(images, "UPLOAD_DIR", tmp_path)


async def call(client, method, path, body):
    if method == "PUT" and path.endswith(("/logo", "/image")):
        return await client.put(path, files={"file": ("a.png", PNG, "image/png")})
    return await client.request(method, path, json=body)


class TestWithoutLogin:
    @pytest.mark.parametrize("method, path, body", WRITE_ENDPOINTS)
    async def test_not_configured_is_503(self, client, method, path, body):
        response = await call(client, method, path, body)
        assert response.status_code == 503, response.text
        assert response.json()["detail"] == "Authentication is not configured"

    @pytest.mark.usefixtures("authentik_env")
    @pytest.mark.parametrize("method, path, body", WRITE_ENDPOINTS)
    async def test_without_token_is_401(self, client, method, path, body):
        response = await call(client, method, path, body)
        assert response.status_code == 401, response.text
        assert response.headers["www-authenticate"] == "Bearer"

    @pytest.mark.usefixtures("catalog")
    @pytest.mark.parametrize("path", [
        "/api/institutions/", f"/api/institutions/{uid(1)}",
        "/api/offers/", f"/api/offers/{uid(1)}",
        "/api/agents/", f"/api/agents/{uid(1)}",
    ])
    async def test_reading_stays_public(self, client, path):
        assert (await client.get(path)).status_code == 200


@pytest.mark.usefixtures("catalog")
class TestOutsider:
    @pytest.mark.parametrize("method, path, body", WRITE_ENDPOINTS)
    async def test_everything_is_forbidden(self, client, as_user, method, path, body):
        as_user(OUTSIDER_USER)
        response = await call(client, method, path, body)
        assert response.status_code == 403, response.text


@pytest.mark.usefixtures("catalog")
class TestAgent:
    @pytest.fixture(autouse=True)
    def login(self, as_user):
        as_user(AGENT_USER)

    async def test_may_update_own_institution(self, client, api_session_factory):
        response = await client.put(f"/api/institutions/{uid(1)}", json={"name": "Neu"})
        assert response.status_code == 200, response.text
        async with api_session_factory() as session:
            assert (await session.get(Institution, uid(1))).name == "Neu"

    async def test_may_not_update_other_institution(self, client):
        response = await client.put(f"/api/institutions/{uid(2)}", json={"name": "Neu"})
        assert response.status_code == 403
        assert response.json()["detail"] == "Not allowed to edit this institution"

    async def test_may_not_update_unknown_institution(self, client):
        assert (await client.put(f"/api/institutions/{uid(999)}", json={"name": "Neu"})).status_code == 403

    async def test_may_keep_but_not_change_the_institution_type(self, client, api_session_factory):
        assert (await client.put(f"/api/institutions/{uid(1)}", json={"institution_type": "verein"})).status_code == 200
        response = await client.put(f"/api/institutions/{uid(1)}", json={"institution_type": "stiftung", "name": "Neu"})
        assert response.status_code == 403
        assert response.json()["detail"] == "Only the redaktion may change the institution type"
        async with api_session_factory() as session:
            stored = await session.get(Institution, uid(1))
            assert (stored.institution_type, stored.name) == ("verein", "Testverein")

    async def test_may_not_create_institutions(self, client):
        response = await client.post("/api/institutions/", json=institution_payload())
        assert response.status_code == 403
        assert response.json()["detail"] == "Requires the 'redaktion' group"

    async def test_may_not_delete_own_institution(self, client, api_session_factory):
        response = await client.delete(f"/api/institutions/{uid(1)}")
        assert response.status_code == 403
        assert response.json()["detail"] == "Requires the 'redaktion' group"
        async with api_session_factory() as session:
            assert await session.get(Institution, uid(1)) is not None

    async def test_may_create_offer_for_own_institution(self, client):
        response = await client.post("/api/offers/", json=offer_payload(uid(1)))
        assert response.status_code == 201, response.text

    async def test_may_not_create_offer_for_other_institution(self, client):
        assert (await client.post("/api/offers/", json=offer_payload(uid(2)))).status_code == 403

    async def test_may_update_own_offer(self, client):
        response = await client.put(f"/api/offers/{uid(1)}", json={"name": "Neu"})
        assert response.status_code == 200, response.text

    async def test_may_not_update_other_offer(self, client):
        assert (await client.put(f"/api/offers/{uid(2)}", json={"name": "Neu"})).status_code == 403

    async def test_may_not_move_own_offer_to_other_institution(self, client):
        response = await client.put(f"/api/offers/{uid(1)}", json={"institution_id": uid(2)})
        assert response.status_code == 403

    async def test_may_delete_own_offer(self, client, api_session_factory):
        assert (await client.delete(f"/api/offers/{uid(1)}")).status_code == 204
        async with api_session_factory() as session:
            assert await session.get(Offer, uid(1)) is None

    async def test_may_not_delete_other_offer(self, client, api_session_factory):
        assert (await client.delete(f"/api/offers/{uid(2)}")).status_code == 403
        async with api_session_factory() as session:
            assert await session.get(Offer, uid(2)) is not None

    async def test_may_update_own_agent_row(self, client, api_session_factory):
        assert (await client.put(f"/api/agents/{uid(1)}", json={"first_name": "Neu"})).status_code == 200
        async with api_session_factory() as session:
            assert (await session.get(Agent, uid(1))).first_name == "Neu"

    @pytest.mark.parametrize("agent_id", [uid(2), uid(3)], ids=["colleague", "agent of another institution"])
    async def test_may_not_update_other_agents(self, client, api_session_factory, agent_id):
        response = await client.put(f"/api/agents/{agent_id}", json={"first_name": "Neu"})
        assert response.status_code == 403
        assert response.json()["detail"] == "Not allowed to edit this agent"
        async with api_session_factory() as session:
            assert (await session.get(Agent, agent_id)).first_name == "Anna"

    async def test_may_not_create_agents(self, client):
        response = await client.post("/api/agents/", json=agent_payload(uid(1)))
        assert response.status_code == 403
        assert response.json()["detail"] == "Requires the 'redaktion' group"

    @pytest.mark.parametrize(
        "path", [f"/api/offers/{uid(1)}/image", f"/api/agents/{uid(1)}/image"], ids=["own offer", "own photo"],
    )
    async def test_may_upload_and_delete_own_images(self, client, path):
        assert (await call(client, "PUT", path, None)).status_code == 200
        assert (await client.delete(path)).status_code == 204

    @pytest.mark.parametrize("path", [
        f"/api/offers/{uid(2)}/image", f"/api/agents/{uid(2)}/image", f"/api/agents/{uid(3)}/image",
    ], ids=["other offer", "colleague's photo", "other agent's photo"])
    async def test_may_not_touch_other_images(self, client, path):
        assert (await call(client, "PUT", path, None)).status_code == 403
        assert (await client.delete(path)).status_code == 403

    async def test_may_not_change_the_logo(self, client):
        response = await call(client, "PUT", f"/api/institutions/{uid(1)}/logo", None)
        assert response.status_code == 403
        assert response.json()["detail"] == "Requires the 'redaktion' group"
        assert (await client.delete(f"/api/institutions/{uid(1)}/logo")).status_code == 403

    @pytest.mark.parametrize("agent_id", [uid(1), uid(2)], ids=["self", "colleague"])
    async def test_may_not_delete_agents(self, client, api_session_factory, agent_id):
        response = await client.delete(f"/api/agents/{agent_id}")
        assert response.status_code == 403
        assert response.json()["detail"] == "Requires the 'redaktion' group"
        async with api_session_factory() as session:
            assert await session.get(Agent, agent_id) is not None


@pytest.mark.usefixtures("catalog")
class TestRedaktion:
    @pytest.fixture(autouse=True)
    def login(self, as_user):
        as_user(REDAKTION_USER)

    async def test_may_create_institutions(self, client):
        response = await client.post("/api/institutions/", json=institution_payload())
        assert response.status_code == 201, response.text

    async def test_may_update_any_institution(self, client):
        assert (await client.put(f"/api/institutions/{uid(2)}", json={"name": "Neu"})).status_code == 200

    async def test_may_delete_any_offer(self, client):
        assert (await client.delete(f"/api/offers/{uid(2)}")).status_code == 204

    async def test_may_delete_any_institution(self, client):
        assert (await client.delete(f"/api/institutions/{uid(2)}")).status_code == 204

    async def test_may_create_agents(self, client):
        assert (await client.post("/api/agents/", json=agent_payload(uid(2)))).status_code == 201

    async def test_may_update_any_agent(self, client):
        assert (await client.put(f"/api/agents/{uid(3)}", json={"first_name": "Neu"})).status_code == 200

    async def test_may_delete_any_agent(self, client):
        assert (await client.delete(f"/api/agents/{uid(3)}")).status_code == 204

    @pytest.mark.parametrize("path", [
        f"/api/institutions/{uid(2)}/logo", f"/api/offers/{uid(2)}/image", f"/api/agents/{uid(3)}/image",
    ], ids=["logo", "offer image", "agent photo"])
    async def test_may_change_any_image(self, client, path):
        assert (await call(client, "PUT", path, None)).status_code == 200
        assert (await client.delete(path)).status_code == 204
