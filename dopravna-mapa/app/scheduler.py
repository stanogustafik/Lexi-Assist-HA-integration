"""Plánovač: periodicky stiahne zábery kamier a nechá ich vyhodnotiť AI.

Šetrenie nákladov: ak sa obrázok od posledného vyhodnotenia nezmenil (rovnaký hash),
AI sa nevolá. Ak sa nezmení dlhšie ako STALE_AFTER_MIN, kamera sa považuje za poruchu.
"""

import asyncio
import logging
import time

from . import capture, config, db, evaluator

log = logging.getLogger("dopravna_mapa.scheduler")

TICK_SEC = 15
_locks: dict[int, asyncio.Lock] = {}
_last_attempt: dict[int, float] = {}
_tasks: set[asyncio.Task] = set()


def auto_enabled() -> bool:
    return db.get_setting("auto_enabled", "0") == "1"


def camera_status(camera: dict, latest: dict | None) -> str:
    """Stav pre mapu: volno | zvysena | husta | kolona | neznamy | porucha | nenastavena."""
    if not camera.get("stream_url"):
        return "nenastavena"
    if camera.get("last_fetch_error"):
        return "porucha"
    last_change = camera.get("last_change_at")
    if last_change and time.time() - last_change > config.STALE_AFTER_MIN * 60:
        return "porucha"
    if not latest or latest.get("error") or not latest.get("level"):
        return "neznamy"
    return latest["level"]


async def fetch_frame(camera: dict) -> tuple[bytes, str, bool]:
    """Stiahne záber a aktualizuje stav kamery. Vráti (jpeg, hash, zmenil_sa)."""
    now = time.time()
    try:
        jpeg, digest = await capture.capture(camera)
    except capture.CaptureError as e:
        db.update_camera_state(camera["id"], last_fetch_at=now, last_fetch_error=str(e))
        raise
    changed = digest != camera.get("last_hash")
    state = {"last_fetch_at": now, "last_fetch_error": None, "last_hash": digest}
    if changed or not camera.get("last_change_at"):
        state["last_change_at"] = now
    db.update_camera_state(camera["id"], **state)
    return jpeg, digest, changed


async def process_camera(camera_id: int, force: bool = False) -> dict:
    """Stiahne záber a (ak sa zmenil alebo force=True) ho vyhodnotí. Vráti stručný výsledok."""
    lock = _locks.setdefault(camera_id, asyncio.Lock())
    async with lock:
        _last_attempt[camera_id] = time.time()
        camera = db.get_camera(camera_id)
        if not camera:
            return {"ok": False, "message": "Kamera neexistuje"}

        now = time.time()
        try:
            jpeg, digest, _ = await fetch_frame(camera)
        except capture.CaptureError as e:
            log.warning("Kamera %s: záber zlyhal: %s", camera["name"], e)
            return {"ok": False, "message": f"Záber zlyhal: {e}"}

        # AI voláme len pre obrázok, ktorý ešte nebol úspešne vyhodnotený
        last = db.latest_evaluation(camera_id)
        already_done = last and not last.get("error") and last.get("image_hash") == digest
        if already_done and not force:
            return {"ok": True, "message": "Obrázok sa nezmenil – AI sa nevolala", "skipped": True}

        try:
            result, in_tok, out_tok, cost = await evaluator.evaluate(camera, jpeg)
        except evaluator.EvaluationError as e:
            db.add_evaluation(camera_id, digest, None, str(e), e.input_tokens, e.output_tokens, e.cost_usd)
            db.update_camera_state(camera_id, last_eval_at=now)
            log.warning("Kamera %s: vyhodnotenie zlyhalo: %s", camera["name"], e)
            return {"ok": False, "message": f"Vyhodnotenie zlyhalo: {e}"}

        db.add_evaluation(camera_id, digest, result, None, in_tok, out_tok, cost)
        db.update_camera_state(camera_id, last_eval_at=now)
        return {"ok": True, "message": "Vyhodnotené", "result": result, "cost_usd": cost}


async def run_forever() -> None:
    log.info("Plánovač spustený")
    last_prune = 0.0
    while True:
        try:
            if auto_enabled():
                now = time.time()
                for cam in db.list_cameras():
                    if not cam["enabled"] or not cam["stream_url"]:
                        continue
                    interval = max(60, int(cam["interval_sec"] or 180))
                    if now - _last_attempt.get(cam["id"], 0) >= interval:
                        lock = _locks.get(cam["id"])
                        if lock and lock.locked():
                            continue
                        task = asyncio.create_task(process_camera(cam["id"]))
                        _tasks.add(task)
                        task.add_done_callback(_tasks.discard)
            if time.time() - last_prune > 86400:
                db.prune_evaluations()
                last_prune = time.time()
        except Exception:  # plánovač nesmie spadnúť
            log.exception("Chyba v plánovači")
        await asyncio.sleep(TICK_SEC)
