# Snipp — Project Brief

> **Portfolio context:** Project 1 of 10 in the AI-accelerated full-stack ladder, and the **first real Swarm test**. The goal is twofold: ship a clean, demoable app, *and* exercise the multi-agent workflow on the safest possible problem (a 2-instance split with one clean JSON contract, no auth, no real-time, no uploads).

---

## 1. One-liner

A URL shortener with click analytics: paste a long URL, get a short link, and watch a dashboard of who clicked it, when, and from where.

## 2. Why this project

- **Covers the full-stack fundamentals end-to-end** with nothing exotic: REST contract design, a relational DB, a redirect done correctly, and a frontend wired to a live API.
- **Deliberately minimal surface** — no authentication, no file uploads, no WebSockets. Every "advanced" capability is saved for later projects in the ladder, so the first Swarm run shakes out the *workflow*, not the domain.
- **Naturally demoable** — a short link is instantly shareable, and the analytics page is visual.

## 3. Core features (MVP — must ship)

1. **Shorten a URL**
   - Submit a long URL, receive a short code (e.g. `localhost:8000/aB3xK`).
   - Validate the input is a well-formed `http(s)` URL; reject anything else with a clear error.
   - Short codes are generated with Base62 over an internal numeric ID (no collisions, no guessing of sequential IDs in the public path beyond the encoded form).
2. **Redirect**
   - Visiting a short code issues an HTTP **302** redirect to the original URL.
   - Unknown codes return a **404** with a friendly message.
   - Each successful redirect records a click event.
3. **Click logging**
   - On redirect, capture: timestamp, referrer (`Referer` header), user-agent, and a coarse device type (desktop/mobile/tablet) derived from the user-agent.
   - Logging must never block or break the redirect — if logging fails, the user is still redirected.
4. **Per-link stats page**
   - For a given short link, show: total clicks, a **clicks-over-time** line chart (daily buckets), a **top referrers** list, and a **device breakdown**.
   - Show the short URL itself with a one-click "copy" button.
5. **Recent links list**
   - A simple list/table of links created in this browser session (or all links, since there's no auth yet), each linking to its stats page.

## 4. Nice-to-have (only if time allows — do NOT block MVP)

- Custom aliases (user-supplied short code, with uniqueness check).
- Coarse geo lookup from IP (country-level).
- QR code for each short link.
- Link expiry (TTL).

> These are explicitly **out of scope for the first Swarm run** unless the MVP lands early. They are listed so the contract can be designed without painting us into a corner, not as commitments.

## 5. Explicitly OUT of scope

- User accounts / authentication (that's Project 2, LedgerLite).
- File uploads (Project 3).
- Real-time updates (Project 4).
- Rate limiting / abuse prevention beyond basic URL validation.
- Production-grade analytics (sessions, unique visitors) — counts and simple breakdowns only.

## 6. Tech stack

| Layer    | Choice                                                        |
|----------|---------------------------------------------------------------|
| Backend  | **FastAPI** (Python) — small, typed, fast to scaffold         |
| Database | **Postgres** — two tables: `links` and `clicks`               |
| Frontend | **React** (Vite) — a shorten form, a recent-links list, a stats page |
| Charts   | **Recharts** (or Chart.js) for the clicks-over-time + breakdowns |

> If the initialiser or worker has a strong reason to prefer Express over FastAPI, that's an acceptable swap — the contract is what matters, not the language. Default to FastAPI.

## 7. Data model (starting point — the contract owns the final shape)

**`links`**
- `id` (int, PK)
- `short_code` (string, unique, indexed)
- `long_url` (text)
- `created_at` (timestamp)

**`clicks`**
- `id` (int, PK)
- `link_id` (FK → links.id, indexed)
- `clicked_at` (timestamp)
- `referrer` (text, nullable)
- `user_agent` (text, nullable)
- `device_type` (string, nullable)

## 8. The Swarm split (proposed — to be frozen by the initialiser)

- **2 instances**, one clean JSON contract.
- **Instance A — Backend API:** owns FastAPI + Postgres. Exposes the REST endpoints and the redirect route. Owns short-code generation and click logging.
- **Instance B — Frontend dashboard:** owns the React app. Consumes the API contract. Stubs the backend against the frozen contract while building.
- **The contract** (frozen after approval) covers:
  - `POST /api/links` → create a short link → returns `{ short_code, long_url, created_at }`
  - `GET /api/links` → list links (+ click counts) for the recent-links view
  - `GET /api/links/{short_code}/stats` → `{ total_clicks, clicks_over_time[], top_referrers[], device_breakdown[] }`
  - `GET /{short_code}` → 302 redirect (owned by backend, not called by frontend directly)
  - Error response shape (e.g. `{ error: string }`) and status codes (400 invalid URL, 404 unknown code).

## 9. Definition of done

- A user can paste a URL, get a short link, click it, be redirected, and see the click reflected on the stats page.
- Backend has basic tests for: code generation/uniqueness, redirect + click logging, and the stats aggregation query.
- Frontend renders the three stats views from real API data.
- Both instances merge cleanly through the Reconciler with the frozen contract holding — **the real point of this run.**
- A short `BUILT-WITH-SWARM.md` capturing the coordination file, the frozen contract, and the reconciliation report (this is the portfolio narrative).