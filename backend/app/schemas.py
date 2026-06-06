"""Pydantic V2 request models. Responses are built as plain dicts in the routers so the
exact contract JSON (field order, `Z`-suffixed timestamps, verbatim URLs) is guaranteed.
"""
from pydantic import BaseModel


class LinkCreate(BaseModel):
    long_url: str
