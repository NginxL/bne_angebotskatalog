# Pydantic models for all database tables
from typing import Annotated, Optional, List, Union
from uuid import UUID
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator


def _not_null(value):
    """For update fields that may be omitted but not set to null."""
    if value is None:
        raise ValueError("may be omitted, but not null")
    return value


# A value of a lookup table (type, unit, ...). The columns are VARCHAR(32): longer values would be a MariaDB data
# error (500) instead of a constraint violation, and SQLite doesn't check lengths at all.
LookupValue = Annotated[str, StringConstraints(max_length=32)]

# Address and link rows belong to exactly one institution, agent or offer: they
# are written nested in their owner and deleted with it (prototype.md D1).

# Address models
class AddressBase(BaseModel):
    address_recipient: Optional[str] = None
    address_recipient_addition: Optional[str] = None
    address_street: str
    address_city: str
    address_zip_code: str
    address_accessible: bool

class AddressCreate(AddressBase):
    pass

class AddressOut(AddressBase):
    id: UUID

    model_config = ConfigDict(from_attributes=True)

# Link models
class LinkBase(BaseModel):
    link_type: LookupValue
    value: str

class LinkCreate(LinkBase):
    pass

class LinkOut(LinkBase):
    id: UUID

    model_config = ConfigDict(from_attributes=True)

# Institution models. `logo_url` only changes through the logo upload.
class InstitutionBase(BaseModel):
    institution_type: LookupValue
    name: str
    description: str

class InstitutionCreate(InstitutionBase):
    address: AddressCreate
    link: Optional[LinkCreate] = None

class InstitutionUpdate(BaseModel):
    institution_type: Optional[LookupValue] = None
    name: Optional[str] = None
    description: Optional[str] = None
    address: Optional[AddressCreate] = None
    # null removes the link, an omitted field keeps it
    link: Optional[LinkCreate] = None

    reject_null = field_validator("institution_type", "name", "description", "address")(_not_null)

class InstitutionOut(InstitutionBase):
    id: UUID
    address_id: UUID
    logo_url: Optional[str] = None
    link_id: Optional[UUID] = None
    address: AddressOut
    link: Optional[LinkOut] = None

    model_config = ConfigDict(from_attributes=True)

# Agent models. One login = one agent: the token email finds the row, so emails
# are stored trimmed and lower-cased. `image_url` only changes through the upload.
Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=255)]

class AgentBase(BaseModel):
    first_name: str
    last_name: str

class AgentCreate(AgentBase):
    institution_id: UUID
    email: Email
    phone: Optional[str] = None
    link: Optional[LinkCreate] = None

class AgentUpdate(BaseModel):
    institution_id: Optional[UUID] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[Email] = None
    phone: Optional[str] = None
    # null removes the link, an omitted field keeps it
    link: Optional[LinkCreate] = None

    reject_null = field_validator("institution_id", "first_name", "last_name", "email")(_not_null)

class AgentPublicOut(AgentBase):
    """What everybody may see of an agent (prototype.md D2)."""
    id: UUID
    institution_id: UUID
    email: str
    image_url: Optional[str] = None
    link_id: Optional[UUID] = None
    link: Optional[LinkOut] = None

    model_config = ConfigDict(from_attributes=True)

class AgentOut(AgentPublicOut):
    """For editors of the agent's institution: adds the phone number."""
    phone: Optional[str] = None

# Offer models: the offer columns flat, plus the values of its join tables.
# The length is the VARCHAR size in database/30_institutions-init.sql; SQLite doesn't enforce it.
# `image_url` only changes through the image upload.
TargetGroup = Annotated[str, StringConstraints(max_length=64)]

class OfferBase(BaseModel):
    institution_id: UUID
    offer_type: LookupValue
    name: str
    agent_id: Optional[UUID] = None
    description: str
    timeframe_duration_minutes: int
    timeframe_recurrence_interval: Optional[int] = None
    timeframe_recurrence_unit: Optional[LookupValue] = None
    timeframe_note: Optional[str] = None
    cost_type: LookupValue
    cost_amount: Optional[float] = None
    cost_currency: LookupValue = "EUR"
    cost_unit: Optional[str] = None
    cost_note: Optional[str] = None
    min_participants: int
    max_participants: int
    locations: List[LookupValue] = []
    target_groups: List[TargetGroup] = []
    sdgs: List[int] = []

class OfferCreate(OfferBase):
    address: Optional[AddressCreate] = None
    link: Optional[LinkCreate] = None

class OfferUpdate(BaseModel):
    institution_id: Optional[UUID] = None
    offer_type: Optional[LookupValue] = None
    name: Optional[str] = None
    agent_id: Optional[UUID] = None
    description: Optional[str] = None
    timeframe_duration_minutes: Optional[int] = None
    timeframe_recurrence_interval: Optional[int] = None
    timeframe_recurrence_unit: Optional[LookupValue] = None
    timeframe_note: Optional[str] = None
    cost_type: Optional[LookupValue] = None
    cost_amount: Optional[float] = None
    cost_currency: Optional[LookupValue] = None
    cost_unit: Optional[str] = None
    cost_note: Optional[str] = None
    min_participants: Optional[int] = None
    max_participants: Optional[int] = None
    locations: Optional[List[LookupValue]] = None
    target_groups: Optional[List[TargetGroup]] = None
    sdgs: Optional[List[int]] = None
    # null removes the address or link, an omitted field keeps it
    address: Optional[AddressCreate] = None
    link: Optional[LinkCreate] = None

class OfferOut(OfferBase):
    id: UUID
    image_url: Optional[str] = None
    address_id: Optional[UUID] = None
    link_id: Optional[UUID] = None
    address: Optional[AddressOut] = None
    link: Optional[LinkOut] = None

    model_config = ConfigDict(from_attributes=True)

# OfferLocation models
class OfferLocationBase(BaseModel):
    offer_id: UUID
    location: str

class OfferLocationCreate(OfferLocationBase):
    pass

class OfferLocationOut(OfferLocationBase):
    model_config = ConfigDict(from_attributes=True)

# OfferTargetGroup models
class OfferTargetGroupBase(BaseModel):
    offer_id: UUID
    target_group: str

class OfferTargetGroupCreate(OfferTargetGroupBase):
    pass

class OfferTargetGroupOut(OfferTargetGroupBase):
    model_config = ConfigDict(from_attributes=True)

# OfferSdg models
class OfferSdgBase(BaseModel):
    offer_id: UUID
    sdg: int

class OfferSdgCreate(OfferSdgBase):
    pass

class OfferSdgOut(OfferSdgBase):
    model_config = ConfigDict(from_attributes=True)

# Search (prototype.md D6): a free-text query, institutions with their matching offers, best first
class SearchRequest(BaseModel):
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]

class SearchResult(BaseModel):
    offer_id: UUID
    # Share of the query's terms the offer (or its institution) matches, 0..1
    score: float
    # Why it matches, shown to the user
    reason: str

class SearchResponse(BaseModel):
    results: List[SearchResult]
