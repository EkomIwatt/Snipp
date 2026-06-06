"""Coarse device-type classification from a User-Agent string.

Returns one of the Contract values: desktop | mobile | tablet | unknown.
Deliberately simple substring heuristics — good enough for an analytics breakdown,
with `unknown` as the honest fallback.
"""
from typing import Optional


def detect_device_type(user_agent: Optional[str]) -> str:
    if not user_agent:
        return "unknown"
    ua = user_agent.lower()

    # Tablets first — many tablet UAs also contain "android"/"mobile" tokens.
    if "ipad" in ua or "tablet" in ua or "kindle" in ua or "playbook" in ua:
        return "tablet"
    if "android" in ua and "mobile" not in ua:
        return "tablet"

    if any(tok in ua for tok in ("iphone", "ipod", "android", "mobile", "phone", "blackberry", "iemobile", "opera mini")):
        return "mobile"

    if any(tok in ua for tok in ("windows", "macintosh", "mac os", "x11", "linux", "cros")):
        return "desktop"

    return "unknown"
