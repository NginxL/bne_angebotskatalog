"""Address and link rows written nested in their owner (prototype.md D1).

The owner's relationships use a delete-orphan cascade (`OWNED_ROW` in
app/institutions.py): a row that is no longer assigned gets deleted.
"""
from pydantic import BaseModel

from ..institutions import Address, Link

OWNED_MODELS = {"address": Address, "link": Link}
OWNED_FIELDS = frozenset(OWNED_MODELS)


def _owned_row(current, model, data: BaseModel | None):
    if data is None:
        return None
    if current is None:
        return model(**data.model_dump())
    for key, value in data.model_dump().items():
        setattr(current, key, value)
    return current


def set_owned_rows(owner, data: BaseModel) -> None:
    """Write the nested `address` / `link` of `data` into `owner`.

    Only fields that were sent count: an omitted field keeps the row, null
    removes it, an object updates the row in place or creates it.
    """
    for field in OWNED_FIELDS & data.model_fields_set:
        setattr(owner, field, _owned_row(getattr(owner, field), OWNED_MODELS[field], getattr(data, field)))
