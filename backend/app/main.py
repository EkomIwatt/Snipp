"""Snipp backend application entrypoint: app wiring, CORS, schema bootstrap, routes."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.errors import APIError, api_error_handler
from app.routers import links


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Idempotent schema bootstrap for dev (checkfirst). In docker-compose the Postgres
    # container also applies db/init.sql on first boot; create_all simply no-ops then.
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="Snipp API", version="1.0.0", lifespan=lifespan)

# FRONTEND_ORIGIN may be a single origin (dev) or a comma-separated list (prod:
# the Vercel production domain plus any preview domains). Split + trim either way.
_allowed_origins = [o.strip() for o in settings.frontend_origin.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(APIError, api_error_handler)


@app.get("/health", tags=["meta"])
async def health() -> dict:
    return {"status": "ok"}


# API + meta routes are registered first; the root catch-all redirect goes LAST so it
# never shadows `/api/*`, `/health`, `/docs`, or `/openapi.json` (matched before it).
app.include_router(links.api)
app.include_router(links.redirect)
