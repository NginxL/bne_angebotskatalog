# Router for the natural-language search (mocked keyword scorer for now, see app/search.py)
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_async_session
from ..models import SearchRequest, SearchResponse, SearchResult
from ..search import search

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/", response_model=SearchResponse)
async def search_catalogue(
    request: SearchRequest,
    db: AsyncSession = Depends(get_async_session),
):
    """Offers for a free-text query, best first. Public."""
    try:
        hits = await search(request.query, db)
        return SearchResponse(results=[SearchResult(**hit.__dict__) for hit in hits])
    except Exception:
        logger.exception("Search failed")
        raise HTTPException(status_code=500, detail="Internal server error")
