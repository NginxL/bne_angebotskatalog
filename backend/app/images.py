"""Uploaded images (logos, offer images, agent photos), stored in the public folder.

Each image belongs to one institution, offer or agent (prototype.md D3): the
upload endpoints of those routers store the file, replace the URL in the row
and delete the file it replaces.
"""
import logging
import os
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

# Served under /public by app/main.py
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "public"))
PUBLIC_PREFIX = "/public/"
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # matches client_max_body_size in nginx


def image_extension(data: bytes) -> str | None:
    """File extension for PNG, JPEG or WebP content, judged by its magic bytes.

    SVG is deliberately not accepted: served from our origin, it could run
    scripts.
    """
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


async def store_image(file: UploadFile) -> str:
    """Check and store the upload under a random name; its public URL."""
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="File too large (max 5 MB)",
        )
    extension = image_extension(data)
    if extension is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PNG, JPEG and WebP images are allowed",
        )
    # A random name: no user input in the path, nothing gets overwritten
    name = f"{uuid4().hex}.{extension}"
    await run_in_threadpool((UPLOAD_DIR / name).write_bytes, data)
    logger.info("Stored image %s (%d bytes)", name, len(data))
    return f"{PUBLIC_PREFIX}{name}"


async def remove_images(*urls: str | None) -> None:
    """Delete the files behind these URLs; anything that isn't a file in the upload folder is skipped.

    Runs after the commit, so a failure only leaves a file behind: it is logged, not raised.
    """
    for url in urls:
        if not url or not url.startswith(PUBLIC_PREFIX):
            continue
        name = url.removeprefix(PUBLIC_PREFIX)
        if not name or Path(name).name != name:
            continue
        try:
            await run_in_threadpool((UPLOAD_DIR / name).unlink, missing_ok=True)
        except OSError:
            logger.exception("Could not delete image %s", name)


async def replace_image(db: AsyncSession, row, attribute: str, file: UploadFile) -> None:
    """Store the upload as `row.<attribute>`, commit, then delete the replaced file."""
    url = await store_image(file)
    old_url = getattr(row, attribute)
    setattr(row, attribute, url)
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        await remove_images(url)
        raise
    await remove_images(old_url)


async def clear_image(db: AsyncSession, row, attribute: str) -> None:
    """Remove `row.<attribute>`, commit, then delete the file."""
    old_url = getattr(row, attribute)
    setattr(row, attribute, None)
    await db.commit()
    await remove_images(old_url)
