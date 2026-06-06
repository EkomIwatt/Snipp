# Snipp — Frontend (Instance 2)

React (Vite) dashboard for Snipp: a shorten form, a recent-links list, and a
per-link stats page with charts. Built against the **frozen interface contracts**
in the root `CLAUDE.md` (Contracts 1, 2, 3, 5).

## Stack
- **React 19** + **TypeScript** (strict) + **Vite 6**
- **React Router 7** for the two routes
- **Recharts** for the clicks-over-time and device-breakdown charts
- **Vitest** + **Testing Library** for tests

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

By default the app runs against **in-memory fixtures** of the frozen contract
(`VITE_USE_MOCKS=true`), so it works with **no backend running**. A `demo data`
badge in the header indicates mock mode.

### Point at the real backend
Copy `.env.example` to `.env` and set:

```ini
VITE_USE_MOCKS=false
# Either use the dev proxy (leave base URL empty) ...
VITE_API_BASE_URL=
VITE_PROXY_TARGET=http://localhost:8000
# ... or call the API origin directly (backend must allow CORS for :5173)
# VITE_API_BASE_URL=http://localhost:8000
```

In dev, requests go to relative `/api/*` and Vite proxies them to the backend
(`vite.config.ts`), so CORS isn't needed. Setting `VITE_API_BASE_URL` to a full
origin calls the API directly instead.

## Scripts
| Command | What |
|---|---|
| `npm run dev` | Vite dev server (port 5173) |
| `npm run build` | Type-check + production build |
| `npm run typecheck` | `tsc` only |
| `npm test` | Run the Vitest suite once |

## Layout
```
src/
  api/          types.ts (contract mirrors) · mocks.ts (frozen-contract stub) · client.ts
  components/   ShortenForm · RecentLinks · CopyButton · Icon · charts/ · TopReferrers
  pages/        HomePage (form + recent list) · StatsPage (charts)
  lib/          format.ts (display helpers)
```

## Contract notes (consumer side)
- The API-provided `short_url` is always displayed **verbatim** — the frontend
  never constructs short URLs.
- `clicks_over_time` is assumed already contiguous & zero-filled by the backend.
- A `"direct"` referrer is rendered as a normal row ("Direct / none").
- Errors use the shared `{ "error": "..." }` shape; 400 (invalid URL) and 404
  (unknown code) get distinct, friendly UI messages.

## Routes
- `/` — shorten form + recent links
- `/stats/:shortCode` — per-link analytics

> Note: the backend reserves root-level `/{short_code}` for the redirect. The SPA
> deliberately namespaces its analytics view under `/stats/:shortCode` to avoid
> colliding with that path when served behind the same origin at merge time.
