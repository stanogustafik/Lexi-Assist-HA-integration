"""LexiAssist Voice Lexicon custom integration for Home Assistant."""

from __future__ import annotations

import json
import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

try:
    from homeassistant.components.http import StaticPathConfig
except ImportError:  # Home Assistant < 2024.7
    StaticPathConfig = None  # type: ignore[assignment]

from .const import (
    CONF_DETECTED_LANGUAGE,
    CONF_FALLBACK_AGENT,
    CONF_LANGUAGE,
    CONF_SIDEBAR_TITLE,
    DEFAULT_LANGUAGE,
    DEFAULT_SIDEBAR_ICON,
    DEFAULT_SIDEBAR_TITLE,
    DOMAIN,
    INTEGRATION_VERSION,
    PANEL_URL_PATH,
    STATIC_URL_PATH,
)
from .language_presets import async_detect_assistant_language, build_initial_workspace
from .lexicon_engine import migrate_workspace
from .entity_watch import async_setup_entity_watch
from .storage import async_load_library, async_load_learnbook, async_persist
from .websocket_api import async_register_websocket_commands

_LOGGER = logging.getLogger(__name__)
PLATFORMS: list[Platform] = [Platform.CONVERSATION]


def _load_seed_workspace() -> dict | None:
    """Load the bundled lexicon_seed.json on first installation."""
    seed_path = Path(__file__).parent / "lexicon_seed.json"
    if seed_path.exists():
        return json.loads(seed_path.read_text(encoding="utf-8"))
    return None


def _ensure_workspace_defaults(workspace: dict) -> dict:
    """Safely ensure top-level keys exist on upgrade without ever modifying user entities or commands."""
    workspace.setdefault("settings", {})
    workspace.setdefault("areas", [])
    workspace.setdefault("entities", [])
    workspace.setdefault("actions", [])
    workspace.setdefault("groupCommands", [])
    workspace.setdefault("attributeCommands", [])
    workspace.setdefault("blockedPhrases", [])
    return workspace


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up LexiAssist from a config entry while preserving all user-configured commands and entities."""
    detected_language = await async_detect_assistant_language(hass)
    hass.data[DOMAIN] = {"entry": entry, "detected_language": detected_language}

    async def _first_workspace() -> dict:
        seed_ws = await hass.async_add_executor_job(_load_seed_workspace)
        selected_lang = entry.data.get(
            CONF_LANGUAGE, detected_language.get("preset_code", DEFAULT_LANGUAGE)
        )
        detected_raw = entry.data.get(
            CONF_DETECTED_LANGUAGE, detected_language.get("raw_code", selected_lang)
        )
        return build_initial_workspace(
            selected_code=selected_lang,
            detected_raw_code=detected_raw,
            sidebar_title=entry.data.get(CONF_SIDEBAR_TITLE, DEFAULT_SIDEBAR_TITLE),
            fallback_agent_id=entry.data.get(CONF_FALLBACK_AGENT, ""),
            seed_workspace=seed_ws,
        )

    library = await async_load_library(hass, _first_workspace)
    for did, workspace in library.workspaces.items():
        _ensure_workspace_defaults(workspace)
        # 1.3.2: "set" commands moved to per-entity attribute commands; convert stored ones once.
        if migrate_workspace(workspace):
            _LOGGER.info("LexiAssist: converted set commands into attribute commands (%s)", did)
            library.mark_changed(did)
    hass.data[DOMAIN]["library"] = library
    hass.data[DOMAIN]["learnbook"] = await async_load_learnbook(hass)
    # Compile the active dictionaries now, so the first voice command is instant.
    for did in library.active_ids():
        library.engine(did)
    await async_persist(hass)

    async_register_websocket_commands(hass)
    async_setup_entity_watch(hass)

    frontend_dir = str(Path(__file__).parent / "frontend")
    if StaticPathConfig is not None:
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL_PATH, frontend_dir, cache_headers=False)]
        )
    else:
        hass.http.register_static_path(STATIC_URL_PATH, frontend_dir, cache_headers=False)

    sidebar_title = entry.data.get(CONF_SIDEBAR_TITLE, DEFAULT_SIDEBAR_TITLE)
    sidebar_icon = library.workspace().get("settings", {}).get("sidebarIcon", DEFAULT_SIDEBAR_ICON)

    await panel_custom.async_register_panel(
        hass,
        webcomponent_name="lexi-assist-panel",
        frontend_url_path=PANEL_URL_PATH,
        sidebar_title=sidebar_title,
        sidebar_icon=sidebar_icon,
        module_url=f"{STATIC_URL_PATH}/lexi-assist-panel.js?v={INTEGRATION_VERSION}",
        require_admin=False,
    )

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    _LOGGER.info(
        "LexiAssist loaded %s dictionaries (%s active)",
        len(library.workspaces),
        len(library.active_ids()),
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload LexiAssist integration and remove its sidebar panel."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        for unsub in hass.data.get(DOMAIN, {}).get("unsubs", []):
            unsub()
        frontend.async_remove_panel(hass, PANEL_URL_PATH)
        hass.data.pop(DOMAIN, None)
    return unload_ok
