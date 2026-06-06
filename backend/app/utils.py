"""Small pure helpers: timestamp formatting, short_url building, URL validation."""
from datetime import datetime, timezone
from urllib.parse import urlparse

from app.config import settings


def iso_z(dt: datetime) -> str:
    """Format a datetime as ISO 8601 UTC with a trailing `Z`, seconds precision.

    Naive datetimes are assumed to be UTC (they are always stored UTC).
    """
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def build_short_url(short_code: str) -> str:
    """Compose the full public short URL from BASE_URL + code."""
    return f"{settings.base_url.rstrip('/')}/{short_code}"


def is_valid_http_url(url: str) -> bool:
    """True only for well-formed absolute http/https URLs with a host."""
    try:
        parsed = urlparse(url.strip())
    except (ValueError, AttributeError):
        return False
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)
