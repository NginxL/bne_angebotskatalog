"""Seeding helpers shared by the HTTP-level test modules in this package.

Every helper takes the `api_session_factory` fixture (a sessionmaker bound to
the per-test SQLite database, see `backend/conftest.py`) and commits its rows,
so the app sees them on the next request. The file is named `helpers.py` on
purpose: `pytest.ini` only collects `test_*.py`, so nothing in here is picked
up as a test.
"""

from uuid import UUID

from app.institutions import Address, Agent, Institution, Offer


def uid(number: int) -> str:
    """A fixed UUID for test row `number`, as the API sends it."""
    return str(UUID(int=number))


async def seed_address(session_factory, address_id: str = uid(1)) -> str:
    async with session_factory() as session:
        session.add(Address(
            id=address_id,
            address_street="Teststraße 1",
            address_city="Magdeburg",
            address_zip_code="39104",
            address_accessible=True,
        ))
        await session.commit()
    return address_id


async def seed_institution(
    session_factory,
    institution_id: str = uid(1),
    *,
    name: str = "Testverein",
    institution_type: str = "verein",
    address_id: str = uid(1),
) -> str:
    """Insert an institution; its address must already exist.

    Institutions may share an address here, but not in tests that delete one:
    the address belongs to the institution and goes with it (prototype.md D1).
    """
    async with session_factory() as session:
        session.add(Institution(
            id=institution_id,
            institution_type=institution_type,
            name=name,
            description="Ein Verein zum Testen",
            address_id=address_id,
        ))
        await session.commit()
    return institution_id


async def seed_offer(
    session_factory,
    offer_id: str = uid(1),
    *,
    institution_id: str = uid(1),
    name: str = "Testworkshop",
) -> str:
    """Insert a free one-off workshop; its institution must already exist."""
    async with session_factory() as session:
        session.add(Offer(**offer_payload(institution_id, name=name), id=offer_id))
        await session.commit()
    return offer_id


async def seed_agent(
    session_factory,
    agent_id: str = uid(1),
    *,
    institution_id: str = uid(1),
    email: str = "agent@example.org",
    phone: str | None = "0391 4711",
) -> str:
    """Insert an agent; its institution must already exist. Emails are stored lower-cased."""
    async with session_factory() as session:
        session.add(Agent(
            id=agent_id,
            institution_id=institution_id,
            first_name="Anna",
            last_name="Agent",
            email=email,
            phone=phone,
        ))
        await session.commit()
    return agent_id


def address_payload(**overrides) -> dict:
    """A nested `address` for institution and offer bodies."""
    return {
        "address_street": "Neue Straße 5",
        "address_city": "Magdeburg",
        "address_zip_code": "39106",
        "address_accessible": False,
        **overrides,
    }


def institution_payload(**overrides) -> dict:
    """Body for POST /api/institutions/."""
    return {
        "institution_type": "schule",
        "name": "Testschule",
        "description": "Eine Schule zum Testen",
        "address": address_payload(),
        **overrides,
    }


def agent_payload(institution_id: str = uid(1), **overrides) -> dict:
    """Body for POST /api/agents/."""
    return {
        "institution_id": institution_id,
        "first_name": "Berta",
        "last_name": "Beispiel",
        "email": "berta@example.org",
        "phone": "0391 123",
        **overrides,
    }


def offer_payload(institution_id: str = uid(1), **overrides) -> dict:
    """Body for POST /api/offers/, flat as declared by `OfferCreate`."""
    return {
        "institution_id": institution_id,
        "offer_type": "workshop",
        "name": "Testworkshop",
        "description": "Ein Workshop zum Testen",
        "timeframe_duration_minutes": 90,
        "cost_type": "free",
        "min_participants": 5,
        "max_participants": 25,
        **overrides,
    }
