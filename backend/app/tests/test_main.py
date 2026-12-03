"""Application wiring in `app/main.py`: `/health` answers and the routers are
mounted under `/api`."""

import pytest

from app import main


class TestRouting:
    async def test_health_check(self, client):
        response = await client.get("/health")

        assert response.status_code == 200, response.text
        assert response.json() == {"status": "ok"}

    @pytest.mark.parametrize(
        "prefix",
        [
            pytest.param("/api/institutions", id="institutions"),
            pytest.param("/api/offers", id="offers"),
        ],
    )
    async def test_routers_are_mounted_under_api(self, client, prefix):
        # The OpenAPI schema lists every route, including those of included
        # routers (`app.routes` only holds lazy `_IncludedRouter` wrappers).
        response = await client.get("/openapi.json")

        assert response.status_code == 200, response.text
        paths = response.json()["paths"]
        assert any(path.startswith(prefix + "/") for path in paths), sorted(paths)

    async def test_no_route_is_mounted_outside_api(self, client):
        response = await client.get("/openapi.json")

        assert response.status_code == 200, response.text
        outside = sorted(
            path for path in response.json()["paths"]
            if not path.startswith("/api/")
        )
        assert outside == ["/health"]

    async def test_health_check_function(self):
        assert await main.health_check() == {"status": "ok"}


class TestJwksPrefetch:
    """The lifespan hook fetches Authentik's keys, but never blocks startup."""

    async def test_skipped_without_settings(self, caplog):
        await main.prefetch_jwks()
        assert "Authentik is not configured" in caplog.text

    async def test_fetches_the_keys(self, fake_authentik):
        await main.prefetch_jwks()
        assert fake_authentik.jwks_calls == 1

    async def test_failure_is_logged_not_raised(self, fake_authentik, caplog):
        fake_authentik.network_error = True
        await main.prefetch_jwks()
        assert "JWKS prefetch" in caplog.text

    async def test_lifespan_runs_the_prefetch(self, fake_authentik):
        async with main.lifespan(main.app):
            assert fake_authentik.jwks_calls == 1
