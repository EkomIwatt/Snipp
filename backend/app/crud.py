"""Database operations for links and clicks."""
from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.base62 import encode
from app.config import settings
from app.models import Click, Link


async def create_link(db: AsyncSession, long_url: str) -> Link:
    """Insert a link, then derive its Base62 short code from the assigned id."""
    link = Link(long_url=long_url)
    db.add(link)
    await db.flush()  # assigns link.id without ending the transaction
    link.short_code = encode(link.id + settings.short_code_id_offset)
    await db.commit()
    await db.refresh(link)
    return link


async def get_link_by_code(db: AsyncSession, short_code: str) -> Optional[Link]:
    result = await db.execute(select(Link).where(Link.short_code == short_code))
    return result.scalar_one_or_none()


async def list_links_with_counts(db: AsyncSession) -> List[Tuple[Link, int]]:
    """All links, most-recent-first, each paired with its total click count."""
    stmt = (
        select(Link, func.count(Click.id))
        .outerjoin(Click, Click.link_id == Link.id)
        .group_by(Link.id)
        .order_by(Link.created_at.desc(), Link.id.desc())
    )
    rows = await db.execute(stmt)
    return [(link, count) for link, count in rows.all()]


async def get_clicks_for_link(db: AsyncSession, link_id: int) -> List[Click]:
    result = await db.execute(select(Click).where(Click.link_id == link_id))
    return list(result.scalars().all())


async def record_click(
    db: AsyncSession,
    link_id: int,
    referrer: Optional[str],
    user_agent: Optional[str],
    device_type: Optional[str],
) -> None:
    """Persist a single click. Callers wrap this best-effort so a failure here
    never breaks the redirect (Contract 4)."""
    db.add(
        Click(
            link_id=link_id,
            referrer=referrer,
            user_agent=user_agent,
            device_type=device_type,
        )
    )
    await db.commit()
