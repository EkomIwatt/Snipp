"""Async SQLAlchemy engine, session factory, declarative Base and the FastAPI db dependency."""
import ssl as ssl_lib
from collections.abc import AsyncIterator
from typing import Any, Dict, Tuple
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import settings


def _normalize_db_url(raw: str) -> Tuple[str, Dict[str, Any]]:
    """Make a hosted-Postgres URL (e.g. Neon) usable by the asyncpg driver.

    Hosted providers hand out libpq-style URLs like
    ``postgresql://user:pass@host/db?sslmode=require&channel_binding=require``.
    Two things break asyncpg: (1) the bare ``postgresql://`` scheme selects the
    sync psycopg dialect, and (2) asyncpg does not accept the ``sslmode`` /
    ``channel_binding`` query args (they're psycopg/libpq concepts) and raises.
    So we force the ``+asyncpg`` driver and translate ``sslmode`` into a real SSL
    context passed via ``connect_args``. Local URLs (no sslmode) pass through
    unchanged, so docker-compose and the SQLite test URL are unaffected.
    """
    url = raw
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]

    connect_args: Dict[str, Any] = {}
    parts = urlsplit(url)
    if parts.query:
        params = dict(parse_qsl(parts.query, keep_blank_values=True))
        sslmode = params.pop("sslmode", None)
        params.pop("channel_binding", None)  # asyncpg rejects this kwarg
        url = urlunsplit(
            (parts.scheme, parts.netloc, parts.path, urlencode(params), parts.fragment)
        )
        if sslmode and sslmode not in ("disable", "allow"):
            connect_args["ssl"] = ssl_lib.create_default_context()

    return url, connect_args


_db_url, _connect_args = _normalize_db_url(settings.database_url)

# The engine is created lazily-connecting: no DB connection is opened until first use,
# so importing the app (e.g. in tests that override the dependency) is side-effect free.
engine = create_async_engine(
    _db_url, future=True, pool_pre_ping=True, connect_args=_connect_args
)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
