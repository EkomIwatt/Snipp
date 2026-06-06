/**
 * In-memory stub of the FROZEN backend contracts (Instance 1's surface).
 *
 * This lets the frontend be built and demoed fully standalone — no backend, no
 * Postgres — exactly as the swarm-worker protocol requires ("build against the
 * contract, not the implementation"). Every response here matches Contracts 1–5
 * byte-for-byte: full `short_url`, ISO-8601-Z timestamps, zero-filled contiguous
 * daily buckets, "direct" referrer normalization, device breakdown, error shape.
 *
 * Flip VITE_USE_MOCKS=false to talk to the real backend instead (see client.ts).
 */

import type {
  CreatedLink,
  DeviceBreakdownRow,
  LinkStats,
  LinkSummary,
  ListLinksResponse,
  ReferrerRow,
} from "./types";

/** Mirrors the backend's ASSUMED default BASE_URL so stub short_urls look real. */
const BASE_URL = "http://localhost:8000";

/** Backend builds codes via Base62 over the internal id; we just mimic the look. */
const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function base62(n: number): string {
  if (n === 0) return "0";
  let s = "";
  while (n > 0) {
    s = BASE62[n % 62] + s;
    n = Math.floor(n / 62);
  }
  return s;
}

function isoZ(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

/** Internal record the stub keeps; richer than any single contract response. */
interface MockRecord {
  id: number;
  short_code: string;
  long_url: string;
  created_at: Date;
  /** keyed by YYYY-MM-DD -> click count (sparse; buckets get zero-filled on read) */
  dailyClicks: Record<string, number>;
  referrers: ReferrerRow[]; // unsorted source; sorted+capped on read
  devices: DeviceBreakdownRow[];
}

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// --- seed data --------------------------------------------------------------

let nextId = 1;
const records: MockRecord[] = [];

function seed(
  long_url: string,
  createdDaysAgo: number,
  daily: Array<[number, number]>, // [daysAgo, count]
  referrers: ReferrerRow[],
  devices: DeviceBreakdownRow[],
): void {
  const id = ++nextId; // start ids at 2 so codes don't look trivially "1"
  const created_at = daysAgo(createdDaysAgo);
  const dailyClicks: Record<string, number> = {};
  for (const [ago, count] of daily) dailyClicks[ymd(daysAgo(ago))] = count;
  records.push({
    id,
    short_code: base62(id * 56789 + 824), // arbitrary spread -> realistic codes
    long_url,
    created_at,
    dailyClicks,
    referrers,
    devices,
  });
}

seed(
  "https://www.example.com/blog/2026/the-very-long-article-about-everything?utm_source=newsletter&utm_campaign=spring",
  6,
  [
    [6, 3],
    [5, 9],
    [4, 14],
    [3, 7],
    [1, 21],
    [0, 5],
  ],
  [
    { referrer: "https://twitter.com", count: 24 },
    { referrer: "direct", count: 18 },
    { referrer: "https://news.ycombinator.com", count: 11 },
    { referrer: "https://www.google.com", count: 6 },
  ],
  [
    { device_type: "desktop", count: 36 },
    { device_type: "mobile", count: 19 },
    { device_type: "tablet", count: 4 },
  ],
);

seed(
  "https://docs.python.org/3/library/asyncio-task.html",
  2,
  [
    [2, 2],
    [1, 1],
  ],
  [{ referrer: "direct", count: 3 }],
  [{ device_type: "desktop", count: 3 }],
);

seed(
  "https://github.com/anthropics/anthropic-sdk-python",
  0,
  [],
  [],
  [],
);

// --- contract response builders --------------------------------------------

function shortUrlFor(code: string): string {
  return `${BASE_URL}/${code}`;
}

function toSummary(r: MockRecord): LinkSummary {
  const total = Object.values(r.dailyClicks).reduce((a, b) => a + b, 0);
  return {
    short_code: r.short_code,
    short_url: shortUrlFor(r.short_code),
    long_url: r.long_url,
    created_at: isoZ(r.created_at),
    total_clicks: total,
  };
}

/** Contiguous daily buckets, zero-filled, from created_at date through today UTC. */
function buildBuckets(r: MockRecord) {
  const buckets: Array<{ date: string; count: number }> = [];
  const cursor = new Date(
    Date.UTC(
      r.created_at.getUTCFullYear(),
      r.created_at.getUTCMonth(),
      r.created_at.getUTCDate(),
    ),
  );
  const today = ymd(new Date());
  // walk day-by-day until we pass today; always emit at least today's bucket
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const key = ymd(cursor);
    buckets.push({ date: key, count: r.dailyClicks[key] ?? 0 });
    if (key === today) break;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (buckets.length > 366) break; // safety valve
  }
  return buckets;
}

function toStats(r: MockRecord): LinkStats {
  const clicks_over_time = buildBuckets(r);
  const total_clicks = clicks_over_time.reduce((a, b) => a + b.count, 0);
  const top_referrers = [...r.referrers]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  return {
    short_code: r.short_code,
    short_url: shortUrlFor(r.short_code),
    long_url: r.long_url,
    created_at: isoZ(r.created_at),
    total_clicks,
    clicks_over_time,
    top_referrers,
    device_breakdown: r.devices.filter((d) => d.count > 0),
  };
}

// --- the public stub API (mirrors HTTP routes) ------------------------------

/** Validate like the backend would: well-formed http/https URL only. */
function isValidHttpUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return false;
  }
  return u.protocol === "http:" || u.protocol === "https:";
}

async function delay<T>(value: T, ms = 320): Promise<T> {
  await new Promise((res) => setTimeout(res, ms));
  return value;
}

/** Thrown by the stub to mimic non-2xx responses; client maps to ApiError. */
export class MockHttpError extends Error {
  constructor(
    public status: number,
    public body: { error: string },
  ) {
    super(body.error);
  }
}

export const mockApi = {
  async createLink(long_url: string): Promise<CreatedLink> {
    if (!isValidHttpUrl(long_url)) {
      throw new MockHttpError(400, {
        error: "Invalid URL. Must be a valid http(s) URL.",
      });
    }
    const id = ++nextId;
    const rec: MockRecord = {
      id,
      short_code: base62(id * 56789 + 824),
      long_url: long_url.trim(),
      created_at: new Date(),
      dailyClicks: {},
      referrers: [],
      devices: [],
    };
    records.unshift(rec); // newest first in our store
    return delay({
      short_code: rec.short_code,
      short_url: shortUrlFor(rec.short_code),
      long_url: rec.long_url,
      created_at: isoZ(rec.created_at),
    });
  },

  async listLinks(): Promise<ListLinksResponse> {
    const links = [...records]
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
      .map(toSummary);
    return delay({ links });
  },

  async getStats(short_code: string): Promise<LinkStats> {
    const rec = records.find((r) => r.short_code === short_code);
    if (!rec) {
      throw new MockHttpError(404, { error: "Short link not found." });
    }
    return delay(toStats(rec));
  },
};
