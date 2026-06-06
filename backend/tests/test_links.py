"""Contract 1 (create) and Contract 2 (list)."""
import re

import pytest

ISO_Z = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")


async def test_create_link_returns_contract_shape(client):
    long_url = "https://example.com/very/long/path?x=1"
    resp = await client.post("/api/links", json={"long_url": long_url})

    assert resp.status_code == 201
    body = resp.json()
    assert set(body) == {"short_code", "short_url", "long_url", "created_at"}
    assert body["long_url"] == long_url  # echoed verbatim
    assert body["short_url"] == f"http://localhost:8000/{body['short_code']}"
    assert ISO_Z.match(body["created_at"])
    assert body["short_code"]


@pytest.mark.parametrize(
    "bad_url",
    ["not-a-url", "ftp://example.com", "example.com", "javascript:alert(1)", "  ", "http://"],
)
async def test_create_link_rejects_invalid_url(client, bad_url):
    resp = await client.post("/api/links", json={"long_url": bad_url})
    assert resp.status_code == 400
    assert resp.json() == {"error": "Invalid URL. Must be a valid http(s) URL."}


async def test_list_links_most_recent_first_with_counts(client):
    await client.post("/api/links", json={"long_url": "https://a.example.com"})
    await client.post("/api/links", json={"long_url": "https://b.example.com"})

    resp = await client.get("/api/links")
    assert resp.status_code == 200
    links = resp.json()["links"]
    assert len(links) == 2
    # Most-recent-first: b was created last.
    assert links[0]["long_url"] == "https://b.example.com"
    assert links[1]["long_url"] == "https://a.example.com"
    for item in links:
        assert set(item) == {"short_code", "short_url", "long_url", "created_at", "total_clicks"}
        assert item["total_clicks"] == 0


async def test_list_links_empty(client):
    resp = await client.get("/api/links")
    assert resp.status_code == 200
    assert resp.json() == {"links": []}
