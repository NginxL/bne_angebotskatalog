"""Natural-language search over the catalogue (prototype.md D6).

`search(query, db)` is the seam for the LLM: the endpoint and its response
shape stay when the keyword scorer below is replaced.

The scorer ranks offers (prototype.md D11). It splits the query into words and
drops stop words. Each word is a concept: the word plus its synonyms. An offer
scores the share of concepts it matches in its own texts or in its
institution's (substring match, so "schule" also hits "grundschule"). On equal
scores, offers matching more concepts in their own texts come first, then by name.
"""
import re
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .institutions import Institution, Offer

MAX_RESULTS = 20
MIN_TERM_LENGTH = 3

STOP_WORDS = frozenset("""
    aber alle als also auch auf aus bei bin bis das dass dem den der des die dies diese dieser ein eine einem einen
    einer eines für gibt habe haben hat ich ihr ist mit nach nicht noch oder sich sie sind suche suchen sucht und uns
    unser unsere von vor was weil wie wir wird wollen zum zur über etwas gerne möchten können kann mal
""".split())

# Query word (or word part) → terms that also count as a hit
SYNONYMS = {
    "ausflug": ("exkursion",),
    "exkursion": ("ausflug",),
    "klasse": ("schule", "unterstufe", "oberstufe", "grundschulkinder"),
    "schule": ("unterstufe", "oberstufe", "grundschulkinder", "lehrkräfte"),
    "kita": ("vorschulkinder", "kita_vorschule"),
    "kindergarten": ("vorschulkinder", "kita_vorschule"),
    "film": ("kino",),
    "kino": ("film",),
    "lehrer": ("lehrkräfte", "fortbildung"),
    "lehrkräfte": ("fortbildung",),
    "klima": ("klimaschutz", "energie"),
    "natur": ("umwelt", "biodiversität", "artenvielfalt"),
    "tiere": ("zoo", "artenschutz"),
    "online": ("online",),
}


@dataclass(frozen=True)
class SearchHit:
    offer_id: UUID
    score: float
    reason: str


def query_concepts(query: str) -> dict[str, frozenset[str]]:
    """Each word of the query (without stop words) with the terms that count as a hit for it, lower case."""
    concepts = {}
    for word in re.findall(r"[a-zäöüß0-9]+", query.lower()):
        if len(word) < MIN_TERM_LENGTH or word in STOP_WORDS:
            continue
        terms = {word}
        for key, synonyms in SYNONYMS.items():
            if key in word:
                terms.update(synonyms)
        concepts[word] = frozenset(terms)
    return concepts


def _matched_terms(concepts: dict[str, frozenset[str]], text: str) -> dict[str, set[str]]:
    """Per matched concept (query word), the terms found in the text."""
    matches = {}
    for word, terms in concepts.items():
        found = {term for term in terms if term in text}
        if found:
            matches[word] = found
    return matches


def _institution_text(institution: Institution) -> str:
    return " ".join((institution.name, institution.description, institution.institution_type)).lower()


def _offer_text(offer: Offer) -> str:
    parts = [offer.name, offer.description, offer.offer_type, *offer.target_groups, *offer.locations]
    return " ".join(parts).lower()


def _reason(terms: set[str]) -> str:
    return f"Passende Begriffe: {', '.join(sorted(terms))}."


async def search(query: str, db: AsyncSession) -> list[SearchHit]:
    """Offers matching the query, best first, at most `MAX_RESULTS`."""
    concepts = query_concepts(query)
    if not concepts:
        return []
    institution_matches = {
        institution.id: _matched_terms(concepts, _institution_text(institution))
        for institution in (await db.execute(select(Institution))).scalars().all()
    }

    ranked = []
    for offer in (await db.execute(select(Offer))).scalars().all():
        own = _matched_terms(concepts, _offer_text(offer))
        matched = {word: set(terms) for word, terms in own.items()}
        for word, terms in institution_matches[offer.institution_id].items():
            matched.setdefault(word, set()).update(terms)
        if not matched:
            continue
        hit = SearchHit(
            offer_id=offer.id,
            score=round(len(matched) / len(concepts), 2),
            reason=_reason(set().union(*matched.values())),
        )
        ranked.append(((-len(matched), -len(own), offer.name, offer.id), hit))
    ranked.sort(key=lambda entry: entry[0])
    return [hit for _, hit in ranked[:MAX_RESULTS]]
