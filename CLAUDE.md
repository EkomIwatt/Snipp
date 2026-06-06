# Snipp — Multi-Agent Coordination File

## Project goal
Build **Snipp**, a URL shortener with click analytics. A user pastes a long `http(s)` URL and
receives a short Base62 code (e.g. `localhost:8000/aB3xK`). Visiting the code issues a **302**
redirect to the original URL and records a click (timestamp, referrer, user-agent, coarse
device type) — logging must **never** block or break the redirect. A per-link stats page shows
total clicks, a daily clicks-over-time line chart, a top-referrers list, and a device
breakdown, plus a copy button; a recent-links list links to each stats page. Stack: **FastAPI +
Postgres** (backend) and **React/Vite + Recharts** (frontend), wired across **one frozen JSON
contract**. Out of scope: auth, uploads, real-time, rate limiting, custom aliases, geo, QR,
TTL. **The primary deliverable is the workflow** — both instances merging cleanly through the
Reconciler with the contract holding, captured in a short `BUILT-WITH-SWARM.md`.

## Decomposition rationale
There is exactly **one natural seam**: the HTTP server (FastAPI, Postgres, redirect, click
logging, stats aggregation) vs. the browser client (React shorten form, recent-links list,
stats page with charts). They are separated by a single clean JSON contract, so **2 instances**
is both the minimum and the correct count — biased to fewest, this is the smallest split that is
still a real parallel test.

- **Cross-cutting glue folded, not split.** `docker-compose` (Postgres + backend) and CORS
  config fold into **Instance 1 (Backend)** — it is the natural owner of "how to run the API and
  its database" (Rule a). The frontend's API base-URL/proxy config is owned by **Instance 2
  (Frontend)**. `BUILT-WITH-SWARM.md` is left as a **merge-time artifact** for the human /
  Reconciler (Rule b) — it documents the run and can only be written after reconciliation. No
  glue is substantial enough to earn a third instance (Rule c does not apply).
- **Quality folds into owners.** Backend owns its own tests (code gen/uniqueness, redirect +
  click logging, stats aggregation); frontend owns its own rendering checks. No separate QA
  instance.
- **Fully parallel, one sequenced step.** Once the contract is `FROZEN`, the frontend builds
  entirely against stubs of it and the backend consumes nothing from the frontend, so the two
  run concurrently with zero runtime dependency. The **only** sequenced work is final
  integration (CORS + dev-proxy wiring, end-to-end smoke), which belongs to the Reconciler at
  merge time, not to either instance.

## Status legend
IN PROGRESS · PENDING · BLOCKED · DONE · ASSUMED · WAITING ON <who/what>

---

## INTERFACE CONTRACTS  —  STATUS: FROZEN
<!-- Becomes FROZEN only on human ratification. After that: no edits without the human. -->

**Conventions (apply to every contract below):**
- All JSON. All timestamps are **ISO 8601 UTC with a trailing `Z`** (e.g. `2026-06-06T12:34:56Z`).
- Every link-shaped response includes a **full `short_url`** (host + code), built by the backend
  from a `BASE_URL` env var. The **frontend never constructs short URLs** — it displays whatever
  `short_url` the API returns. `ASSUMED` default `BASE_URL=http://localhost:8000`.
- `device_type` is one of: `desktop` · `mobile` · `tablet` · `unknown`.
- Error responses share one shape: `{ "error": "<human-readable message>" }`.

### Contract 1: Create link — `POST /api/links`
- Producer: Instance 1 (Backend) · Consumer: Instance 2 (Frontend, shorten form)
- Shape / format:
  ```
  Request  (application/json):
    { "long_url": "https://example.com/very/long/path?x=1" }

  Response 201 Created:
    {
      "short_code": "aB3xK",
      "short_url":  "http://localhost:8000/aB3xK",
      "long_url":   "https://example.com/very/long/path?x=1",
      "created_at": "2026-06-06T12:34:56Z"
    }

  Response 400 Bad Request (not a well-formed http/https URL):
    { "error": "Invalid URL. Must be a valid http(s) URL." }
  ```

### Contract 2: List links — `GET /api/links`
- Producer: Instance 1 (Backend) · Consumer: Instance 2 (Frontend, recent-links list)
- Notes: ordered **most-recent-first**; returns all links (no auth, no pagination in MVP).
- Shape / format:
  ```
  Response 200 OK:
    {
      "links": [
        {
          "short_code":   "aB3xK",
          "short_url":    "http://localhost:8000/aB3xK",
          "long_url":     "https://example.com/very/long/path?x=1",
          "created_at":   "2026-06-06T12:34:56Z",
          "total_clicks": 42
        }
      ]
    }
  ```

