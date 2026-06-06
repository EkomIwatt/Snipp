/** Small display helpers — purely presentational, never reshape contract data. */

/** "2026-06-06T12:34:56Z" -> "Jun 6, 2026". Falls back to raw string. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** "2026-06-06T12:34:56Z" -> "Jun 6, 2026, 12:34 PM" (local). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "2026-06-02" -> "Jun 2" for compact chart axes. */
export function formatDayShort(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** 1234 -> "1,234"; 0 stays "0". */
export function formatCount(n: number): string {
  return n.toLocaleString();
}

/** Strip scheme + trailing slash for a tidier on-screen URL label. */
export function prettyHost(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return (u.host + u.pathname).replace(/\/$/, "");
  } catch {
    return rawUrl;
  }
}

/** Human label for a referrer; "direct" is a real contract value, not a host. */
export function prettyReferrer(referrer: string): string {
  if (referrer === "direct") return "Direct / none";
  try {
    return new URL(referrer).host || referrer;
  } catch {
    return referrer;
  }
}
