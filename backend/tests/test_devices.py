"""Coarse device-type detection."""
import pytest

from app.devices import detect_device_type

CASES = [
    (None, "unknown"),
    ("", "unknown"),
    ("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "desktop"),
    ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "desktop"),
    ("Mozilla/5.0 (X11; Linux x86_64)", "desktop"),
    ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile", "mobile"),
    ("Mozilla/5.0 (Linux; Android 13; Pixel 7) Mobile Safari", "mobile"),
    ("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", "tablet"),
    ("Mozilla/5.0 (Linux; Android 13; SM-T970) Safari", "tablet"),  # android, no 'mobile'
    ("SomeRandomCrawler/1.0", "unknown"),
]


@pytest.mark.parametrize("ua,expected", CASES)
def test_detect_device_type(ua, expected):
    assert detect_device_type(ua) == expected