### Contract 3: Link stats — `GET /api/links/{short_code}/stats`
- Producer: Instance 1 (Backend) · Consumer: Instance 2 (Frontend, stats page)
- Notes that the frontend may rely on (backend guarantees these so the client stays dumb):
  - `clicks_over_time` is **contiguous daily buckets, zero-filled**, from the link's
    `created_at` date through today (UTC), each `date` as `YYYY-MM-DD`. A link with no clicks
    still returns at least today's bucket with `count: 0`.
  - `top_referrers` is sorted descending by `count`, max 10 rows; a missing/empty `Referer` is
    normalized to the literal string `"direct"`.
  - `device_breakdown` returns one row per device type that has ≥1 click (may omit categories
    with zero clicks); `unknown` is a valid category.
- Shape / format:
  ```
  Response 200 OK:
    {
      "short_code":   "aB3xK",
      "short_url":    "http://localhost:8000/aB3xK",
      "long_url":     "https://example.com/very/long/path?x=1",
      "created_at":   "2026-06-06T12:34:56Z",
      "total_clicks": 42,
      "clicks_over_time": [
        { "date": "2026-06-01", "count": 0 },
        { "date": "2026-06-02", "count": 12 }
      ],
      "top_referrers": [
        { "referrer": "https://twitter.com", "count": 20 },
        { "referrer": "direct",              "count": 10 }
      ],
      "device_breakdown": [
        { "device_type": "desktop", "count": 30 },
        { "device_type": "mobile",  "count": 10 },
        { "device_type": "tablet",  "count": 2  }
      ]
    }

  Response 404 Not Found (unknown short_code):
    { "error": "Short link not found." }
  ```

### Contract 4: Redirect — `GET /{short_code}`
- Producer: Instance 1 (Backend) · Consumer: **none via fetch** — hit directly by the browser.
  Listed so the frontend knows the contract for the links it renders, and so the path namespace
  (`/{short_code}` at root) is reserved away from `/api/*`.
- Behavior:
  ```
  Known code   -> 302 Found, header  Location: <long_url>  ; records one click
                  (click logging is best-effort/non-blocking — redirect succeeds even if
                   logging fails).
  Unknown code -> 404 Not Found, friendly body (HTML or plain text; not consumed as JSON).
  ```

### Contract 5: Errors & status codes (cross-cutting)
- Producer: Instance 1 · Consumer: Instance 2
- Shape / format:
  ```
  Error body (all JSON API errors):  { "error": "<message>" }
  Status codes:
    400  invalid / malformed URL on create
    404  unknown short_code (stats endpoint -> JSON error; redirect -> friendly page)
    201  link created
    200  successful reads
  CORS: backend allows the frontend dev origin (ASSUMED http://localhost:5173).
  ```

---

## ESCALATIONS & PROPOSED AMENDMENTS
<!-- Instances write structured requests + *proposed* amendments here. Never edit the
     frozen block or another instance's section directly. Human resolves. -->
(empty at start)

---

## INSTANCE 1 — Backend API (FastAPI + Postgres)  ·  STATUS: DONE
**Owns:** the entire backend service — FastAPI app, routes (`POST /api/links`, `GET /api/links`,
`GET /api/links/{short_code}/stats`, `GET /{short_code}` redirect), Base62 short-code generation
over the internal numeric id, click logging, the stats aggregation queries, the Postgres schema
(`links`, `clicks`) and migrations, backend tests, `docker-compose` (Postgres + backend), and
backend CORS config. All backend files (e.g. `backend/`).
**Does NOT touch:** any React/frontend code, charting, or frontend build config; the frozen
contract block above; `BUILT-WITH-SWARM.md` (merge-time artifact).
**Assigned skills:** fastapi-expert, postgres-pro, api-designer, test-master

