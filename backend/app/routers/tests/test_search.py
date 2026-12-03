"""POST /api/search/ and the keyword scorer behind it (`app/search.py`, prototype.md D6, D11).

The scorer is a stand-in for the LLM; these tests pin the response contract
and the scorer's basic behaviour.
"""
import pytest

from app import search as search_module
from app.institutions import Offer, OfferTargetGroup
from app.routers.tests.helpers import offer_payload, seed_address, seed_institution, uid
from app.search import query_concepts


async def add_offer(session_factory, number, institution_number, *, offer_type, name, target_groups=()):
    async with session_factory() as session:
        session.add(Offer(
            **offer_payload(uid(institution_number), offer_type=offer_type, name=name, description="Ein Angebot"),
            id=uid(number),
            target_group_rows=[OfferTargetGroup(target_group=group) for group in target_groups],
        ))
        await session.commit()


@pytest.fixture
async def catalog(api_session_factory):
    """Zoo (1): an excursion for school classes and an info stand; Gartenverein (2): a workshop and a zoo visit;
    Ministerium (3): no offers."""
    await seed_address(api_session_factory)
    await seed_institution(api_session_factory, uid(1), name="Zoo am Fluss", institution_type="städtisches_unternehmen")
    await seed_institution(api_session_factory, uid(2), name="Gartenverein")
    await seed_institution(api_session_factory, uid(3), name="Ministerium", institution_type="ministerium")
    await add_offer(api_session_factory, 1, 1, offer_type="exkursion", name="Führung Artenschutz",
                    target_groups=["grundschulkinder"])
    await add_offer(api_session_factory, 2, 1, offer_type="infostand", name="Infostand")
    await add_offer(api_session_factory, 3, 2, offer_type="workshop", name="Beete anlegen",
                    target_groups=["unterstufe"])
    await add_offer(api_session_factory, 4, 2, offer_type="exkursion", name="Zoo-Besuch")


async def post_search(client, query):
    return await client.post("/api/search/", json={"query": query})


@pytest.mark.usefixtures("catalog")
class TestSearch:
    async def test_ranks_offers_with_a_reason(self, client):
        response = await post_search(client, "Wir sind eine Schule und suchen einen Tagesausflug mit einer Klasse.")

        assert response.status_code == 200, response.text
        results = response.json()["results"]
        assert [r["offer_id"] for r in results] == [uid(1), uid(3), uid(4)]
        assert results[0] == {
            "offer_id": uid(1),
            "score": 1.0,
            "reason": "Passende Begriffe: exkursion, grundschulkinder.",
        }
        assert results[1]["score"] == pytest.approx(0.67)
        assert results[2]["score"] == pytest.approx(0.33)

    async def test_institution_texts_count_for_their_offers(self, client):
        response = await post_search(client, "Ministerium Infostand")

        assert response.json()["results"] == [
            {"offer_id": uid(2), "score": 0.5, "reason": "Passende Begriffe: infostand."},
        ]

    async def test_own_matches_rank_before_institution_matches_then_by_name(self, client):
        response = await post_search(client, "Zoo")

        results = response.json()["results"]
        assert [r["offer_id"] for r in results] == [uid(4), uid(1), uid(2)]
        assert {r["score"] for r in results} == {1.0}
        assert results[0]["reason"] == "Passende Begriffe: zoo."

    @pytest.mark.parametrize("query", ["Raumfahrt", "und die ab"])
    async def test_nothing_found(self, client, query):
        response = await post_search(client, query)

        assert response.status_code == 200, response.text
        assert response.json() == {"results": []}

    async def test_results_are_capped(self, client, monkeypatch):
        monkeypatch.setattr(search_module, "MAX_RESULTS", 1)

        response = await post_search(client, "Angebot")

        assert len(response.json()["results"]) == 1


class TestValidation:
    @pytest.mark.parametrize("body", [{}, {"query": ""}, {"query": "   "}, {"query": "x" * 1001}],
                             ids=["missing", "empty", "blank", "too long"])
    async def test_invalid_query_returns_422(self, client, body):
        assert (await client.post("/api/search/", json=body)).status_code == 422

    async def test_1000_characters_are_fine(self, client):
        assert (await post_search(client, "x" * 1000)).status_code == 200


def test_query_concepts():
    assert query_concepts("Wir suchen einen AUSFLUG für die Kita, ab 3 Jahren") == {
        "ausflug": frozenset({"ausflug", "exkursion"}),
        "kita": frozenset({"kita", "vorschulkinder", "kita_vorschule"}),
        "jahren": frozenset({"jahren"}),
    }


def test_compound_words_get_the_synonyms_of_their_parts():
    assert "exkursion" in query_concepts("Tagesausflug")["tagesausflug"]
