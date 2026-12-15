"""Multi-language starter packs & automatic Home Assistant Assist language detection."""

from __future__ import annotations

import copy
import inspect
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant

_PRESETS_CACHE: list[dict[str, Any]] | None = None


def load_language_presets() -> list[dict[str, Any]]:
    """Load bundled language starter packs from language_presets.json."""
    global _PRESETS_CACHE
    if _PRESETS_CACHE is None:
        presets_path = Path(__file__).parent / "language_presets.json"
        if presets_path.exists():
            _PRESETS_CACHE = json.loads(presets_path.read_text(encoding="utf-8"))
        else:
            _PRESETS_CACHE = [
                {
                    "code": "custom",
                    "label": "Custom / Any Other Language (Empty Starter)",
                    "languageName": "Custom Language",
                    "foldDiacritics": True,
                    "fillerWords": [],
                    "wordOrders": [
                        "{action} {entity}",
                        "{entity} {action}",
                        "{action} {entity} {area}",
                        "{action} {area} {entity}",
                        "{area} {action} {entity}",
                    ],
                    "unknownResponse": "Sorry, this command is not in my lexicon.",
                    "unavailableResponse": "{spoken_label} is unavailable.",
                    "errorResponse": "Could not run command for {spoken_label}.",
                    "actions": [],
                }
            ]
        # Alphabetical by label, the empty "custom" starter always last.
        _PRESETS_CACHE.sort(
            key=lambda p: (p.get("code") == "custom", str(p.get("label", "")).casefold())
        )
    return copy.deepcopy(_PRESETS_CACHE)


def get_language_pack(code: str) -> dict[str, Any]:
    """Return a language starter pack by ISO-2 code, falling back to 'custom'."""
    presets = load_language_presets()
    normalized = (code or "").replace("_", "-").split("-", 1)[0].lower().strip()
    for pack in presets:
        if pack.get("code") == normalized:
            return pack
    for pack in presets:
        if pack.get("code") == "custom":
            return pack
    return presets[0]


async def async_detect_assistant_language(hass: HomeAssistant) -> dict[str, str]:
    """Detect the language configured in Home Assistant's preferred Assist Pipeline (STT/TTS), falling back to HA system language."""
    detected_raw = ""
    source = "Home Assistant system language"

    try:
        from homeassistant.components.assist_pipeline import async_get_pipeline

        maybe_pipeline = async_get_pipeline(hass)
        pipeline = (
            await maybe_pipeline
            if inspect.isawaitable(maybe_pipeline)
            else maybe_pipeline
        )
        if pipeline is not None:
            cand = (
                getattr(pipeline, "stt_language", None)
                or getattr(pipeline, "language", None)
                or getattr(pipeline, "tts_language", None)
            )
            if cand:
                detected_raw = str(cand)
                pipeline_name = getattr(pipeline, "name", None) or "Preferred"
                source = f"Assist Pipeline ({pipeline_name})"
    except Exception:  # noqa: BLE001
        pass

    if not detected_raw:
        detected_raw = str(getattr(hass.config, "language", "") or "en")

    base_code = detected_raw.replace("_", "-").split("-", 1)[0].lower().strip()
    available_codes = {p.get("code") for p in load_language_presets()}
    preset_code = base_code if base_code in available_codes else "custom"

    return {
        "preset_code": preset_code,
        "raw_code": detected_raw,
        "base_code": base_code or "en",
        "source": source,
    }


def build_initial_workspace(
    selected_code: str,
    detected_raw_code: str,
    sidebar_title: str,
    fallback_agent_id: str,
    seed_workspace: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build the initial workspace for the user's chosen language pack."""
    seed = copy.deepcopy(seed_workspace) if isinstance(seed_workspace, dict) else None
    if seed and seed.get("entities"):
        seed_lang = (seed.get("settings", {}).get("languageCode") or "").lower().strip()
        if seed_lang == (selected_code or "").lower().strip():
            seed.setdefault("settings", {})
            seed["settings"]["sidebarTitle"] = sidebar_title or seed["settings"].get(
                "sidebarTitle", "LexiAssist"
            )
            if fallback_agent_id:
                seed["settings"]["fallbackAgentId"] = fallback_agent_id
            return seed

    pack = get_language_pack(selected_code)
    effective_code = (
        (detected_raw_code or "custom").replace("_", "-").split("-", 1)[0].lower()
        if selected_code == "custom"
        else pack["code"]
    )
    effective_name = (
        f"Custom ({detected_raw_code})"
        if selected_code == "custom" and detected_raw_code
        else pack["languageName"]
    )

    return {
        "settings": {
            "languageCode": effective_code,
            "languageName": effective_name,
            "sidebarTitle": sidebar_title or "LexiAssist",
            "sidebarIcon": "mdi:microphone-message",
            "foldDiacritics": bool(pack.get("foldDiacritics", True)),
            "enableFuzzyFallback": True,
            "fuzzyThreshold": 0.85,
            "fallbackAgentId": fallback_agent_id or "",
            "fillerWords": list(pack.get("fillerWords", [])),
            "wordOrders": list(pack.get("wordOrders", [])),
            "unknownResponse": pack.get(
                "unknownResponse", "Sorry, this command is not in my lexicon."
            ),
            "unavailableResponse": pack.get(
                "unavailableResponse", "{spoken_label} is unavailable."
            ),
            "errorResponse": pack.get(
                "errorResponse", "Could not run command for {spoken_label}."
            ),
        },
        "areas": [],
        "entities": [],
        "actions": copy.deepcopy(pack.get("actions", [])),
        "groupCommands": [],
        "attributeCommands": [],
        "blockedPhrases": [],
    }


def apply_language_pack_to_workspace(
    workspace: dict[str, Any], language_code: str, replace_actions: bool = True
) -> dict[str, Any]:
    """Switch or apply a starter language pack while keeping all configured HA entities intact."""
    updated = copy.deepcopy(workspace)
    pack = get_language_pack(language_code)
    settings = updated.setdefault("settings", {})
    settings["languageCode"] = pack["code"]
    settings["languageName"] = pack["languageName"]
    settings["foldDiacritics"] = bool(pack.get("foldDiacritics", True))
    settings["fillerWords"] = list(pack.get("fillerWords", []))
    settings["wordOrders"] = list(pack.get("wordOrders", settings.get("wordOrders", [])))
    settings["unknownResponse"] = pack.get(
        "unknownResponse", "Sorry, this command is not in my lexicon."
    )
    settings["unavailableResponse"] = pack.get(
        "unavailableResponse", "{spoken_label} is unavailable."
    )
    settings["errorResponse"] = pack.get(
        "errorResponse", "Could not run command for {spoken_label}."
    )
    if replace_actions:
        updated["actions"] = copy.deepcopy(pack.get("actions", []))
    return updated
