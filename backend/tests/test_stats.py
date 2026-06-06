"""Contract 3: stats aggregation (zero-filled daily buckets, referrers, devices)."""
from datetime import datetime, timedelta, timezone

import pytest

from app.models import Click, Link
from app.stats import build_stats


def _link(created_days_ago: int) -> Link:
    created = datetime.now(timezone.utc) - timedelta(days=created_days_ago)
    return Link(id=1, short_code="aB3xK", long_url="https://example.com/x", created_at=created)


def _click(days_ago: int, referrer=None, device="desktop") -> Click:
    return Click(
        link_id=1,
        clicked_at=datetime.now(timezone.utc) - timedelta(days=days_ago),
        referrer=referrer,
        device_type=device,
    )


def test_clicks_over_time_is_contiguous_and_zero_filled():
    link = _link(created_days_ago=3)
    clicks = [_click(0), _click(0), _click(2)]  # 2 today, 0 yesterday, 1 two days ago, 0 three
    stats = build_stats(link, clicks)
    buckets = stats["clicks_over_time"]

    assert len(buckets) == 4  # created..today inclusive
    dates = [b["date"] for b in buckets]
    assert dates == sorted(dates)  # ascending
    # contiguous days, no gaps
    parsed = [datetime.fromisoformat(d).date() for d in dates]
    for earlier, later in zip(parsed, parsed[1:]):
        assert (later - earlier).days == 1
    assert sum(b["count"] for b in buckets) == 3
    assert buckets[-1]["count"] == 2  # today


def test_new_link_no_clicks_still_has_today_bucket():
    link = _link(created_days_ago=0)
    stats = build_stats(link, [])
    assert stats["total_clicks"] == 0
    assert len(stats["clicks_over_time"]) == 1
    assert stats["clicks_over_time"][0]["count"] == 0


def test_referrers_normalized_sorted_and_capped():
    link = _link(created_days_ago=0)
    clicks = (
        [_click(0, referrer="https://twitter.com") for _ in range(6)]
        + [_click(0, referrer=None) for _ in range(3)]   # -> direct
        + [_click(0, referrer="   ") for _ in range(2)]   # -> direct
    )
    stats = build_stats(link, clicks)
    refs = stats["top_referrers"]
    # Sorted desc by count: twitter (6) then direct (3 + 2 = 5).
    assert refs[0] == {"referrer": "https://twitter.com", "count": 6}
    assert {"referrer": "direct", "count": 5} in refs
    # Empty / whitespace / missing Referer all normalize to "direct".
    assert sum(r["count"] for r in refs) == 11


def test_top_referrers_capped_at_ten():
    link = _link(created_days_ago=0)
    clicks = [_click(0, referrer=f"https://ref{i}.com") for i in range(15)]
    stats = build_stats(link, clicks)
    assert len(stats["top_referrers"]) == 10


def test_device_breakdown_only_present_categories():
    link = _link(created_days_ago=0)
    clicks = (
        [_click(0, device="desktop") for _ in range(3)]
        + [_click(0, device="mobile") for _ in range(2)]
        + [_click(0, device=None)]  # -> unknown
    )
    stats = build_stats(link, clicks)
    breakdown = {row["device_type"]: row["count"] for row in stats["device_breakdown"]}
    assert breakdown == {"desktop": 3, "mobile": 2, "unknown": 1}
    assert "tablet" not in breakdown  # zero-count category omitted


async def test_stats_endpoint_unknown_code_404(client):
    resp = await client.get("/api/links/nope/stats")
    assert resp.status_code == 404
    assert resp.json() == {"error": "Short link not found."}


async def test_stats_endpoint_full_shape(client):
    code = (await client.post("/api/links", json={"long_url": "https://example.com"})).json()["short_code"]
    stats = (await client.get(f"/api/links/{code}/stats")).json()
    assert set(stats) == {
        "short_code", "short_url", "long_url", "created_at",
        "total_clicks", "clicks_over_time", "top_referrers", "device_breakdown",
    }
    assert stats["short_code"] == code
    assert stats["total_clicks"] == 0
    assert len(stats["clicks_over_time"]) >= 1
