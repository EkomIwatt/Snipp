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

---

*Coordination file: `CLAUDE.md`. Branches preserved: `instance/backend`, `instance/frontend`
(not deleted — kept reversible until the integration is accepted).*
