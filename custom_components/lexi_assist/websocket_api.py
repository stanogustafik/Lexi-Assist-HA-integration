"""WebSocket API powering the live LexiAssist sidebar panel."""

from __future__ import annotations

from typing import Any
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)

from .const import DOMAIN
from .language_presets import (
    apply_language_pack_to_workspace,
    async_detect_assistant_language,
    load_language_presets,
)
from .lexicon_engine import LexiconEngine
from .entity_watch import async_update_issue, entity_issues
from .storage import async_persist, get_learnbook, get_library, schedule_learn_save


def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register LexiAssist WebSocket commands."""
    websocket_api.async_register_command(hass, ws_get_workspace)
    websocket_api.async_register_command(hass, ws_save_workspace)
    websocket_api.async_register_command(hass, ws_apply_language_pack)
    websocket_api.async_register_command(hass, ws_test_phrase)
    websocket_api.async_register_command(hass, ws_get_combinations)
    websocket_api.async_register_command(hass, ws_dictionaries)
    websocket_api.async_register_command(hass, ws_entity_fix)
    websocket_api.async_register_command(hass, ws_learn)


def _stats(engine: LexiconEngine) -> dict[str, Any]:
    return {
        "phrase_count": engine.phrase_count,
        "collision_count": len(engine.collisions),
        "collisions": engine.collisions[:25],
        "build_time_ms": engine.build_time_ms,
    }


def _dictionaries_payload(hass: HomeAssistant) -> dict[str, Any]:
    lib = get_library(hass)
    detected = hass.data[DOMAIN].get("detected_language", {})
    return {
        "dictionaries": lib.list(),
        "editing_id": lib.editing_id,
        "language_warning": lib.language_warning(detected.get("raw_code") or detected.get("base_code")),
        "rename_seq": lib.rename_seq,
        "entity_issues": entity_issues(hass),
    }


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
                # 1.4.0b5: names people already use for it in Home Assistant (helps the learning queue)
                "aliases": sorted(a for a in (reg_entry.aliases if reg_entry else ()) if isinstance(a, str)),
            }
        )

    return entities, conversation_agents


@websocket_api.websocket_command({vol.Required("type"): "lexi_assist/get_workspace"})
@websocket_api.async_response
async def ws_get_workspace(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the opened dictionary, its stats, the dictionary list and all live HA entities."""
    runtime = hass.data[DOMAIN]
    # Home Assistant's language may have changed since start (e.g. SK -> CS): detect again.
    runtime["detected_language"] = await async_detect_assistant_language(hass)
    lib = get_library(hass)
    engine = lib.engine()
    ha_entities, conversation_agents = _collect_live_ha_entities(hass)
    available_languages = [
        {"code": p["code"], "label": p["label"]} for p in load_language_presets()
    ]
    connection.send_result(
        msg["id"],
        {
            "workspace": lib.workspace(),
            "stats": _stats(engine),
            "ha_entities": ha_entities,
            "conversation_agents": conversation_agents,
            "available_languages": available_languages,
            "detected_language": runtime.get("detected_language", {}),
            **_dictionaries_payload(hass),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/save_workspace",
        vol.Required("workspace"): dict,
        vol.Optional("dictionary_id"): str,
        vol.Optional("rename_seq"): int,
    }
)
@websocket_api.async_response
async def ws_save_workspace(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Persist the opened dictionary, rebuild its index and refresh lexi_assist_automations.yaml."""
    lib = get_library(hass)
    did = msg.get("dictionary_id") or lib.editing_id
    if did not in lib.workspaces:
        connection.send_error(msg["id"], "not_found", f"Dictionary {did} does not exist")
        return
    seq = msg.get("rename_seq")
    # Entities renamed in Home Assistant while the page was open: the saved copy gets the new ids.
    renamed = seq is not None and seq < lib.rename_seq
    engine = lib.save(did, msg["workspace"], seq)
    await async_persist(hass)
    async_update_issue(hass)
    result = {"saved": True, "stats": _stats(engine), **_dictionaries_payload(hass)}
    if renamed:
        result["workspace"] = lib.workspace(did)
    connection.send_result(msg["id"], result)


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
    lib = get_library(hass)
    updated_ws = apply_language_pack_to_workspace(
        lib.workspace(),
        msg["language_code"],
        bool(msg.get("replace_actions", True)),
    )
    engine = lib.save(lib.editing_id, updated_ws)
    await async_persist(hass)
    connection.send_result(
        msg["id"],
        {"workspace": lib.workspace(), "stats": _stats(engine), **_dictionaries_payload(hass)},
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
    engine = get_library(hass).engine()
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
        vol.Optional("dictionary_id"): str,
    }
)
@websocket_api.async_response
async def ws_test_phrase(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Test a spoken phrase live on this HA server, reading real sensor states and optionally executing.

    Any dictionary can be tested, active or not (default: the opened one).
    """
    lib = get_library(hass)
    did = msg.get("dictionary_id") or lib.editing_id
    if did not in lib.workspaces:
        connection.send_error(msg["id"], "not_found", f"Dictionary {did} does not exist")
        return
    result = lib.engine(did).match(msg["text"])
    result["dictionary_id"] = did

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


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/dictionaries",
        vol.Required("action"): vol.In(
            ["list", "create", "rename", "delete", "activate", "deactivate", "open", "export", "ignore_language"]
        ),
        vol.Optional("dictionary_id"): str,
        vol.Optional("name"): str,
        vol.Optional("language"): str,
        vol.Optional("mode", default="pack"): vol.In(["pack", "empty", "duplicate", "import"]),
        vol.Optional("source_id"): str,
        vol.Optional("workspace"): dict,
        vol.Optional("open", default=True): bool,
    }
)
@websocket_api.async_response
async def ws_dictionaries(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Manage named dictionaries: one active dictionary per language answers voice commands."""
    lib = get_library(hass)
    action = msg["action"]
    did = msg.get("dictionary_id") or ""
    extra: dict[str, Any] = {}
    try:
        if action == "create":
            new_id = lib.create(
                msg.get("name", ""),
                msg.get("language") or "",
                mode=msg["mode"],
                source_id=msg.get("source_id"),
                workspace=msg.get("workspace"),
            )
            if msg.get("open", True):
                lib.open(new_id)
            extra["dictionary_id"] = new_id
        elif action == "rename":
            lib.rename(did, msg.get("name", ""))
        elif action == "delete":
            lib.delete(did)
        elif action in ("activate", "deactivate"):
            lib.set_active(did, action == "activate")
        elif action == "open":
            lib.open(did)
        elif action == "ignore_language":
            lib.ignore_language(msg.get("language") or "")
        elif action == "export":
            info = lib.info(did or lib.editing_id)
            if info is None:
                raise KeyError(did)
            extra["export"] = {
                "lexiAssistDictionary": 1,
                "name": info["name"],
                "language": info["language"],
                "workspace": lib.workspaces[info["id"]],
            }
    except KeyError:
        connection.send_error(msg["id"], "not_found", f"Dictionary {did} does not exist")
        return
    except ValueError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    await async_persist(hass, write_yaml=action in ("create", "delete", "activate", "deactivate"))
    connection.send_result(msg["id"], {**_dictionaries_payload(hass), **extra})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/entity_fix",
        vol.Required("action"): vol.In(["replace", "remove", "ignore", "unignore", "dismiss_renamed", "check"]),
        vol.Optional("entity_id", default=""): str,
        vol.Optional("new_entity_id", default=""): str,
    }
)
@websocket_api.async_response
async def ws_entity_fix(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Resolve an entity that no longer exists in Home Assistant, in every dictionary."""
    lib = get_library(hass)
    action = msg["action"]
    changed: list[str] = []
    try:
        if action == "replace":
            changed = lib.rename_entity(msg["entity_id"], msg["new_entity_id"])
        elif action == "remove":
            changed = lib.remove_entity(msg["entity_id"])
        elif action in ("ignore", "unignore"):
            lib.ignore_missing(msg["entity_id"], action == "ignore")
        elif action == "dismiss_renamed":
            lib.dismiss_rename_notices()
    except ValueError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    await async_persist(hass, write_yaml=bool(changed))
    async_update_issue(hass)
    connection.send_result(msg["id"], {"changed": changed, **_dictionaries_payload(hass)})


def _satellites(hass: HomeAssistant) -> list[dict[str, str]]:
    """Voice devices (assist_satellite entities) the learning mode can be limited to."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    out: dict[str, str] = {}
    for entry in ent_reg.entities.values():
        if entry.domain != "assist_satellite" or not entry.device_id or entry.disabled_by:
            continue
        dev = dev_reg.async_get(entry.device_id)
        name = (dev.name_by_user or dev.name) if dev else ""
        state = hass.states.get(entry.entity_id)
        out[entry.device_id] = name or (state.attributes.get("friendly_name") if state else "") or entry.entity_id
    return [{"device_id": k, "name": v} for k, v in sorted(out.items(), key=lambda kv: kv[1].lower())]


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lexi_assist/learn",
        vol.Required("action"): vol.In(["list", "mode", "resolve", "clear", "forget_never"]),
        vol.Optional("since"): int,
        vol.Optional("enabled"): bool,
        vol.Optional("minutes"): vol.Coerce(int),
        vol.Optional("device_id", default=""): str,
        vol.Optional("device_name", default=""): str,
        vol.Optional("item_id", default=""): str,
        vol.Optional("resolution", default=""): str,
        vol.Optional("info"): dict,
        vol.Optional("status", default=""): str,
    }
)
@callback
def ws_learn(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Learning queue (1.4.0b5): list, learning mode on/off, add / skip / never."""
    book = get_learnbook(hass)
    action = msg["action"]
    try:
        if action == "list":
            if msg.get("since") is not None and msg["since"] == book.seq:
                connection.send_result(msg["id"], {"seq": book.seq, "unchanged": True, "mode": book.mode_state()})
                return
        elif action == "mode":
            book.set_mode(
                bool(msg.get("enabled")), msg.get("minutes") or 30,
                msg.get("device_id", ""), msg.get("device_name", ""),
            )
        elif action == "resolve":
            book.resolve(msg["item_id"], msg["resolution"], msg.get("info"))
        elif action == "clear":
            book.clear(msg.get("status") or "added")
        elif action == "forget_never":
            book.forget_never()
    except (ValueError, KeyError) as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    if action != "list":
        schedule_learn_save(hass)
    connection.send_result(msg["id"], {**book.payload(), "satellites": _satellites(hass)})
