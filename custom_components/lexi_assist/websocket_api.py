"""WebSocket API powering the live LexiAssist sidebar panel."""

from __future__ import annotations

from pathlib import Path
from typing import Any
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)

from .const import AUTOMATIONS_FILENAME, DOMAIN
from .language_presets import apply_language_pack_to_workspace, load_language_presets
from .lexicon_engine import LexiconEngine, migrate_workspace


def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register LexiAssist WebSocket commands."""
    websocket_api.async_register_command(hass, ws_get_workspace)
    websocket_api.async_register_command(hass, ws_save_workspace)
    websocket_api.async_register_command(hass, ws_apply_language_pack)
    websocket_api.async_register_command(hass, ws_test_phrase)
    websocket_api.async_register_command(hass, ws_get_combinations)


def _write_automations_file(config_dir: str, yaml_content: str) -> None:
    target = Path(config_dir) / AUTOMATIONS_FILENAME
    target.write_text(yaml_content, encoding="utf-8")


def _collect_live_ha_entities(hass: HomeAssistant) -> tuple[list[dict[str, Any]], list[str]]:
    """Read EVERY real entity directly from this Home Assistant instance (states + area registry)."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    area_reg = ar.async_get(hass)

    entities: list[dict[str, Any]] = []
    conversation_agents: list[str] = []

    for st in sorted(hass.states.async_all(), key=lambda s: s.entity_id):
        if st.domain == "conversation":
            conversation_agents.append(st.entity_id)

        area_name = ""
        reg_entry = ent_reg.async_get(st.entity_id)
        area_id = reg_entry.area_id if reg_entry else None
        if not area_id and reg_entry and reg_entry.device_id:
            dev_entry = dev_reg.async_get(reg_entry.device_id)
            if dev_entry:
                area_id = dev_entry.area_id
        if area_id:
            area_obj = area_reg.async_get_area(area_id)
            if area_obj:
                area_name = area_obj.name

        entities.append(
            {
                "entity_id": st.entity_id,
                "domain": st.domain,
                "friendly_name": st.attributes.get("friendly_name", st.entity_id),
                "state": st.state,
                "unit": st.attributes.get("unit_of_measurement", ""),
                "area": area_name,
            }
        )

    return entities, conversation_agents


