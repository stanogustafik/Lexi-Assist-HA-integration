"""SQLite úložisko: kamery, ich stav, výsledky vyhodnotení a nastavenia."""

import json
import sqlite3
import time
from contextlib import contextmanager

from .config import DB_PATH

SCHEMA = """
CREATE TABLE IF NOT EXISTS cameras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    lat REAL,
    lon REAL,
    source_type TEXT NOT NULL DEFAULT 'image',   -- image | stream
    stream_url TEXT NOT NULL DEFAULT '',          -- priama adresa obrázka (.jpg) alebo streamu (.m3u8)
    page_url TEXT NOT NULL DEFAULT '',            -- odkaz na pôvodnú stránku kamery (pre verejnosť)
    prompt TEXT NOT NULL DEFAULT '',              -- popis kamery a smerov pre AI
    enabled INTEGER NOT NULL DEFAULT 1,
    interval_sec INTEGER NOT NULL DEFAULT 180,
    sort INTEGER NOT NULL DEFAULT 0,
    last_hash TEXT,
    last_change_at REAL,
    last_fetch_at REAL,
    last_fetch_error TEXT,
    last_eval_at REAL
);
CREATE TABLE IF NOT EXISTS evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id INTEGER NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
    created_at REAL NOT NULL,
    image_hash TEXT,
    level TEXT,
    result_json TEXT,
    error TEXT,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    cost_usd REAL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_eval_cam_time ON evaluations(camera_id, created_at DESC);
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""

# Štartovacie kamery. Priamu adresu obrázka/streamu treba doplniť v administrácii –
# nájdeš ju na pôvodnej stránke kamery (F12 → Network → .jpg alebo .m3u8).
SEED_CAMERAS = [
    {
        "name": "Prístavný most (D1)",
        "lat": 48.1384, "lon": 17.1318,
        "page_url": "https://www.windy.com/webcams/1485365750",
        "prompt": (
            "Kamera sníma diaľnicu D1 na Prístavnom moste, pohľad smerom k Mostu Apollo.\n"
            "Smery (doplň podľa obrazu):\n"
            "- Ľavá polovica obrazu: smer ... \n"
            "- Pravá polovica obrazu: smer ...\n"
        ),
    },
    {
        "name": "Most Lafranconi (D2)",
        "lat": 48.1417, "lon": 17.0756,
        "page_url": "https://www.windy.com/webcams/1485367641",
        "prompt": (
            "Kamera sníma diaľnicu D2 na Moste Lafranconi, pohľad smerom na Petržalku.\n"
            "Smery (doplň podľa obrazu):\n"
            "- Pruhy vľavo: smer ...\n"
            "- Pruhy vpravo: smer ...\n"
        ),
    },
    {
        "name": "D2 Lamač – smer tunel Sitina",
        "lat": 48.1890, "lon": 17.0560,
        "page_url": "https://www.windy.com/webcams/1485519932",
        "prompt": (
            "Kamera sníma diaľnicu D2 pri Lamači, pohľad smerom k tunelu Sitina.\n"
            "Smery (doplň podľa obrazu):\n"
            "- Pruhy vľavo: smer ...\n"
            "- Pruhy vpravo: smer ...\n"
        ),
    },
    {
        "name": "Kamera 4 (doplň)",
        "lat": 48.1486, "lon": 17.1077,
        "page_url": "",
        "prompt": "Popíš, čo kamera sníma a ktoré časti obrazu zodpovedajú ktorému smeru.\n",
    },
]


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with db() as conn:
        conn.executescript(SCHEMA)
        count = conn.execute("SELECT COUNT(*) FROM cameras").fetchone()[0]
        if count == 0:
            for i, cam in enumerate(SEED_CAMERAS):
                conn.execute(
                    "INSERT INTO cameras (name, lat, lon, page_url, prompt, sort, enabled) "
                    "VALUES (?, ?, ?, ?, ?, ?, 0)",
                    (cam["name"], cam["lat"], cam["lon"], cam["page_url"], cam["prompt"], i),
                )


# --- nastavenia ---

def get_setting(key: str, default: str = "") -> str:
    with db() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        return row["value"] if row else default


def set_setting(key: str, value: str) -> None:
    with db() as conn:
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )


# --- kamery ---

CAMERA_EDITABLE = (
    "name", "lat", "lon", "source_type", "stream_url", "page_url",
    "prompt", "enabled", "interval_sec", "sort",
)


def list_cameras() -> list[dict]:
    with db() as conn:
        rows = conn.execute("SELECT * FROM cameras ORDER BY sort, id").fetchall()
        return [dict(r) for r in rows]


def get_camera(camera_id: int) -> dict | None:
    with db() as conn:
        row = conn.execute("SELECT * FROM cameras WHERE id = ?", (camera_id,)).fetchone()
        return dict(row) if row else None


def create_camera(data: dict) -> int:
    fields = {k: data[k] for k in CAMERA_EDITABLE if k in data}
    fields.setdefault("name", "Nová kamera")
    cols = ", ".join(fields)
    marks = ", ".join("?" for _ in fields)
    with db() as conn:
        cur = conn.execute(f"INSERT INTO cameras ({cols}) VALUES ({marks})", tuple(fields.values()))
        return cur.lastrowid


def update_camera(camera_id: int, data: dict) -> None:
    fields = {k: data[k] for k in CAMERA_EDITABLE if k in data}
    if not fields:
        return
    sets = ", ".join(f"{k} = ?" for k in fields)
    with db() as conn:
        conn.execute(f"UPDATE cameras SET {sets} WHERE id = ?", (*fields.values(), camera_id))


def delete_camera(camera_id: int) -> None:
    with db() as conn:
        conn.execute("DELETE FROM cameras WHERE id = ?", (camera_id,))


def update_camera_state(camera_id: int, **state) -> None:
    allowed = {"last_hash", "last_change_at", "last_fetch_at", "last_fetch_error", "last_eval_at"}
    fields = {k: v for k, v in state.items() if k in allowed}
    if not fields:
        return
    sets = ", ".join(f"{k} = ?" for k in fields)
    with db() as conn:
        conn.execute(f"UPDATE cameras SET {sets} WHERE id = ?", (*fields.values(), camera_id))


# --- vyhodnotenia ---

def add_evaluation(camera_id: int, image_hash: str | None, result: dict | None, error: str | None,
                   input_tokens: int = 0, output_tokens: int = 0, cost_usd: float = 0.0) -> int:
    level = (result or {}).get("overall") if result else None
    with db() as conn:
        cur = conn.execute(
            "INSERT INTO evaluations (camera_id, created_at, image_hash, level, result_json, error, "
            "input_tokens, output_tokens, cost_usd) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (camera_id, time.time(), image_hash, level,
             json.dumps(result, ensure_ascii=False) if result else None, error,
             input_tokens, output_tokens, cost_usd),
        )
        return cur.lastrowid


def _eval_row(row: sqlite3.Row) -> dict:
    d = dict(row)
    raw = d.pop("result_json", None)
    d["result"] = json.loads(raw) if raw else None
    return d


def latest_evaluation(camera_id: int) -> dict | None:
    with db() as conn:
        row = conn.execute(
            "SELECT * FROM evaluations WHERE camera_id = ? ORDER BY created_at DESC LIMIT 1",
            (camera_id,),
        ).fetchone()
        return _eval_row(row) if row else None


def list_evaluations(camera_id: int, limit: int = 20) -> list[dict]:
    with db() as conn:
        rows = conn.execute(
            "SELECT * FROM evaluations WHERE camera_id = ? ORDER BY created_at DESC LIMIT ?",
            (camera_id, limit),
        ).fetchall()
        return [_eval_row(r) for r in rows]


def cost_summary() -> dict:
    now = time.time()
    with db() as conn:
        def agg(since: float) -> dict:
            r = conn.execute(
                "SELECT COUNT(*) AS n, COALESCE(SUM(cost_usd), 0) AS cost, "
                "COALESCE(SUM(input_tokens), 0) AS inp, COALESCE(SUM(output_tokens), 0) AS outp "
                "FROM evaluations WHERE created_at >= ? AND input_tokens > 0",
                (since,),
            ).fetchone()
            return {"count": r["n"], "cost_usd": r["cost"],
                    "input_tokens": r["inp"], "output_tokens": r["outp"]}
        return {"last_24h": agg(now - 86400), "last_30d": agg(now - 30 * 86400)}


def prune_evaluations(keep_days: int = 30) -> None:
    with db() as conn:
        conn.execute("DELETE FROM evaluations WHERE created_at < ?", (time.time() - keep_days * 86400,))
