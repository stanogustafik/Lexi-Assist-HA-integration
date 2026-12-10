"""Sandbox bridge: runs the real LexiAssist engine (Pyodide) and mirrors websocket_api.py handlers."""
import json

from lexi_assist.lexicon_engine import LexiconEngine, migrate_workspace
from lexi_assist.language_presets import (
    apply_language_pack_to_workspace,
    build_initial_workspace,
    load_language_presets,
)

ENGINE = None


def _defaults(ws):
    ws.setdefault("settings", {})
    ws.setdefault("areas", [])
    ws.setdefault("entities", [])
    ws.setdefault("actions", [])
    ws.setdefault("groupCommands", [])
    ws.setdefault("attributeCommands", [])
    migrate_workspace(ws)
    return ws


def _stats(e):
    return {
        "phrase_count": e.phrase_count,
        "collision_count": len(e.collisions),
        "collisions": e.collisions[:25],
        "build_time_ms": e.build_time_ms,
    }


def init(ws_json, lang):
    global ENGINE
    ws = json.loads(ws_json) if ws_json else None
    if not ws:
        with open("/lexi/lexi_assist/lexicon_seed.json", encoding="utf-8") as fh:
            seed = json.load(fh)
        ws = build_initial_workspace(lang, lang, "LexiAssist", "", seed)
    ENGINE = LexiconEngine(_defaults(ws))
    return json.dumps(ENGINE.workspace)


def handle(msg_json, ctx_json):
    msg = json.loads(msg_json)
    ctx = json.loads(ctx_json)
    t = msg["type"]
    e = ENGINE
    if t == "lexi_assist/get_workspace":
        res = {
            "workspace": e.workspace,
            "stats": _stats(e),
            "ha_entities": ctx["ha_entities"],
            "conversation_agents": ctx["conversation_agents"],
            "available_languages": [
                {"code": p["code"], "label": p["label"]} for p in load_language_presets()
            ],
            "detected_language": ctx["detected_language"],
        }
    elif t == "lexi_assist/save_workspace":
        e.rebuild(_defaults(msg["workspace"]))
        res = {"saved": True, "stats": _stats(e), "_persist": e.workspace}
    elif t == "lexi_assist/apply_language_pack":
        ws = apply_language_pack_to_workspace(
            e.workspace, msg["language_code"], bool(msg.get("replace_actions", True))
        )
        e.rebuild(ws)
        res = {"workspace": ws, "stats": _stats(e), "_persist": ws}
    elif t == "lexi_assist/get_combinations":
        limit = max(1, min(int(msg.get("limit", 250)), 2000))
        res = {
            "total": e.phrase_count,
            "phrases": [
                {
                    "phrase": p.phrase,
                    "key": p.key,
                    "entity_id": p.entity_id,
                    "service": "Passive Reply" if p.intent_type == "query" else p.service,
                    "response": p.response_template.replace("{spoken_label}", p.spoken_label).replace(
                        "{option}", p.option_label
                    ),
                    "option": p.option_value,
                }
                for p in e.phrases[:limit]
            ],
            "automations_yaml": e.render_automations_yaml(),
            "collisions": e.collisions[:50],
        }
    elif t == "lexi_assist/test_phrase":
        res = e.match(msg["text"])
        if res.get("matched"):
            entry = res["entry"]
            entity_id = entry["entity_id"]
            spoken = entry["spoken_label"]
            tpl = entry["response_template"]
            num_val = res.get("extracted_number")
            ids = entry.get("entity_ids") or [entity_id]
            if len(ids) > 1:
                live = f"{len(ids)} entities"
            else:
                live = ctx["states"].get(ids[0], "unavailable")
            res["live_entity_state"] = live
            if entry["intent_type"] == "query":
                res["rendered_speech"] = (
                    tpl.replace("{spoken_label}", spoken)
                    .replace("{state}", str(live))
                    .replace("{entity}", entity_id)
                )
            else:
                res["rendered_speech"] = (
                    tpl.replace("{spoken_label}", spoken)
                    .replace("{number}", "" if num_val is None else str(num_val))
                    .replace("{option}", str(entry.get("option_label") or ""))
                    .replace("{entity}", entity_id)
                )
                if msg.get("execute") and res.get("service_call"):
                    res["_execute"] = True
        res["_settings"] = {
            k: e.workspace.get("settings", {}).get(k, "")
            for k in ("unknownResponse", "fallbackAgentId")
        }
    else:
        raise ValueError(f"Unknown command {t}")
    return json.dumps(res, default=str)
