# Deploying Snipp (free, permanent, public)

A portfolio-ready deploy on free tiers:

```
  Browser ──> <app>.vercel.app          React/Vite app   (Vercel,  free)
                  │  fetch /api/*  (cross-origin → CORS)
                  ▼
            <api>.onrender.com           FastAPI service  (Render,  free)
                  │
                  ▼
            Neon Postgres                managed database (Neon,    free)

  Short links (https://<api>.onrender.com/aB3xK) are hit directly by the
  browser → 302 redirect to the original URL.
```

> **Cold starts:** Render's free web service sleeps after ~15 min idle. The first
> request (or first click on a short link) after a nap takes ~30–60s to wake, then
> it's fast again. Expected on the free tier.

Pick your two names up front so there's no back-and-forth on CORS. This guide uses:

- Render service name `snipp-api`  → `https://snipp-api.onrender.com`
- Vercel project name `snipp`       → `https://snipp.vercel.app`

Substitute your own and keep them consistent across the env vars below.

---

## Phase 2 — Neon (managed Postgres)

1. Sign up at <https://neon.tech> (no card required) and create a project.
2. Copy the **connection string**. It looks like:
   ```
   postgresql://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require&channel_binding=require
   ```
   Paste it verbatim — the backend normalizes it for the async driver automatically
   (forces `+asyncpg`, enables SSL, drops the libpq-only query args). See
   `backend/app/database.py`.

## Phase 3 — Render (FastAPI backend)

1. <https://dashboard.render.com> → **New** → **Web Service** → connect this GitHub repo.
2. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
     *(or leave Render to use the Dockerfile — it already honors `$PORT`)*
   - **Instance Type:** Free
3. **Environment** → add:

   | Key               | Value                                               |
   |-------------------|-----------------------------------------------------|
   | `DATABASE_URL`    | *(the Neon string from Phase 2)*                    |
   | `BASE_URL`        | `https://snipp-api.onrender.com`                    |
   | `FRONTEND_ORIGIN` | `https://snipp.vercel.app`                          |

   - `BASE_URL` is the **host baked into every short link** — it must be this
     service's own public URL.
   - `FRONTEND_ORIGIN` is the CORS allow-list. It accepts a **comma-separated list**,
     so to also allow Vercel preview deployments use e.g.
     `https://snipp.vercel.app,https://snipp-git-main-<you>.vercel.app`.
4. Create the service. On first boot the app runs `create_all` and provisions the
   `links` / `clicks` tables in Neon. Verify: open
   `https://snipp-api.onrender.com/health` → `{"status":"ok"}`.

## Phase 4 — Vercel (React/Vite frontend)

1. <https://vercel.com> → **Add New** → **Project** → import this repo.
2. Settings:
   - **Root Directory:** `frontend`
   - Framework preset **Vite** is auto-detected (Build `npm run build`, Output `dist`).
     `frontend/vercel.json` adds the SPA rewrite so deep links like `/stats/:code`
     don't 404 on refresh.
3. **Environment Variables** → add:

   | Key                 | Value                                |
   |---------------------|--------------------------------------|
   | `VITE_API_BASE_URL` | `https://snipp-api.onrender.com`     |
   | `VITE_USE_MOCKS`    | `false`                              |

4. Deploy. Open `https://snipp.vercel.app`, paste a long URL, hit **Snip it**, then
   click the short link and open its stats page.

## If the names didn't match your guesses

Only the CORS pairing can bite you. If the live Vercel URL differs from what you put
in Render's `FRONTEND_ORIGIN`, update that env var on Render (and redeploy — env
changes trigger a rebuild). Symptom of a mismatch: the UI shows a network/CORS error
and the browser console logs a blocked cross-origin request.

## Local development is unchanged

Local still uses the Vite dev proxy (no CORS) and the `.env` files in `backend/` and
`frontend/` (both git-ignored). Hosted config lives entirely in the Render/Vercel
dashboards. See `backend/README.md` and `frontend/.env.example`.
