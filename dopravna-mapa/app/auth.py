"""Prihlásenie do administrácie: jedno heslo (ADMIN_PASSWORD) a podpísaná session cookie."""

import hashlib
import hmac
import time

from fastapi import HTTPException, Request

from . import config

COOKIE_NAME = "dm_admin"
_failures: dict[str, list[float]] = {}
MAX_FAILURES = 5
LOCKOUT_SEC = 15 * 60


def _sign(payload: str) -> str:
    return hmac.new(config.SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()


def make_token() -> str:
    expires = int(time.time() + config.SESSION_HOURS * 3600)
    payload = f"admin.{expires}"
    return f"{payload}.{_sign(payload)}"


def valid_token(token: str | None) -> bool:
    if not token:
        return False
    try:
        user, expires, sig = token.split(".")
    except ValueError:
        return False
    payload = f"{user}.{expires}"
    if not hmac.compare_digest(sig, _sign(payload)):
        return False
    return int(expires) > time.time()


def check_password(password: str, client_ip: str) -> bool:
    now = time.time()
    recent = [t for t in _failures.get(client_ip, []) if now - t < LOCKOUT_SEC]
    _failures[client_ip] = recent
    if len(recent) >= MAX_FAILURES:
        raise HTTPException(429, "Príliš veľa neúspešných pokusov. Skús to o 15 minút.")
    if config.ADMIN_PASSWORD and hmac.compare_digest(password.encode(), config.ADMIN_PASSWORD.encode()):
        _failures.pop(client_ip, None)
        return True
    recent.append(now)
    return False


def is_logged_in(request: Request) -> bool:
    return valid_token(request.cookies.get(COOKIE_NAME))


def require_admin(request: Request) -> None:
    """FastAPI závislosť – pustí ďalej len prihláseného admina."""
    if not is_logged_in(request):
        raise HTTPException(401, "Neprihlásený")
