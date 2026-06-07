# Built with Swarm — Snipp

Snipp (a URL shortener with click analytics) was built as **Project 1 of 10** in an
AI-accelerated full-stack ladder, and as the **first real test of the Swarm multi-agent
workflow**. The point of this run was not the app — it was to prove the coordination machinery:
*can two isolated agents, each building against one frozen contract without ever seeing the
other's code, be merged into one working system with the contract holding?*

**Answer: yes — zero mismatches, zero escalations, both test suites green.**

---

## 1. The workflow

| Phase | Role | What happened |
|-------|------|---------------|
| Plan | **Initialiser** | Digested the brief, found one natural seam (server vs. client), chose the **minimum** split — 2 instances — drafted role prompts, and proposed 5 interface contracts. |
| Freeze | **Human** | Ratified the contracts (`PROPOSED → FROZEN`) on `main` before any worktree branched, so all instances provably shared identical contract text. |
| Build | **2 Workers** | Each ran in its own git worktree/branch, wrote only to its own `CLAUDE.md` section, and built against the frozen contract — the frontend stubbing the backend entirely. |
| Merge | **Reconciler** | Audited the coordination file, merged producer→consumer in dependency order, proved every contract holds on both *real* sides, and ran both test suites. |

The **filesystem was the only shared medium**: one `CLAUDE.md` coordination file, split one
section per instance to prevent concurrent-write collisions.

## 2. The frozen contract

One clean JSON contract, frozen before a line of code was written (full text in `CLAUDE.md`):

| # | Endpoint | Shape |
|---|----------|-------|
| 1 | `POST /api/links` | `{long_url}` → 201 `{short_code, short_url, long_url, created_at}` |
| 2 | `GET /api/links` | `{links:[{…, total_clicks}]}`, most-recent-first |
| 3 | `GET /api/links/{short_code}/stats` | `{total_clicks, clicks_over_time[], top_referrers[], device_breakdown[]}` |
| 4 | `GET /{short_code}` | 302 redirect + `Location`; non-blocking click log; 404 HTML for unknown |
| 5 | Errors | `{error: string}`; 400 invalid URL · 404 unknown · 201 create · 200 reads |

Three deliberate decoupling decisions in the contract proved decisive:
- **Backend returns a full `short_url`**, not just the code — so the frontend never hardcodes the
  backend host and simply displays what it's given.
- **`clicks_over_time` is zero-filled contiguous daily buckets, computed backend-side** — the
  chart code stays dumb.
- **Empty referrer normalized to `"direct"`; `device_breakdown` omits zero-count categories** —
  both sides agreed on the edge cases up front.

## 3. The split

- **Instance 1 — Backend API** (`fastapi-expert`, `postgres-pro`, `api-designer`, `test-master`):
  owned `backend/` — FastAPI + Postgres, Base62 codes over the internal id, the redirect with
  best-effort click logging, the stats aggregation, docker-compose + CORS. **Produced** all 5
  contracts.
- **Instance 2 — Frontend Dashboard** (`react-expert`, `ui-ux-pro-max`, `frontend-design`):
  owned `frontend/` — React/Vite app (shorten form, recent-links list, stats page with Recharts,
  copy button), an API client with a frozen-contract mock layer, and the dev proxy. **Consumed**
  contracts 1, 2, 3, 5.

Cross-cutting glue was *folded, not split*: compose/CORS into the backend, proxy/env into the
frontend, this document left as the Reconciler's merge-time artifact. No third instance.

## 4. Reconciliation report

**Pre-merge audit:** both sections `DONE`; **zero open escalations**; the two `ASSUMED` values
(`BASE_URL=http://localhost:8000`, `FRONTEND_ORIGIN=http://localhost:5173`) were kept unchanged
on both sides; all "check at merge" notes verified.

