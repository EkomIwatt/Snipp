"""Contract 4: redirect + click logging, including the logging-fails-but-redirect-succeeds path."""
import pytest

from app import crud


async def _create(client, url="https://example.com/destination"):
    resp = await client.post("/api/links", json={"long_url": url})
    return resp.json()["short_code"], url


async def test_redirect_302_to_long_url(client):
    code, url = await _create(client)
    resp = await client.get(f"/{code}")  # AsyncClient does not follow redirects by default
    assert resp.status_code == 302
    assert resp.headers["location"] == url


async def test_redirect_records_a_click(client):
    code, _ = await _create(client)
    await client.get(
        f"/{code}",
        headers={"referer": "https://twitter.com", "user-agent": "Mozilla/5.0 (iPhone) Mobile"},
    )
    stats = (await client.get(f"/api/links/{code}/stats")).json()
    assert stats["total_clicks"] == 1
    assert {"referrer": "https://twitter.com", "count": 1} in stats["top_referrers"]
    assert {"device_type": "mobile", "count": 1} in stats["device_breakdown"]


async def test_unknown_code_returns_friendly_404(client):
    resp = await client.get("/doesnotexist")
    assert resp.status_code == 404
    assert "text/html" in resp.headers["content-type"]
    assert "not found" in resp.text.lower()


async def test_redirect_succeeds_even_when_logging_fails(client, monkeypatch):
    """Best-effort logging: if click persistence raises, the 302 must still happen."""
    code, url = await _create(client)

    async def boom(*args, **kwargs):
        raise RuntimeError("simulated DB failure during click logging")

    monkeypatch.setattr(crud, "record_click", boom)

    resp = await client.get(f"/{code}")
    assert resp.status_code == 302
    assert resp.headers["location"] == url

    # And no click was recorded (logging failed, redirect unaffected).
    monkeypatch.undo()
    stats = (await client.get(f"/api/links/{code}/stats")).json()
    assert stats["total_clicks"] == 0
