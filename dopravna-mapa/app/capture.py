"""Získanie aktuálneho záberu z kamery.

Podporované zdroje:
- image:  priama adresa obrázka (napr. .../snapshot.jpg), stiahne sa cez HTTP,
- stream: video stream (HLS .m3u8, MJPEG, RTSP…), jeden snímok vytiahne ffmpeg.

Záber sa zmenší (max. šírka 1024 px), aby AI vyhodnotenie stálo menej tokenov.
"""

import asyncio
import hashlib
import shutil

import httpx2 as httpx

from .config import FRAMES_DIR

USER_AGENT = "DopravnaMapa/0.1 (traffic status monitor; one request per few minutes)"
MAX_WIDTH = 1024
FFMPEG = shutil.which("ffmpeg")


class CaptureError(Exception):
    pass


def frame_path(camera_id: int):
    return FRAMES_DIR / f"{camera_id}.jpg"


async def _run_ffmpeg(args: list[str], stdin: bytes | None = None, timeout: float = 30) -> bytes:
    if not FFMPEG:
        raise CaptureError("ffmpeg nie je nainštalovaný")
    proc = await asyncio.create_subprocess_exec(
        FFMPEG, "-hide_banner", "-loglevel", "error", *args,
        stdin=asyncio.subprocess.PIPE if stdin is not None else asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    try:
        out, err = await asyncio.wait_for(proc.communicate(stdin), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        raise CaptureError("ffmpeg: vypršal časový limit")
    if proc.returncode != 0 or not out:
        raise CaptureError("ffmpeg: " + (err.decode(errors="replace").strip()[:300] or "žiadny výstup"))
    return out


_SCALE = f"scale='min({MAX_WIDTH},iw)':-2"


async def _normalize(image: bytes) -> bytes:
    """Prevedie obrázok na JPEG s max. šírkou MAX_WIDTH. Bez ffmpeg vráti pôvodné dáta."""
    if not FFMPEG:
        return image
    return await _run_ffmpeg(
        ["-i", "pipe:0", "-frames:v", "1", "-vf", _SCALE, "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "pipe:1"],
        stdin=image,
    )


async def _fetch_image(url: str) -> bytes:
    async with httpx.AsyncClient(timeout=20, follow_redirects=True,
                                 headers={"User-Agent": USER_AGENT}) as client:
        resp = await client.get(url)
    if resp.status_code != 200:
        raise CaptureError(f"HTTP {resp.status_code}")
    data = resp.content
    ctype = resp.headers.get("content-type", "")
    is_image = ctype.startswith("image/") or data[:3] == b"\xff\xd8\xff" or data[:8] == b"\x89PNG\r\n\x1a\n"
    if not is_image:
        raise CaptureError(f"adresa nevracia obrázok (content-type: {ctype or 'neznámy'})")
    return data


async def _grab_stream_frame(url: str) -> bytes:
    return await _run_ffmpeg(
        ["-user_agent", USER_AGENT, "-rw_timeout", "15000000", "-i", url,
         "-frames:v", "1", "-vf", _SCALE, "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "pipe:1"],
        timeout=45,
    )


async def capture(camera: dict) -> tuple[bytes, str]:
    """Vráti (jpeg_bytes, hash). Záber uloží aj na disk pre náhľad v administrácii."""
    url = (camera.get("stream_url") or "").strip()
    if not url:
        raise CaptureError("chýba adresa obrázka/streamu")
    if camera.get("source_type") == "stream":
        raw = await _grab_stream_frame(url)
    else:
        raw = await _fetch_image(url)
    digest = hashlib.sha256(raw).hexdigest()
    jpeg = await _normalize(raw) if camera.get("source_type") != "stream" else raw
    frame_path(camera["id"]).write_bytes(jpeg)
    return jpeg, digest
