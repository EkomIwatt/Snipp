import { describe, expect, it } from "vitest";
import { mockApi, MockHttpError } from "./mocks";

const todayUtc = () => new Date().toISOString().slice(0, 10);

describe("stub conforms to the frozen contracts", () => {
  it("Contract 1: creates a link with a full short_url and ISO-Z timestamp", async () => {
    const created = await mockApi.createLink("https://example.com/a/b?x=1");
    expect(created.short_url).toMatch(/^https?:\/\/.+\/.+/);
    expect(created.short_url.endsWith(created.short_code)).toBe(true);
    expect(created.long_url).toBe("https://example.com/a/b?x=1");
    expect(created.created_at).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/);
  });

  it("Contract 1: rejects a non-http(s) URL with 400 + exact error body", async () => {
    await expect(mockApi.createLink("ftp://nope")).rejects.toMatchObject({
      status: 400,
      body: { error: "Invalid URL. Must be a valid http(s) URL." },
    });
    await expect(mockApi.createLink("not a url")).rejects.toBeInstanceOf(
      MockHttpError,
    );
  });

  it("Contract 2: lists links most-recent-first with total_clicks", async () => {
    const before = (await mockApi.listLinks()).links.length;
    const created = await mockApi.createLink("https://fresh.example.com/");
    const { links } = await mockApi.listLinks();
    expect(links.length).toBe(before + 1);
    expect(links[0].short_code).toBe(created.short_code); // newest first
    for (const l of links) {
      expect(typeof l.total_clicks).toBe("number");
      expect(l.short_url.endsWith(l.short_code)).toBe(true);
    }
  });

  it("Contract 3: stats has contiguous, zero-filled daily buckets through today", async () => {
    const { links } = await mockApi.listLinks();
    const seeded = links.find((l) => l.total_clicks > 0)!;
    const stats = await mockApi.getStats(seeded.short_code);

    const buckets = stats.clicks_over_time;
    expect(buckets.length).toBeGreaterThan(0);
    // first bucket is the created date, last bucket is today
    expect(buckets[0].date).toBe(stats.created_at.slice(0, 10));
    expect(buckets[buckets.length - 1].date).toBe(todayUtc());

    // contiguous: each date is exactly one day after the previous
    for (let i = 1; i < buckets.length; i++) {
      const prev = new Date(`${buckets[i - 1].date}T00:00:00Z`).getTime();
      const cur = new Date(`${buckets[i].date}T00:00:00Z`).getTime();
      expect(cur - prev).toBe(86_400_000);
    }

    // sum of buckets equals total_clicks
    const sum = buckets.reduce((a, b) => a + b.count, 0);
    expect(sum).toBe(stats.total_clicks);
  });

  it("Contract 3: a brand-new link still returns at least today's zero bucket", async () => {
    const created = await mockApi.createLink("https://brand-new.example.com/");
    const stats = await mockApi.getStats(created.short_code);
    expect(stats.clicks_over_time.length).toBeGreaterThanOrEqual(1);
    const last = stats.clicks_over_time[stats.clicks_over_time.length - 1];
    expect(last.date).toBe(todayUtc());
    expect(stats.total_clicks).toBe(0);
  });

  it("Contract 3: top_referrers sorted desc, capped at 10; devices have >=1 click", async () => {
    const { links } = await mockApi.listLinks();
    const seeded = links.find((l) => l.total_clicks > 0)!;
    const stats = await mockApi.getStats(seeded.short_code);

    expect(stats.top_referrers.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < stats.top_referrers.length; i++) {
      expect(stats.top_referrers[i - 1].count).toBeGreaterThanOrEqual(
        stats.top_referrers[i].count,
      );
    }
    for (const d of stats.device_breakdown) {
      expect(d.count).toBeGreaterThan(0);
      expect(["desktop", "mobile", "tablet", "unknown"]).toContain(
        d.device_type,
      );
    }
  });

  it("Contract 3: unknown code -> 404 with exact error body", async () => {
    await expect(mockApi.getStats("does-not-exist")).rejects.toMatchObject({
      status: 404,
      body: { error: "Short link not found." },
    });
  });
});