**Merge order:** producer first. `instance/backend` (`0d8cdf9`) → `main`, then
`instance/frontend` (`90efcf9`) → `main`. Both merges clean — disjoint `backend/` vs `frontend/`
paths, and the `CLAUDE.md` auto-merged (each instance touched only its own section).

**Contract conformance — every contract proven on both *real* sides:**

| # | Contract | Producer (real code) | Consumer (real code) | Verdict |
|---|----------|----------------------|----------------------|---------|
| 1 | Create | `routers/links.py:38` | `api/client.ts:93`, `api/types.ts:11` | ✅ PASS |
| 2 | List | `routers/links.py:50` | `api/client.ts:104`, `api/types.ts:27` | ✅ PASS |
| 3 | Stats | `stats.py:57` | `api/types.ts:47`, `charts/DeviceBreakdownChart.tsx:45` | ✅ PASS |
| 4 | Redirect | `routers/links.py:77` (302, locals-before-log) | SPA namespaced at `/stats/:shortCode` — no shadow | ✅ PASS |
| 5 | Errors | `errors.py:16`, CORS `main.py:24` | `api/client.ts:71` reads `body.error` | ✅ PASS |

The frontend's stub (`api/mocks.ts`) matched the backend's real output **byte-for-byte**,
including both error messages, the zero-filled buckets, the `"direct"` normalization, the
top-10 referrer cap, and the `count>0` device filter. This is the result the whole exercise was
testing for: **the freeze held, so the two halves fit on first contact.**

**Integration tests (the previously-stubbed boundary, now real):**
- Backend — `34 passed`. Tests run the real ASGI app through `httpx` over in-memory SQLite, so
  routes and JSON serialization are exercised for real (Base62 uniqueness, redirect + click
  logging incl. the "logging fails, redirect still succeeds" path, stats aggregation).
- Frontend — `11 passed`, including dedicated "stub conforms to the frozen contracts" tests for
  Contracts 1–3 and the verbatim-`short_url` rendering behavior.

## 5. Notable engineering details surfaced by the workers

- **Backend:** the redirect captures `long_url`/`id` into locals *before* the click-logging
  `try/except`, because a logging-failure rollback expires the ORM instance and a later lazy
  load would raise `MissingGreenlet`. The locals keep the redirect fully independent of logging
  — exactly the "logging must never break the redirect" guarantee.
- **Backend:** code is Python 3.9-compatible (`typing.Optional` rather than `X | None`) to match
  the local interpreter; the `Dockerfile` pins 3.12. Behavior is identical and the suite passes
  on 3.9.13.
- **Frontend:** the stats view is namespaced at `/stats/:shortCode` so the SPA router never
  shadows the backend's root-level `/{short_code}` redirect when both are served from one origin.

## 6. Open item for live deployment

Full Docker-based live e2e (compose Postgres + running both servers + a real
shorten→redirect→stats round-trip over HTTP) was **not executed** here — Docker isn't available
in this environment. To run it locally:

```bash
# 1. Backend + Postgres
cd backend && docker compose up --build          # API on :8000

# 2. Frontend in live mode (not mocks)
cd frontend && cp .env.example .env               # then set VITE_USE_MOCKS=false
npm install && npm run dev                         # UI on :5173, /api proxied to :8000
```

The contract conformance and both test suites give high confidence this round-trip works; it
remains the one check to perform on a machine with Docker.

> **Update — resolved in production.** This round-trip has since been verified **live in the
> cloud** (not just locally): create → 302 redirect → click logging → stats, all against a real
> hosted Postgres. See Section 7 for the deployment and a live smoke-test confirming every
> contract on the running services.

## 7. Live deployment — the three-layer cloud architecture

Snipp is deployed publicly on free tiers, with the same backend/frontend seam from the build
becoming a clean three-platform split: a static frontend, a live API server, and a managed
database — each hosted by a service suited to that layer.

