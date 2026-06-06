"""Base62 code generation + uniqueness."""
from app.base62 import decode, encode


def test_encode_zero_and_roundtrip():
    assert encode(0) == "0"
    for n in (1, 61, 62, 63, 12345, 14_776_336, 99_999_999):
        assert decode(encode(n)) == n


def test_codes_are_unique_for_distinct_ids():
    codes = {encode(i + 14_776_336) for i in range(1, 5001)}
    assert len(codes) == 5000  # bijective: no collisions


def test_offset_gives_five_char_codes():
    # 62**4 is the smallest 5-char value; the configured offset starts codes there.
    assert len(encode(14_776_336)) == 5


def test_alphabet_only():
    valid = set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")
    assert set(encode(987654321)).issubset(valid)
