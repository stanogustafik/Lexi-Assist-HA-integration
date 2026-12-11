"""Nastavenia aplikácie. Čítajú sa z premenných prostredia alebo zo súboru .env."""

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("DATA_DIR", BASE_DIR / "data"))


def _load_dotenv(path: Path) -> None:
    """Jednoduché načítanie .env (KEY=VALUE), bez prepisovania už nastavených premenných."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key.strip(), value)


_load_dotenv(BASE_DIR / ".env")

DATA_DIR.mkdir(parents=True, exist_ok=True)
FRAMES_DIR = DATA_DIR / "frames"
FRAMES_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "app.db"

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
ANTHROPIC_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-haiku-5-5")
# Cena v USD za 1 milión tokenov (vstup / výstup) – len na orientačný prehľad nákladov.
PRICE_INPUT_PER_MTOK = float(os.environ.get("PRICE_INPUT_PER_MTOK", "0.10"))
PRICE_OUTPUT_PER_MTOK = float(os.environ.get("PRICE_OUTPUT_PER_MTOK", "0.50"))
# Cookie s príznakom Secure (zapni, keď beží za HTTPS).
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "false").lower() in ("1", "true", "yes")
SESSION_HOURS = int(os.environ.get("SESSION_HOURS", "12"))
# Ak sa obrázok kamery nezmenil dlhšie ako toto, považuje sa za poruchu (minúty).
STALE_AFTER_MIN = int(os.environ.get("STALE_AFTER_MIN", "20"))


def _secret_key() -> str:
    key = os.environ.get("SECRET_KEY")
    if key:
        return key
    path = DATA_DIR / "secret_key"
    if path.exists():
        return path.read_text().strip()
    key = secrets.token_hex(32)
    path.write_text(key)
    path.chmod(0o600)
    return key


SECRET_KEY = _secret_key()


def anthropic_key_configured() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))
