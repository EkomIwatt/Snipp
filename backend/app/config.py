"""Application configuration, loaded from environment with sane local defaults."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Public base used to build every `short_url` (host + code). The frontend never
    # constructs short URLs — it displays whatever the API returns (see Contract conventions).
    base_url: str = "http://localhost:8000"

    # Async SQLAlchemy URL. Defaults to the docker-compose Postgres service.
    database_url: str = "postgresql+asyncpg://snipp:snipp@localhost:5432/snipp"

    # CORS: the frontend dev origin allowed to call the API (Contract 5).
    frontend_origin: str = "http://localhost:5173"

    # Offset added to the internal numeric id before Base62 encoding so short codes
    # are a pleasant length (~5 chars) and low sequential ids are not exposed verbatim.
    # Bijective, so uniqueness of ids is preserved in the codes.
    short_code_id_offset: int = 14_776_336  # 62**4 -> first code is 5 chars


settings = Settings()
