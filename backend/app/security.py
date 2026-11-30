"""Hasła (scrypt z biblioteki standardowej) i tokeny sesji."""

import base64
import hashlib
import hmac
import secrets

# Parametry scrypt: ok. 16 MB pamięci i kilkadziesiąt ms na hash — dość, by utrudnić łamanie.
SCRYPT_N, SCRYPT_R, SCRYPT_P, KEY_LEN = 2**14, 8, 1, 32


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    key = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=KEY_LEN)
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${_b64(salt)}${_b64(key)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt_b64, key_b64 = stored.split("$")
        if algo != "scrypt":
            return False
        salt, expected = base64.b64decode(salt_b64), base64.b64decode(key_b64)
        key = hashlib.scrypt(
            password.encode("utf-8"), salt=salt, n=int(n), r=int(r), p=int(p), dklen=len(expected)
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(key, expected)


# Stały hash do porównania, gdy konto nie istnieje — odpowiedź trwa tyle samo,
# więc po czasie nie da się zgadnąć, które adresy e-mail są zarejestrowane.
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    """W bazie trzymamy tylko skrót tokenu — wyciek bazy nie daje dostępu do sesji."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