@websocket_api.websocket_command({vol.Required("type"): "lexi_assist/get_workspace"})
@callback
def ws_get_workspace(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return workspace, compiled stats, and all live entities from this Home Assistant installation."""
    runtime = hass.data[DOMAIN]
    engine: LexiconEngine = runtime["engine"]
    ha_entities, conversation_agents = _collect_live_ha_entities(hass)
    available_languages = [
        {"code": p["code"], "label": p["label"]} for p in load_language_presets()
    ]

    connection.send_result(
        msg["id"],
        {
            "workspace": engine.workspace,
            "stats": {
                "phrase_count": engine.phrase_count,
                "collision_count": len(engine.collisions),
                "collisions": engine.collisions[:25],
                "build_time_ms": engine.build_time_ms,
            },
            "ha_entities": ha_entities,
            "conversation_agents": conversation_agents,
            "available_languages": available_languages,
            "detected_language": runtime.get("detected_language", {}),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/save_workspace",
        vol.Required("workspace"): dict,
    }
)
@websocket_api.async_response
async def ws_save_workspace(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Persist workspace, hot-rebuild O(1) index, and refresh lexi_assist_automations.yaml."""
    runtime = hass.data[DOMAIN]
    engine: LexiconEngine = runtime["engine"]
    store = runtime["store"]
    new_workspace = msg["workspace"]
    new_workspace.setdefault("attributeCommands", [])
    # A panel from an older cached version may still send set commands: convert them.
    migrate_workspace(new_workspace)

    engine.rebuild(new_workspace)
    await store.async_save(new_workspace)

    yaml_content = engine.render_automations_yaml()
    await hass.async_add_executor_job(
        _write_automations_file, hass.config.config_dir, yaml_content
    )

    connection.send_result(
        msg["id"],
        {
            "saved": True,
            "stats": {
                "phrase_count": engine.phrase_count,
                "collision_count": len(engine.collisions),
                "collisions": engine.collisions[:25],
                "build_time_ms": engine.build_time_ms,
            },
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/apply_language_pack",
        vol.Required("language_code"): str,
        vol.Optional("replace_actions", default=True): bool,
    }
)
@websocket_api.async_response
async def ws_apply_language_pack(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Load a bundled starter language pack (commands, fillers, system replies) while preserving all entities."""
    runtime = hass.data[DOMAIN]
    engine: LexiconEngine = runtime["engine"]
    store = runtime["store"]

    updated_ws = apply_language_pack_to_workspace(
        engine.workspace,
        msg["language_code"],
        bool(msg.get("replace_actions", True)),
    )
    engine.rebuild(updated_ws)
    await store.async_save(updated_ws)

    yaml_content = engine.render_automations_yaml()
    await hass.async_add_executor_job(
        _write_automations_file, hass.config.config_dir, yaml_content
    )

    connection.send_result(
        msg["id"],
        {
            "workspace": updated_ws,
            "stats": {
                "phrase_count": engine.phrase_count,
                "collision_count": len(engine.collisions),
                "collisions": engine.collisions[:25],
                "build_time_ms": engine.build_time_ms,
            },
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/get_combinations",
        vol.Optional("limit", default=500): int,
        vol.Optional("query", default=""): str,
        vol.Optional("sort", default="phrase_asc"): str,
        vol.Optional("source", default="all"): vol.In(["all", "entity", "group", "attribute"]),
        vol.Optional("only_collisions", default=False): bool,
        vol.Optional("only_blocked", default=False): bool,
        vol.Optional("include_yaml", default=True): bool,
    }
)
@callback
def ws_get_combinations(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return a searched / sorted page of phrase combinations (and the automations YAML)."""
    runtime = hass.data[DOMAIN]
    engine: LexiconEngine = runtime["engine"]
    result = engine.list_combinations(
        query=msg["query"],
        sort=msg["sort"],
        source=msg["source"],
        only_collisions=msg["only_collisions"],
        limit=msg["limit"],
        only_blocked=msg["only_blocked"],
    )
    if msg["include_yaml"]:
        result["automations_yaml"] = engine.render_automations_yaml()
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/test_phrase",
        vol.Required("text"): str,
        vol.Optional("execute", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_test_phrase(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Test a spoken phrase live on this HA server, reading real sensor states and optionally executing."""
    runtime = hass.data[DOMAIN]
    engine: LexiconEngine = runtime["engine"]
    result = engine.match(msg["text"])

    if result.get("matched"):
        entry = result["entry"]
        entity_id = entry["entity_id"]
        spoken_label = entry["spoken_label"]
        tpl = entry["response_template"]
        num_val = result.get("extracted_number")

        entity_ids = entry.get("entity_ids") or [entity_id]
        if len(entity_ids) > 1:
            live_state = f"{len(entity_ids)} entities"
        else:
            state_obj = hass.states.get(entity_ids[0])
            live_state = state_obj.state if state_obj else "unavailable"
        result["live_entity_state"] = live_state

        if entry["intent_type"] == "query":
            result["rendered_speech"] = (
                tpl.replace("{spoken_label}", spoken_label)
                .replace("{state}", str(live_state))
                .replace("{entity}", entity_id)
            )
        else:
            result["rendered_speech"] = (
                tpl.replace("{spoken_label}", spoken_label)
                .replace("{number}", "" if num_val is None else str(num_val))
                .replace("{option}", str(entry.get("option_label") or ""))
                .replace("{entity}", entity_id)
            )
            if msg.get("execute") and result.get("service_call"):
                for sc in result.get("service_calls") or [result["service_call"]]:
                    await hass.services.async_call(
                        sc["domain"],
                        sc["service"],
                        sc.get("data", {}),
                        target=sc.get("target"),
                        blocking=True,
                    )
                result["executed"] = True

    connection.send_result(msg["id"], result)
