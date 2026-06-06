"""Pure stats aggregation for Contract 3.

Computed in Python from the raw click rows so the three guarantees the frontend relies
on are explicit and DB-portable:
  * `clicks_over_time` — contiguous daily buckets, zero-filled, created_at..today (UTC).
  * `top_referrers`    — desc by count, max 10, empty/missing Referer -> "direct".
  * `device_breakdown` — one row per device type with >=1 click.
"""
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from app.models import Click, Link
from app.utils import build_short_url, iso_z


def _as_utc_date(dt: datetime):
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).date()


def _clicks_over_time(link: Link, clicks: List[Click]) -> List[dict]:
    counts: Counter = Counter(_as_utc_date(c.clicked_at) for c in clicks)
    start = _as_utc_date(link.created_at)
    today = datetime.now(timezone.utc).date()
    # A brand-new link with no clicks still yields at least today's bucket.
    if today < start:
        today = start
    buckets = []
    day = start
    while day <= today:
        buckets.append({"date": day.isoformat(), "count": counts.get(day, 0)})
        day += timedelta(days=1)
    return buckets


def _normalize_referrer(referrer: Optional[str]) -> str:
    if referrer and referrer.strip():
        return referrer
    return "direct"


def _top_referrers(clicks: List[Click]) -> List[dict]:
    counts: Counter = Counter(_normalize_referrer(c.referrer) for c in clicks)
    # Sort by count desc, then referrer asc for stable, deterministic ordering.
    ordered = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:10]
    return [{"referrer": ref, "count": n} for ref, n in ordered]


def _device_breakdown(clicks: List[Click]) -> List[dict]:
    counts: Counter = Counter((c.device_type or "unknown") for c in clicks)
    ordered = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    return [{"device_type": dt, "count": n} for dt, n in ordered]


def build_stats(link: Link, clicks: List[Click]) -> dict:
    return {
        "short_code": link.short_code,
        "short_url": build_short_url(link.short_code),
        "long_url": link.long_url,
        "created_at": iso_z(link.created_at),
        "total_clicks": len(clicks),
        "clicks_over_time": _clicks_over_time(link, clicks),
        "top_referrers": _top_referrers(clicks),
        "device_breakdown": _device_breakdown(clicks),
    }
