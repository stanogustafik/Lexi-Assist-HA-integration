"""Dopravná mapa – server s chránenou administráciou kamier a AI vyhodnocovaním."""

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from pydantic import BaseModel, Field

from . import auth, capture, config, db, scheduler

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("dopravna_mapa")

STATIC = Path(__file__).parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    if not config.ADMIN_PASSWORD:
        log.warning("ADMIN_PASSWORD nie je nastavené – prihlásenie do administrácie nebude fungovať")
    task = asyncio.create_task(scheduler.run_forever())
    yield
    task.cancel()


# docs_url=None: popis API nie je verejne dostupný
app = FastAPI(title="Dopravná mapa", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/admin"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response


# ---------- verejná časť (zatiaľ len zástupná stránka) ----------

@app.get("/", response_class=HTMLResponse)
async def index():
    return HTMLResponse(
        "<!doctype html><meta charset=utf-8><title>Dopravná mapa</title>"
        "<body style='font-family:system-ui;padding:3rem'><h1>Dopravná mapa Slovenska</h1>"
        "<p>Pripravujeme…</p></body>"
    )


@app.get("/robots.txt", response_class=Response)
async def robots():
    return Response("User-agent: *\nDisallow: /admin\n", media_type="text/plain")


# ---------- prihlásenie ----------

class LoginIn(BaseModel):
    password: str


@app.get("/admin", response_class=HTMLResponse)
async def admin_page(request: Request):
    page = "admin.html" if auth.is_logged_in(request) else "login.html"
    return FileResponse(STATIC / page, media_type="text/html")


@app.post("/admin/login")
async def login(body: LoginIn, request: Request):
    if not config.ADMIN_PASSWORD:
        raise HTTPException(503, "Na serveri nie je nastavené ADMIN_PASSWORD")
    client_ip = request.client.host if request.client else "?"
    if not auth.check_password(body.password, client_ip):
        await asyncio.sleep(1)
        raise HTTPException(401, "Nesprávne heslo")
    resp = JSONResponse({"ok": True})
    resp.set_cookie(
        auth.COOKIE_NAME, auth.make_token(), max_age=config.SESSION_HOURS * 3600,
        httponly=True, samesite="strict", secure=config.COOKIE_SECURE, path="/admin",
    )
    return resp


@app.post("/admin/logout")
async def logout():
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(auth.COOKIE_NAME, path="/admin")
    return resp


# ---------- admin API (všetko len pre prihláseného) ----------

admin = Depends(auth.require_admin)


class CameraIn(BaseModel):
    name: str | None = Field(None, max_length=200)
    lat: float | None = None
    lon: float | None = None
    source_type: str | None = Field(None, pattern="^(image|stream)$")
    stream_url: str | None = Field(None, max_length=2000)
    page_url: str | None = Field(None, max_length=2000)
    prompt: str | None = Field(None, max_length=8000)
    enabled: bool | None = None
    interval_sec: int | None = Field(None, ge=60, le=3600)
    sort: int | None = None


class SettingsIn(BaseModel):
    auto_enabled: bool


def _camera_view(cam: dict) -> dict:
    latest = db.latest_evaluation(cam["id"])
    cam = dict(cam)
    cam["enabled"] = bool(cam["enabled"])
    cam["status"] = scheduler.camera_status(cam, latest)
    cam["latest"] = latest
    cam["has_frame"] = capture.frame_path(cam["id"]).exists()
    return cam


@app.get("/admin/api/state", dependencies=[admin])
async def state():
    return {
        "auto_enabled": scheduler.auto_enabled(),
        "model": config.ANTHROPIC_MODEL,
        "api_key_configured": config.anthropic_key_configured(),
        "ffmpeg": bool(capture.FFMPEG),
        "costs": db.cost_summary(),
        "cameras": [_camera_view(c) for c in db.list_cameras()],
    }


@app.post("/admin/api/settings", dependencies=[admin])
async def update_settings(body: SettingsIn):
    db.set_setting("auto_enabled", "1" if body.auto_enabled else "0")
    return {"ok": True}


@app.post("/admin/api/cameras", dependencies=[admin])
async def create_camera(body: CameraIn):
    data = body.model_dump(exclude_none=True)
    if "enabled" in data:
        data["enabled"] = int(data["enabled"])
    data.setdefault("sort", len(db.list_cameras()))
    return {"id": db.create_camera(data)}


@app.put("/admin/api/cameras/{camera_id}", dependencies=[admin])
async def update_camera(camera_id: int, body: CameraIn):
    if not db.get_camera(camera_id):
        raise HTTPException(404, "Kamera neexistuje")
    data = body.model_dump(exclude_none=True)
    if "enabled" in data:
        data["enabled"] = int(data["enabled"])
    db.update_camera(camera_id, data)
    if "stream_url" in data or "source_type" in data:
        # nový zdroj → zabudni starý stav, aby sa nehlásila falošná porucha
        db.update_camera_state(camera_id, last_hash=None, last_change_at=None, last_fetch_error=None)
    return {"ok": True}


@app.delete("/admin/api/cameras/{camera_id}", dependencies=[admin])
async def delete_camera(camera_id: int):
    db.delete_camera(camera_id)
    capture.frame_path(camera_id).unlink(missing_ok=True)
    return {"ok": True}


@app.post("/admin/api/cameras/{camera_id}/snapshot", dependencies=[admin])
async def test_snapshot(camera_id: int):
    """Stiahne záber bez volania AI – na otestovanie adresy."""
    cam = db.get_camera(camera_id)
    if not cam:
        raise HTTPException(404, "Kamera neexistuje")
    try:
        jpeg, _, _ = await scheduler.fetch_frame(cam)
    except capture.CaptureError as e:
        return {"ok": False, "message": f"Záber zlyhal: {e}"}
    return {"ok": True, "message": f"Záber stiahnutý ({len(jpeg) // 1024} kB)"}


@app.post("/admin/api/cameras/{camera_id}/evaluate", dependencies=[admin])
async def evaluate_now(camera_id: int):
    return await scheduler.process_camera(camera_id, force=True)


@app.get("/admin/api/cameras/{camera_id}/frame", dependencies=[admin])
async def last_frame(camera_id: int):
    path = capture.frame_path(camera_id)
    if not path.exists():
        raise HTTPException(404, "Zatiaľ žiadny záber")
    return FileResponse(path, media_type="image/jpeg")


@app.get("/admin/api/cameras/{camera_id}/history", dependencies=[admin])
async def history(camera_id: int, limit: int = 20):
    return db.list_evaluations(camera_id, min(max(limit, 1), 100))
