"""ORM models in `app/institutions.py`: relationships, defaults and CHECK
constraints, on the shared unit-level database (`db_session`).

Rows survive between tests on that database, so every test uses its own IDs.
"""

from uuid import UUID

import pytest
from sqlalchemy import exc, select
from sqlalchemy.orm import selectinload

from app.institutions import Address, Institution, Offer


async def _seed_institution(db_session) -> tuple[UUID, UUID]:
    address = Address(
        address_street="Teststraße 1",
        address_city="Magdeburg",
        address_zip_code="39104",
        address_accessible=False,
    )
    db_session.add(address)
    await db_session.flush()
    institution = Institution(
        institution_type="schule",
        name="Testschule",
        description="Eine Schule",
        address_id=address.id,
    )
    db_session.add(institution)
    await db_session.commit()
    return address.id, institution.id


def _offer(institution_id: UUID, **overrides) -> Offer:
    return Offer(**{
        "institution_id": institution_id,
        "offer_type": "exkursion",
        "name": "Exkursion",
        "description": "Ab in den Wald",
        "timeframe_duration_minutes": 120,
        "cost_type": "free",
        "min_participants": 1,
        "max_participants": 30,
        **overrides,
    })


class TestRelationships:
    async def test_institution_has_address_and_offers(self, db_session):
        address_id, institution_id = await _seed_institution(db_session)
        db_session.add(_offer(institution_id))
        await db_session.commit()

        institution = (await db_session.execute(
            select(Institution)
            .where(Institution.id == institution_id)
            .options(selectinload(Institution.address), selectinload(Institution.offers))
        )).scalar_one()

        assert institution.address.id == address_id
        assert [offer.name for offer in institution.offers] == ["Exkursion"]


class TestIds:
    async def test_backend_generates_uuid4_ids(self, db_session):
        address_id, institution_id = await _seed_institution(db_session)

        assert isinstance(institution_id, UUID) and institution_id.version == 4
        assert address_id != institution_id

    async def test_ids_read_back_as_uuids(self, db_session):
        _, institution_id = await _seed_institution(db_session)
        db_session.expunge_all()

        stored = (await db_session.execute(select(Institution).where(Institution.id == institution_id))).scalar_one()

        assert stored.id == institution_id
        assert isinstance(stored.address_id, UUID)


class TestOfferColumns:
    async def test_cost_currency_defaults_to_eur(self, db_session):
        _, institution_id = await _seed_institution(db_session)
        offer = _offer(institution_id)
        db_session.add(offer)
        await db_session.commit()
        await db_session.refresh(offer)

        assert offer.cost_currency == "EUR"

    @pytest.mark.parametrize(
        "overrides",
        [
            pytest.param({"offer_type": "raumfahrt"}, id="unknown-offer-type"),
            pytest.param({"cost_type": "paid"}, id="paid-without-amount"),
            pytest.param({"min_participants": 10, "max_participants": 5}, id="max-below-min"),
            pytest.param({"timeframe_recurrence_interval": 2}, id="interval-without-unit"),
        ],
    )
    async def test_check_constraints_reject_invalid_offers(self, db_session, overrides):
        _, institution_id = await _seed_institution(db_session)
        db_session.add(_offer(institution_id, **overrides))

        with pytest.raises(exc.IntegrityError):
            await db_session.commit()
