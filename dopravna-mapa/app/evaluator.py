"""Vyhodnotenie záberu kamery pomocou Claude (vision + štruktúrovaný JSON výstup)."""

import base64
import json
from datetime import datetime
from zoneinfo import ZoneInfo

import anthropic

from . import config

LEVELS = ["volno", "zvysena", "husta", "kolona", "neznamy"]

SYSTEM_PROMPT = """Si analytik dopravy. Dostaneš jeden aktuálny záber z verejnej dopravnej kamery na Slovensku \
a popis kamery od administrátora (čo kamera sníma a ktorá časť obrazu patrí ktorému smeru).

Tvoja úloha: objektívne vyhodnotiť aktuálnu dopravnú situáciu na zábere.

Stupne hustoty dopravy (pole "overall" aj "level" pri smeroch):
- "volno": plynulá premávka, veľké odstupy medzi vozidlami alebo takmer prázdna cesta
- "zvysena": viac vozidiel, ale premávka plynulá rýchlosťou blízkou povolenej
- "husta": hustá premávka, malé odstupy, pravdepodobne spomalená
- "kolona": kolóna, vozidlá stoja alebo sa posúvajú krokom
- "neznamy": z obrazu sa to nedá spoľahlivo určiť (tma, hmla, zlý uhol, zakrytý objektív)

Pravidlá:
- Smery pomenuj presne tak, ako ich uvádza popis kamery. Ak popis smery neuvádza, použi napr. "ľavá strana obrazu" / "pravá strana obrazu".
- "overall" je celková situácia – riaď sa horším zo smerov.
- "image_usable" je false, ak je obraz čierny, zamrznutý, rozmazaný, zobrazuje chybovú hlášku, testovací obrazec alebo niečo iné ako cestu.
- "incident" je true len pri jasne viditeľnej nehode, odstavenom vozidle v jazdnom pruhu, zásahu záchranárov alebo prekážke na ceste.
- V noci sa riaď svetlami vozidiel; ak si nie si istý, zníž "confidence" alebo použi "neznamy".
- Nevymýšľaj si. Ak niečo nevidíš, napíš to.
- "summary" je jedna krátka veta po slovensky pre bežného vodiča.
"""

LEVEL_SCHEMA = {"type": "string", "enum": LEVELS}

OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "image_usable": {"type": "boolean"},
        "overall": LEVEL_SCHEMA,
        "directions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "level": LEVEL_SCHEMA,
                    "note": {"type": "string"},
                },
                "required": ["name", "level", "note"],
                "additionalProperties": False,
            },
        },
        "incident": {"type": "boolean"},
        "incident_note": {"type": "string"},
        "daylight": {"type": "string", "enum": ["den", "sumrak", "noc"]},
        "weather": {"type": "string", "enum": ["jasno", "oblacno", "dazd", "sneh", "hmla", "neznamy"]},
        "road_surface": {"type": "string", "enum": ["sucha", "mokra", "sneh_lad", "neznamy"]},
        "confidence": {"type": "string", "enum": ["vysoka", "stredna", "nizka"]},
        "summary": {"type": "string"},
    },
    "required": [
        "image_usable", "overall", "directions", "incident", "incident_note",
        "daylight", "weather", "road_surface", "confidence", "summary",
    ],
    "additionalProperties": False,
}


class EvaluationError(Exception):
    def __init__(self, message: str, input_tokens: int = 0, output_tokens: int = 0, cost_usd: float = 0.0):
        super().__init__(message)
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens
        self.cost_usd = cost_usd


_client: anthropic.AsyncAnthropic | None = None


def _get_client() -> anthropic.AsyncAnthropic:
    global _client
    if not config.anthropic_key_configured():
        raise EvaluationError("Chýba ANTHROPIC_API_KEY (doplň ho do súboru .env a reštartuj server)")
    if _client is None:
        _client = anthropic.AsyncAnthropic(timeout=60.0, max_retries=2)
    return _client


def _cost(input_tokens: int, output_tokens: int) -> float:
    return (input_tokens * config.PRICE_INPUT_PER_MTOK + output_tokens * config.PRICE_OUTPUT_PER_MTOK) / 1_000_000


async def evaluate(camera: dict, jpeg: bytes) -> tuple[dict, int, int, float]:
    """Vráti (výsledok, vstupné tokeny, výstupné tokeny, cena v USD)."""
    client = _get_client()
    now = datetime.now(ZoneInfo("Europe/Bratislava")).strftime("%d.%m.%Y %H:%M")
    user_text = (
        f"Kamera: {camera['name']}\n"
        f"Čas záberu (miestny): {now}\n\n"
        f"Popis kamery od administrátora:\n{camera.get('prompt') or '(bez popisu)'}"
    )
    try:
        response = await client.messages.create(
            model=config.ANTHROPIC_MODEL,
            max_tokens=4000,
            system=SYSTEM_PROMPT,
            output_config={
                "effort": "low",
                "format": {"type": "json_schema", "schema": OUTPUT_SCHEMA},
            },
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": base64.standard_b64encode(jpeg).decode("ascii"),
                        },
                    },
                    {"type": "text", "text": user_text},
                ],
            }],
        )
    except anthropic.AuthenticationError:
        raise EvaluationError("Neplatný ANTHROPIC_API_KEY")
    except anthropic.RateLimitError:
        raise EvaluationError("Prekročený limit požiadaviek na Claude API (skús neskôr)")
    except anthropic.APIStatusError as e:
        raise EvaluationError(f"Claude API chyba {e.status_code}: {e.message}")
    except anthropic.APIConnectionError:
        raise EvaluationError("Nepodarilo sa spojiť s Claude API")

    usage = response.usage
    in_tok, out_tok = usage.input_tokens, usage.output_tokens
    cost = _cost(in_tok, out_tok)

    if response.stop_reason == "refusal":
        raise EvaluationError("Model odmietol vyhodnotiť záber", in_tok, out_tok, cost)
    if response.stop_reason == "max_tokens":
        raise EvaluationError("Odpoveď modelu bola useknutá (max_tokens)", in_tok, out_tok, cost)

    text = next((b.text for b in response.content if b.type == "text"), None)
    if not text:
        raise EvaluationError("Model nevrátil žiadny výsledok", in_tok, out_tok, cost)
    try:
        result = json.loads(text)
    except json.JSONDecodeError:
        raise EvaluationError("Model vrátil neplatný JSON", in_tok, out_tok, cost)
    if not result.get("image_usable", True):
        result["overall"] = "neznamy"
    return result, in_tok, out_tok, cost
