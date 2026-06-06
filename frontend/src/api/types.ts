/**
 * Type mirrors of the FROZEN interface contracts (CLAUDE.md, Contracts 1–5).
 * These are the shapes the backend (Instance 1) produces and we consume.
 * Do NOT drift from the frozen contract — if a shape is wrong, escalate.
 */

/** device_type is one of these four (Contract conventions). */
export type DeviceType = "desktop" | "mobile" | "tablet" | "unknown";

/** Contract 1 — POST /api/links (201 Created) */
export interface CreatedLink {
  short_code: string;
  short_url: string; // full host + code, built by backend. Display verbatim.
  long_url: string;
  created_at: string; // ISO 8601 UTC, trailing Z
}

/** Contract 2 — GET /api/links rows */
export interface LinkSummary {
  short_code: string;
  short_url: string;
  long_url: string;
  created_at: string;
  total_clicks: number;
}

export interface ListLinksResponse {
  links: LinkSummary[]; // most-recent-first
}

/** Contract 3 — GET /api/links/{short_code}/stats */
export interface ClicksOverTimePoint {
  date: string; // YYYY-MM-DD, contiguous & zero-filled by backend
  count: number;
}

export interface ReferrerRow {
  referrer: string; // empty Referer normalized to literal "direct"
  count: number;
}

export interface DeviceBreakdownRow {
  device_type: DeviceType;
  count: number;
}

export interface LinkStats {
  short_code: string;
  short_url: string;
  long_url: string;
  created_at: string;
  total_clicks: number;
  clicks_over_time: ClicksOverTimePoint[];
  top_referrers: ReferrerRow[]; // sorted desc by count, max 10
  device_breakdown: DeviceBreakdownRow[]; // one row per device with >=1 click
}

/** Contract 5 — shared error body for all JSON API errors. */
export interface ApiErrorBody {
  error: string;
}
