"""Error responses of the institutions, offers and agents routers.

The response carries a fixed message; the exception, which can contain SQL,
parameters and internal names, only goes to the log.
"""
import pytest

from app import images
from app.database import get_async_session
from app.main import app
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

SECRET = "secret-internal-detail"
CHECK = "CHECK constraint failed"
FOREIGN_KEY = "FOREIGN KEY constraint failed"

# (method, path, body, the SQLite error in the log); unknown types violate a lookup-table foreign key
CONSTRAINT_VIOLATIONS = [
    pytest.param(
        "POST", "/api/institutions/", institution_payload(institution_type="raumstation"), FOREIGN_KEY,
        id="create institution",
    ),
    pytest.param(
        "PUT", f"/api/institutions/{uid(1)}", {"institution_type": "raumstation"}, FOREIGN_KEY,
        id="update institution",
    ),
    pytest.param("POST", "/api/offers/", offer_payload(uid(1), offer_type="raumfahrt"), FOREIGN_KEY, id="create offer"),
    pytest.param("PUT", f"/api/offers/{uid(1)}", {"offer_type": "raumfahrt"}, FOREIGN_KEY, id="update offer"),
    pytest.param("PUT", f"/api/offers/{uid(1)}", {"min_participants": 0}, CHECK, id="offer check"),
    pytest.param("POST", "/api/agents/", agent_payload(uid(1), first_name=" "), CHECK, id="create agent"),
    pytest.param("PUT", f"/api/agents/{uid(1)}", {"first_name": " "}, CHECK, id="update agent"),
]

# Agent reads look up a logged-in user's agent row first, so these run anonymously
ANONYMOUS_READ_ERRORS = [
    pytest.param("/api/agents/", id="list agents"),
    pytest.param(f"/api/agents/{uid(1)}", id="get agent"),
]

# (method, path, body, session method that fails)
INTERNAL_ERRORS = [
    pytest.param("GET", "/api/institutions/", None, "execute", id="list institutions"),
    pytest.param("GET", f"/api/institutions/{uid(1)}", None, "execute", id="get institution"),
    pytest.param("POST", "/api/institutions/", institution_payload(), "commit", id="create institution"),
    pytest.param("PUT", f"/api/institutions/{uid(1)}", {"name": "Neu"}, "commit", id="update institution"),
    pytest.param("DELETE", f"/api/institutions/{uid(1)}", None, "commit", id="delete institution"),
    pytest.param("GET", "/api/offers/", None, "execute", id="list offers"),
    pytest.param("GET", f"/api/offers/{uid(1)}", None, "execute", id="get offer"),
    pytest.param("POST", "/api/offers/", offer_payload(uid(1)), "commit", id="create offer"),
    pytest.param("PUT", f"/api/offers/{uid(1)}", {"name": "Neu"}, "commit", id="update offer"),
    pytest.param("DELETE", f"/api/offers/{uid(1)}", None, "commit", id="delete offer"),
    pytest.param("POST", "/api/agents/", agent_payload(uid(1), email="neu@example.org"), "commit", id="create agent"),
    pytest.param("PUT", f"/api/agents/{uid(1)}", {"first_name": "Neu"}, "commit", id="update agent"),
    pytest.param("DELETE", f"/api/agents/{uid(1)}", None, "commit", id="delete agent"),
    pytest.param("DELETE", f"/api/institutions/{uid(1)}/logo", None, "commit", id="delete logo"),
    pytest.param("DELETE", f"/api/offers/{uid(1)}/image", None, "commit", id="delete offer image"),
    pytest.param("DELETE", f"/api/agents/{uid(1)}/image", None, "commit", id="delete agent photo"),
]

IMAGE_UPLOADS = [
    pytest.param(f"/api/institutions/{uid(1)}/logo", id="upload logo"),
    pytest.param(f"/api/offers/{uid(1)}/image", id="upload offer image"),
    pytest.param(f"/api/agents/{uid(1)}/image", id="upload agent photo"),
]


@pytest.fixture
async def catalog(api_session_factory):
    await seed_address(api_session_factory)
    await seed_institution(api_session_factory, uid(1))
    await seed_offer(api_session_factory, uid(1))
    await seed_agent(api_session_factory, uid(1))


@pytest.fixture
def failing_session(client, api_session_factory):
    """Let the app's session raise `RuntimeError(SECRET)` from the given method.

    Depends on `client`, whose override this replaces and whose teardown
    clears it again.
    """
    def _failing(method: str) -> None:
        async def override():
            async with api_session_factory() as session:
                async def fail(*args, **kwargs):
                    raise RuntimeError(SECRET)

                setattr(session, method, fail)
                yield session

        app.dependency_overrides[get_async_session] = override

    return _failing


@pytest.mark.usefixtures("catalog", "as_redaktion")
@pytest.mark.parametrize("method, path, body, logged", CONSTRAINT_VIOLATIONS)
async def test_constraint_violation_is_400_without_details(client, caplog, method, path, body, logged):
    response = await client.request(method, path, json=body)

    assert response.status_code == 400, response.text
    assert response.json() == {"detail": "Constraint violation"}
    assert logged in caplog.text


@pytest.mark.usefixtures("catalog", "as_redaktion")
@pytest.mark.parametrize("method, path, body, fails_on", INTERNAL_ERRORS)
async def test_internal_error_is_500_without_details(client, failing_session, caplog, method, path, body, fails_on):
    failing_session(fails_on)

    response = await client.request(method, path, json=body)

    assert response.status_code == 500, response.text
    assert response.json() == {"detail": "Internal server error"}
    assert SECRET in caplog.text


@pytest.mark.usefixtures("catalog", "as_redaktion")
@pytest.mark.parametrize("path", IMAGE_UPLOADS)
async def test_failed_upload_is_500_and_leaves_no_file(client, failing_session, caplog, tmp_path, monkeypatch, path):
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir()
    monkeypatch.setattr(images, "UPLOAD_DIR", upload_dir)
    failing_session("commit")

    response = await client.put(path, files={"file": ("a.png", b"\x89PNG\r\n\x1a\n" + b"0" * 10, "image/png")})

    assert response.status_code == 500, response.text
    assert response.json() == {"detail": "Internal server error"}
    assert SECRET in caplog.text
    assert list(upload_dir.iterdir()) == []


@pytest.mark.usefixtures("catalog")
async def test_search_error_is_500_without_details(client, failing_session, caplog):
    failing_session("execute")

    response = await client.post("/api/search/", json={"query": "Workshop"})

    assert response.status_code == 500, response.text
    assert response.json() == {"detail": "Internal server error"}
    assert SECRET in caplog.text


@pytest.mark.usefixtures("catalog")
@pytest.mark.parametrize("path", ANONYMOUS_READ_ERRORS)
async def test_internal_read_error_is_500_without_details(client, failing_session, caplog, path):
    failing_session("execute")

    response = await client.get(path)

    assert response.status_code == 500, response.text
    assert response.json() == {"detail": "Internal server error"}
    assert SECRET in caplog.text
