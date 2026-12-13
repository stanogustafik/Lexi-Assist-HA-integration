"""Keep the dictionaries in step with entity renames and removals in Home Assistant (1.4.0b3)."""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er, issue_registry as ir
from homeassistant.helpers.event import async_call_later

from .const import DOMAIN
from .storage import async_persist, get_library

_LOGGER = logging.getLogger(__name__)
ISSUE_ID = "missing_entities"
CHECK_DELAY = 5  # seconds: registry changes often come in bursts (integration reload)


def entity_exists(hass: HomeAssistant, entity_id: str) -> bool:
    """Known to Home Assistant: has a state, or a registry entry (e.g. disabled or not loaded yet)."""
    return hass.states.get(entity_id) is not None or er.async_get(hass).async_get(entity_id) is not None


def watch_ready(hass: HomeAssistant) -> bool:
    """Before Home Assistant has started, many entities do not exist yet: report nothing missing."""
    return hass.state is CoreState.running


def entity_issues(hass: HomeAssistant) -> dict[str, Any]:
    lib = get_library(hass)
    ready = watch_ready(hass)
    return {
        "ready": ready,
        "missing": lib.missing_entities(lambda eid: entity_exists(hass, eid)) if ready else [],
        "renamed": lib.rename_notices(),
    }


@callback
def async_update_issue(hass: HomeAssistant) -> None:
    """Show missing entities in Settings → Repairs, or clear the issue."""
    if DOMAIN not in hass.data or not watch_ready(hass):
        return
    missing = [m["entityId"] for m in entity_issues(hass)["missing"] if not m["ignored"]]
    if not missing:
        ir.async_delete_issue(hass, DOMAIN, ISSUE_ID)
        return
    shown = ", ".join(missing[:10]) + (" …" if len(missing) > 10 else "")
    ir.async_create_issue(
        hass,
        DOMAIN,
        ISSUE_ID,
        is_fixable=False,
        is_persistent=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key=ISSUE_ID,
        translation_placeholders={"count": str(len(missing)), "entities": shown},
    )


@callback
def async_setup_entity_watch(hass: HomeAssistant) -> None:
    runtime = hass.data[DOMAIN]
    unsubs: list = runtime.setdefault("unsubs", [])
    pending: dict[str, Any] = {"cancel": None}

    @callback
    def _check(_now: Any = None) -> None:
        pending["cancel"] = None
        async_update_issue(hass)

    @callback
    def _schedule_check() -> None:
        if pending["cancel"]:
            pending["cancel"]()
        pending["cancel"] = async_call_later(hass, CHECK_DELAY, _check)

    async def _renamed(old: str, new: str) -> None:
        if DOMAIN not in hass.data:
            return
        lib = get_library(hass)
        try:
            changed = lib.rename_entity(old, new, automatic=True)
        except ValueError:
            return
        if changed:
            _LOGGER.info("LexiAssist: entity %s renamed to %s, updated dictionaries %s", old, new, changed)
        await async_persist(hass, write_yaml=bool(changed))
        _schedule_check()

    @callback
    def _registry_updated(event: Event) -> None:
        data = event.data
        if data.get("action") == "update" and data.get("old_entity_id"):
            hass.async_create_task(_renamed(data["old_entity_id"], data["entity_id"]))
        elif data.get("action") in ("remove", "create"):
            _schedule_check()

    unsubs.append(hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _registry_updated))

    # Check once Home Assistant has started (all integrations loaded), or soon after a reload.
    if watch_ready(hass):
        _schedule_check()
    else:
        unsubs.append(hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, lambda _e: _schedule_check()))

    @callback
    def _cancel_pending() -> None:
        if pending["cancel"]:
            pending["cancel"]()

    unsubs.append(_cancel_pending)
