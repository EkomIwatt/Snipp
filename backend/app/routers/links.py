"""API routes (Contracts 1-3) and the root redirect route (Contract 4)."""
import logging
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app import crud
from app.database import get_db
from app.devices import detect_device_type
from app.errors import APIError
from app.schemas import LinkCreate
from app.stats import build_stats
from app.utils import build_short_url, is_valid_http_url, iso_z

logger = logging.getLogger("snipp.links")

DbDep = Annotated[AsyncSession, Depends(get_db)]

api = APIRouter(prefix="/api/links", tags=["links"])
redirect = APIRouter(tags=["redirect"])


def _link_payload(link, total_clicks: Optional[int] = None) -> dict:
    data = {
        "short_code": link.short_code,
        "short_url": build_short_url(link.short_code),
        "long_url": link.long_url,
        "created_at": iso_z(link.created_at),
    }
    if total_clicks is not None:
        data["total_clicks"] = total_clicks
    return data


# ---- Contract 1: Create link -------------------------------------------------
@api.post("", status_code=status.HTTP_201_CREATED)
async def create_link(payload: LinkCreate, db: DbDep) -> dict:
    if not is_valid_http_url(payload.long_url):
        raise APIError(
            status.HTTP_400_BAD_REQUEST,
            "Invalid URL. Must be a valid http(s) URL.",
        )
    link = await crud.create_link(db, payload.long_url.strip())
    return _link_payload(link)


# ---- Contract 2: List links --------------------------------------------------
@api.get("")
async def list_links(db: DbDep) -> dict:
    rows = await crud.list_links_with_counts(db)
    return {"links": [_link_payload(link, total) for link, total in rows]}


# ---- Contract 3: Link stats --------------------------------------------------
@api.get("/{short_code}/stats")
async def link_stats(short_code: str, db: DbDep) -> dict:
    link = await crud.get_link_by_code(db, short_code)
    if link is None:
        raise APIError(status.HTTP_404_NOT_FOUND, "Short link not found.")
    clicks = await crud.get_clicks_for_link(db, link.id)
    return build_stats(link, clicks)


# ---- Contract 4: Redirect ----------------------------------------------------
_NOT_FOUND_HTML = (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
    "<title>Link not found</title></head><body style=\"font-family:system-ui;"
    "max-width:32rem;margin:4rem auto;text-align:center\">"
    "<h1>404 — Short link not found</h1>"
    "<p>This short link does not exist or has expired.</p>"
    "</body></html>"
)


@redirect.get("/{short_code}")
async def follow_link(short_code: str, request: Request, db: DbDep) -> Response:
    link = await crud.get_link_by_code(db, short_code)
    if link is None:
        return HTMLResponse(content=_NOT_FOUND_HTML, status_code=status.HTTP_404_NOT_FOUND)

    # Capture what the redirect needs BEFORE any click logging: a logging failure may
    # rollback/expire the ORM instance, and a later lazy attribute load would attempt
    # IO in a sync context. Locals keep the redirect entirely independent of that.
    long_url = link.long_url
    link_id = link.id

    # Best-effort click logging: a failure here must NEVER break the redirect.
    try:
        referrer = request.headers.get("referer")
        user_agent = request.headers.get("user-agent")
        await crud.record_click(
            db,
            link_id=link_id,
            referrer=referrer,
            user_agent=user_agent,
            device_type=detect_device_type(user_agent),
        )
    except Exception:  # noqa: BLE001 — intentionally swallow all logging failures
        logger.exception("Click logging failed for short_code=%s; redirect continues", short_code)
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass

    return RedirectResponse(url=long_url, status_code=status.HTTP_302_FOUND)