```
   visitor's browser
        │
        ▼
  ┌───────────────────────────┐
  │  VERCEL                    │  snipp-kappa.vercel.app
  │  Serves the React UI       │  the page you see + interact with
  └───────────────────────────┘
        │  fetch /api/...  (HTTPS, cross-origin → CORS)
        ▼
  ┌───────────────────────────┐
  │  RENDER                    │  snipp-api.onrender.com
  │  Runs the FastAPI server   │  the logic: routes, redirect, aggregation
  └───────────────────────────┘
        │  SQL
        ▼
  ┌───────────────────────────┐
  │  NEON                      │  managed Postgres (eu-central-1)
  │  Stores links + clicks     │  durable memory, independent of restarts
  └───────────────────────────┘
```

| Platform | Hosts | Role in Snipp | Analogy |
|----------|-------|---------------|---------|
| **Vercel** | The **frontend** (Instance 2). Builds `frontend/` with `npm run build` and serves the static React/Vite bundle over a global CDN. | The **face** — shorten form, recent-links list, stats page + charts. Holds no data and no business logic; every action becomes an HTTP call to Render. Owns `vercel.json` (SPA rewrite) and `VITE_API_BASE_URL`. | Storefront + counter |
| **Render** | The **backend** (Instance 1). Runs the always-listening FastAPI process. | The **brain** — validates URLs, generates Base62 codes, issues the **302 redirect**, logs clicks, computes stats. The only layer that talks to the database, and the host the short links themselves point at (`/{short_code}` resolves here). | Kitchen / back office |
| **Neon** | The **database**. Managed Postgres storing the `links` and `clicks` tables. | The **memory** — persists all data across Render restarts/redeploys/sleeps. No logic; just stores and returns rows. Its separation is *why* data survived the several backend redeploys during deployment. | Filing cabinet / warehouse |

**Why three platforms, not one box:** each layer has different needs — a static frontend wants a
cheap global CDN (Vercel), a live process needs an always-on runtime (Render), and data needs
durable managed storage (Neon). The split also lets each redeploy independently: the Render
backend was redeployed several times during go-live (Python pin, CORS fix) without touching
Vercel or losing a single row in Neon. That independence is also *why* the CORS step exists — the
frontend (Vercel origin) and backend (Render origin) are genuinely separate servers, so the
backend must explicitly trust the frontend's origin via `FRONTEND_ORIGIN`.

**One full request, end to end** — opening a stats page:
1. **Vercel** serves the React app to the browser.
2. The app calls `GET /api/links/{code}/stats` on **Render**.
3. **Render** runs `SELECT`s against **Neon**, aggregates into daily buckets / referrers / devices.
4. Render returns JSON → the Vercel-served React renders the charts.

Clicking the short link itself (`/{code}`) skips Vercel entirely — straight to **Render**, which
records the click in **Neon** and 302-redirects to the original URL.

**Deployment gotchas worth recording** (each likely to recur on the other projects in the ladder):
- **Render defaulted to Python 3.14**, which has no prebuilt `pydantic-core` wheel → source build
  failed on a read-only FS. Fixed by pinning **3.12.8** (`backend/.python-version` + `PYTHON_VERSION`).
- **Hosted Postgres URLs** (Neon's `postgresql://…?sslmode=require&channel_binding=require`) aren't
  asyncpg-compatible as-is. `database.py` now normalizes them (forces `+asyncpg`, enables SSL,
  strips the libpq-only query args); local/SQLite URLs pass through untouched.
- **CORS origin must be the *exact* live Vercel URL** — Vercel appended `-kappa`
  (`snipp-kappa.vercel.app`), not the assumed bare name; the mismatch surfaced as a misleading
  "can't reach the API" box until `FRONTEND_ORIGIN` was corrected.

Full runbook: `DEPLOY.md`.

---

*Coordination file: `CLAUDE.md`. Branches preserved: `instance/backend`, `instance/frontend`
(not deleted — kept reversible until the integration is accepted).*
