"""Base62 encoding of the internal numeric id into a collision-free short code.

Encoding is bijective over non-negative integers, so distinct ids always map to
distinct codes — uniqueness comes for free from the primary-key id.
"""

ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
BASE = len(ALPHABET)  # 62


def encode(n: int) -> str:
    if n < 0:
        raise ValueError("Base62 encode expects a non-negative integer")
    if n == 0:
        return ALPHABET[0]
    out: list[str] = []
    while n > 0:
        n, rem = divmod(n, BASE)
        out.append(ALPHABET[rem])
    return "".join(reversed(out))


def decode(code: str) -> int:
    n = 0
    for ch in code:
        n = n * BASE + ALPHABET.index(ch)
    return n
