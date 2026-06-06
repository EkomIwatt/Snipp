# Snipp — Backend (Instance 1)

FastAPI + Postgres URL shortener with click analytics. Implements the frozen Contracts 1–5
from the root `CLAUDE.md`.

## Endpoints

| Method | Path                              | Contract | Purpose                                  |
|--------|-----------------------------------|----------|------------------------------------------|
| POST   | `/api/links`                      | 1        | Create a short link (201 / 400)          |
| GET    | `/api/links`                      | 2        | List links, most-recent-first, w/ counts |
| GET    | `/api/links/{short_code}/stats`   | 3        | Per-link stats (200 / 404)               |
| GET    | `/{short_code}`                   | 4        | 302 redirect + best-effort click logging |
| GET    | `/health`                         | —        | Liveness probe                           |

All API errors share the shape `{ "error": "<message>" }`. Timestamps are ISO 8601 UTC with a
trailing `Z`. Every link response carries a full `short_url` built from `BASE_URL`.

## Run with Docker (Postgres + API)

```bash
docker compose up --build
# API on http://localhost:8000  ·  docs at http://localhost:8000/docs
```

`docker-compose.yml` brings up Postgres (schema applied from `db/init.sql` on first boot) and the
API. The app also runs an idempotent `create_all` on startup as a fallback.

## Run locally (without Docker)

```bash
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # Windows
# point DATABASE_URL at a running Postgres, or use SQLite for a quick spin:
DATABASE_URL="sqlite+aiosqlite:///./snipp.db" .venv/Scripts/python -m uvicorn app.main:app --reload
```

## Configuration (env / `.env`)

| Var               | Default                                             | Meaning                              |
|-------------------|-----------------------------------------------------|--------------------------------------|
| `BASE_URL`        | `http://localhost:8000`                             | Host used to build every `short_url` |
| `DATABASE_URL`    | `postgresql+asyncpg://snipp:snipp@localhost:5432/snipp` | Async SQLAlchemy URL             |
| `FRONTEND_ORIGIN` | `http://localhost:5173`                             | CORS-allowed frontend dev origin     |

## Tests

```bash
.venv/Scripts/python -m pytest -q
```

Covers Base62 generation + uniqueness, device detection, create/list, redirect + click logging
(including the "logging fails → redirect still succeeds" path), and stats aggregation
(zero-filled daily buckets, referrer normalization, device breakdown). Tests use an in-memory
SQLite database, so no Postgres is required to run them.

## Design notes

- **Short codes**: Base62 over `id + offset` — bijective, so uniqueness is inherited from the
  primary key; the offset yields pleasant 5-char codes and hides low sequential ids.
- **Click logging is best-effort**: wrapped in try/except inside the redirect handler. Redirect
  data (`long_url`) is captured into locals *before* logging so a rollback can never affect it.
- **Stats aggregation in Python** from raw click rows — makes the contract guarantees
  (contiguous zero-filled daily buckets, `direct` normalization, device rows) explicit and
  DB-portable.