**Role prompt:**
You are **Instance 1, the Backend API owner** for Snipp. Build a FastAPI + Postgres service that
exposes Contracts 1–5 above exactly as written. Data model: `links(id PK, short_code unique
indexed, long_url, created_at)` and `clicks(id PK, link_id FK→links.id indexed, clicked_at,
referrer nullable, user_agent nullable, device_type nullable)`. Generate short codes with
**Base62 over the internal numeric id** (no collisions, sequential ids not exposed beyond the
encoded form). On redirect, issue a **302** to `long_url` and record a click capturing timestamp,
`Referer`, user-agent, and a coarse device type (desktop/mobile/tablet/unknown derived from the
UA) — **logging must be best-effort and must never block or break the redirect**; unknown codes
return a friendly **404**. The stats endpoint must return **zero-filled contiguous daily buckets**,
top referrers (empty referrer → `"direct"`, max 10), and a device breakdown, per Contract 3.
Build `short_url` from a `BASE_URL` env var (default `http://localhost:8000`). Provide a
`docker-compose` that brings up Postgres (and the API) and configure CORS to allow the frontend
dev origin (default `http://localhost:5173`).
You **produce** Contracts 1, 2, 3, 4, 5 (consume none). Write **basic tests** for: code
generation + uniqueness, redirect + click logging (including the "logging fails, redirect still
succeeds" path), and the stats aggregation query. Keep strictly to the frozen contract — if a
shape feels wrong, do **not** change it unilaterally: write a proposed amendment in the
ESCALATIONS section and flag `WAITING ON human`.
Follow the `swarm-worker` runtime protocol for all shared-file, escalation, and git rules.

**Work log:**
- 2026-06-06T18:30Z — Instance 1. Confirmed ownership (backend service under `backend/`) and the
  contracts I produce (1–5, consume none). Contracts read as FROZEN; built against them exactly.
- 2026-06-06T18:35Z — Instance 1. Backend complete and self-tested. STATUS: DONE.
  **What I built** (all under `backend/`):
  - FastAPI app (`app/main.py`) — CORS for `FRONTEND_ORIGIN` (default `http://localhost:5173`),
    idempotent `create_all` on startup, `APIError`→`{"error": ...}` handler, `/health`.
  - Routes (`app/routers/links.py`): `POST /api/links` (Contract 1, 201/400),
    `GET /api/links` (Contract 2, most-recent-first + `total_clicks`),
    `GET /api/links/{short_code}/stats` (Contract 3, 200/404 JSON),
    `GET /{short_code}` redirect (Contract 4, 302 + best-effort click log; unknown → friendly
    HTML 404). Redirect catch-all registered LAST so it never shadows `/api/*`, `/health`, `/docs`.
  - Base62 over `id + offset` (`app/base62.py`) — bijective, uniqueness inherited from PK; yields
    5-char codes. Models `links`/`clicks` (`app/models.py`). Stats aggregation in Python
    (`app/stats.py`): zero-filled contiguous daily buckets created_at→today UTC, top referrers
    (empty/whitespace/missing Referer → `"direct"`, desc, max 10), device breakdown (rows ≥1 click).
  - `short_url` built from `BASE_URL` (default `http://localhost:8000`) — frontend never constructs it.
  - `docker-compose.yml` (Postgres + API), `db/init.sql` schema, `Dockerfile`, `.env.example`, README.
  - **Tests** (`tests/`, 34 passing on in-memory SQLite, no Postgres needed): Base62 gen+uniqueness,
    device detection, create/list, redirect + click logging **including the "logging fails →
    redirect still 302" path**, stats aggregation. Also ran a live uvicorn smoke test against all
    endpoints + CORS preflight — all contract shapes verified byte-for-byte.
  - **Best-effort logging detail a merger should note**: redirect captures `long_url`/`id` into
    locals *before* the click-logging try/except, because a logging-failure rollback expires the
    ORM instance and a later lazy attribute load would raise `MissingGreenlet`.
  - **ASSUMED (per contract, unchanged)**: `BASE_URL=http://localhost:8000`,
    `FRONTEND_ORIGIN=http://localhost:5173`. No escalations — frozen contracts implemented as written.
  - **Runtime note**: code is Python 3.9-compatible (used `typing.Optional` instead of `X | None`)
    since the local interpreter is 3.9; Dockerfile pins 3.12. Behavior identical on both.
  - **Contract surfaces a merger should double-check** against the real frontend: timestamps are
    `...Z` second-precision; `clicks_over_time` always has ≥1 bucket; `device_breakdown` omits
    zero-count categories; all errors are `{"error": "..."}` with codes 201/200/400/404.

---

## INSTANCE 2 — Frontend Dashboard (React/Vite + Recharts)  ·  STATUS: DONE
**Owns:** the entire React (Vite) app — shorten form, recent-links list/table, per-link stats
page (total clicks, clicks-over-time line chart, top-referrers list, device-breakdown chart via
Recharts), the copy-to-clipboard button, API client layer, and the frontend API base-URL / dev
proxy config. All frontend files (e.g. `frontend/`).
**Does NOT touch:** any FastAPI/Postgres/backend code, the redirect route, `docker-compose`, the
frozen contract block above, or `BUILT-WITH-SWARM.md`.
**Assigned skills:** react-expert, ui-ux-pro-max, frontend-design

**Role prompt:**
You are **Instance 2, the Frontend Dashboard owner** for Snipp. Build a React (Vite) app with
three views: (1) a **shorten form** that POSTs to `/api/links` and shows the returned `short_url`
with a one-click **copy** button; (2) a **recent-links list** from `GET /api/links` with click
counts, each row linking to its stats page; (3) a **per-link stats page** from
`GET /api/links/{short_code}/stats` rendering total clicks, a **clicks-over-time line chart**
(daily buckets — the API already zero-fills them), a **top-referrers** list, and a
**device-breakdown** chart, using **Recharts**. Always display the API-provided `short_url`
verbatim — **never construct short URLs yourself**. Handle the contract's error shape
(`{ "error": "..." }`) and status codes (400 invalid URL, 404 unknown code) with clear UI
messages.
You **consume** Contracts 1, 2, 3, 5 — build against **stubs/fixtures of the frozen contract**
(local mock responses matching the exact shapes above) so you are fully independent of the
backend while building. You produce none. Point your API client at a configurable base URL
(default backend `http://localhost:8000`, dev proxy to it). If a contract shape blocks you, do
**not** invent your own: write a proposed amendment in the ESCALATIONS section and flag
`WAITING ON human` — keep building other views against the stub meanwhile.
Follow the `swarm-worker` runtime protocol for all shared-file, escalation, and git rules.

**Work log:**

- **2026-06-06 — Instance 2 — STATUS: DONE.** Built the full React (Vite + TS) app under
  `frontend/`. All three views ship and self-test green against frozen-contract stubs.
  - **Stack:** React 19 + TypeScript (strict) + Vite 6, React Router 7, Recharts 2, Vitest 3 +
    Testing Library.
  - **Contracts consumed (1, 2, 3, 5):** mirrored as types in `src/api/types.ts`; faithful
    in-memory stub in `src/api/mocks.ts` (zero-filled contiguous daily buckets through today UTC,
    `top_referrers` sorted desc + capped at 10, `device_breakdown` omits zero categories,
    `"direct"` referrer, 400 on bad URL, 404 on unknown code, full `short_url`, ISO-8601-Z).
    `src/api/client.ts` switches stub ⇄ real HTTP via `VITE_USE_MOCKS` and normalizes every
    failure to one `ApiError` carrying the Contract-5 `{ error }` message + status.
  - **Views:** shorten form (Contract 1, copy button, 400 handling), recent-links list
    (Contract 2, most-recent-first, each row → `/stats/:short_code`), stats page (Contract 3:
    total clicks KPI, clicks-over-time area chart, top-referrers bars, device-breakdown donut,
    friendly 404). `short_url` is always rendered verbatim — never constructed client-side.
  - **Frontend-owned config:** `vite.config.ts` dev-proxies `/api` → `http://localhost:8000`
    (default), so no CORS needed in dev; `.env.example` documents `VITE_API_BASE_URL` /
    `VITE_USE_MOCKS` / `VITE_PROXY_TARGET`. Default `VITE_USE_MOCKS=true` so the app runs fully
    standalone (header shows a `demo data` badge).
  - **Verified:** `npm run typecheck` clean · `npm test` 11/11 pass (contract conformance +
    rendering) · `npm run build` succeeds (Recharts code-split onto the stats route) · dev server
    boots and serves `/`, `/stats/:code` with no errors.
  - **Routing note for the Reconciler:** the SPA namespaces its stats view under
    `/stats/:short_code` to avoid colliding with the backend's root-level `/{short_code}` redirect
    when both are eventually served behind one origin.
  - **Contract surfaces a merger should double-check** at integration: the real backend's
    `clicks_over_time` is contiguous + zero-filled (UI does not fill gaps); referrer `"direct"`
    arrives as that literal string; `device_breakdown` may omit zero categories; error bodies use
    `{ "error": "..." }` with 400/404 as specified.
  - **No escalations.** Frozen contracts were sufficient to build the entire domain against stubs.
  - **ASSUMED items:** stub uses `BASE_URL=http://localhost:8000` to render realistic
    `short_url`s (matches the contract's ASSUMED default) — irrelevant once `VITE_USE_MOCKS=false`,
    since the UI then displays whatever real `short_url` the API returns. SPA dev origin
    `http://localhost:5173` (matches the contract's ASSUMED CORS origin).
