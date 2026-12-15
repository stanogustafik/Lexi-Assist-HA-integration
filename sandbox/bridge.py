"""Sandbox bridge: runs the real LexiAssist engine (Pyodide) and mirrors websocket_api.py handlers."""
import json

from lexi_assist.dictionaries import MAIN_ID, DictionaryLibrary
from lexi_assist.learning import LearnBook, learn_reply, sentence_key
from lexi_assist.language_presets import (
    apply_language_pack_to_workspace,
    build_initial_workspace,
    load_language_presets,
)

LIB = None
BOOK = None
SPEAKERS = [{"device_id": "sandbox_speaker", "name": "Reproduktor v obývačke (simulácia)"}]
# Simulated AI agent: words that mean "on" / "off" in the sandbox languages.
_ON = {"zapni", "zazni", "rozsviet", "zasviet", "pusti", "spusti", "nahod", "zapnout", "rozsvit", "wlacz", "einschalten", "an", "on", "enciende", "liga", "accendi", "allume", "aan", "включи", "увімкни"}
_OFF = {"vypni", "zhasni", "vypnout", "zhasnout", "wylacz", "ausschalten", "aus", "off", "apaga", "desliga", "spegni", "eteins", "uit", "выключи", "вимкни"}


def _stats(e):
    return {
        "phrase_count": e.phrase_count,
        "collision_count": len(e.collisions),
        "collisions": e.collisions[:25],
        "build_time_ms": e.build_time_ms,
    }


def _state():
    """Everything the sandbox keeps in localStorage (meta + every dictionary)."""
    LIB.take_dirty()
    return {"meta": LIB.meta, "workspaces": LIB.workspaces, "learn": BOOK.to_dict()}


def init(stored_json, lang):
    """stored_json: {meta, workspaces} (1.4) or a single workspace (sandbox <= 1.3)."""
    global LIB, BOOK
    data = json.loads(stored_json) if stored_json else None
    BOOK = LearnBook((data or {}).get("learn") if isinstance(data, dict) else None)
    if isinstance(data, dict) and "workspaces" in data:
        LIB = DictionaryLibrary(data.get("meta"), data["workspaces"])
    else:
        ws = data
        if not ws:
            with open("/lexi/lexi_assist/lexicon_seed.json", encoding="utf-8") as fh:
                seed = json.load(fh)
            ws = build_initial_workspace(lang, lang, "LexiAssist", "", seed)
        LIB = DictionaryLibrary(None, {MAIN_ID: ws})
    for did in LIB.active_ids():
        LIB.engine(did)
    return json.dumps(_state())


def _dicts(ctx):
    det = ctx["detected_language"]
    return {
        "dictionaries": LIB.list(),
        "editing_id": LIB.editing_id,
        "language_warning": LIB.language_warning(det.get("raw_code") or det.get("base_code")),
        "rename_seq": LIB.rename_seq,
        "entity_issues": {
            "ready": True,
            "missing": LIB.missing_entities(lambda eid: eid in ctx["states"]),
            "renamed": LIB.rename_notices(),
        },
    }


def _speech(res, ctx):
    entry = res["entry"]
    entity_id = entry["entity_id"]
    spoken = entry["spoken_label"]
    tpl = entry["response_template"]
    num_val = res.get("extracted_number")
    ids = entry.get("entity_ids") or [entity_id]
    live = f"{len(ids)} entities" if len(ids) > 1 else ctx["states"].get(ids[0], "unavailable")
    res["live_entity_state"] = live
    if entry["intent_type"] == "query":
        res["rendered_speech"] = (
            tpl.replace("{spoken_label}", spoken).replace("{state}", str(live)).replace("{entity}", entity_id)
        )
    else:
        res["rendered_speech"] = (
            tpl.replace("{spoken_label}", spoken)
            .replace("{number}", "" if num_val is None else str(num_val))
            .replace("{option}", str(entry.get("option_label") or ""))
            .replace("{entity}", entity_id)
        )


def _simulated_ai(text, ctx):
    """A very small stand-in for an AI agent: on/off word + the device whose name fits best."""
    words = sentence_key(text).split()
    if any(w in _ON for w in words):
        service = "turn_on"
    elif any(w in _OFF for w in words):
        service = "turn_off"
    else:
        return []  # a question: the AI would just answer it
    best, best_score = None, 0
    for e in ctx["ha_entities"]:
        if e["domain"] not in ("light", "switch", "fan", "input_boolean", "media_player"):
            continue
        name = sentence_key(e["friendly_name"] + " " + e.get("area", "")).split()
        score = sum(1 for w in words if len(w) > 3 and any(n[:4] == w[:4] for n in name))
        if score > best_score:
            best, best_score = e, score
    if not best:
        return []
    return [{"service": best["domain"] + "." + service, "entity_ids": [best["entity_id"]]}]


def handle(msg_json, ctx_json):
    msg = json.loads(msg_json)
    ctx = json.loads(ctx_json)
    t = msg["type"]
    persist = False
    if t == "lexi_assist/get_workspace":
        res = {
            "workspace": LIB.workspace(),
            "stats": _stats(LIB.engine()),
            "ha_entities": ctx["ha_entities"],
            "conversation_agents": ctx["conversation_agents"],
            "available_languages": [
                {"code": p["code"], "label": p["label"]} for p in load_language_presets()
            ],
            "detected_language": ctx["detected_language"],
            **_dicts(ctx),
        }
    elif t == "lexi_assist/save_workspace":
        did = msg.get("dictionary_id") or LIB.editing_id
        seq = msg.get("rename_seq")
        renamed = seq is not None and seq < LIB.rename_seq
        e = LIB.save(did, msg["workspace"], seq)
        res = {"saved": True, "stats": _stats(e), **_dicts(ctx)}
        if renamed:
            res["workspace"] = LIB.workspace(did)
        persist = True
    elif t == "lexi_assist/entity_fix":
        action = msg["action"]
        changed = []
        if action == "replace":
            changed = LIB.rename_entity(msg.get("entity_id", ""), msg.get("new_entity_id", ""))
        elif action == "remove":
            changed = LIB.remove_entity(msg.get("entity_id", ""))
        elif action in ("ignore", "unignore"):
            LIB.ignore_missing(msg.get("entity_id", ""), action == "ignore")
        elif action == "dismiss_renamed":
            LIB.dismiss_rename_notices()
        res = {"changed": changed, **_dicts(ctx)}
        persist = action != "check"
    elif t == "sandbox/entity_renamed":
        # What the entity registry listener in entity_watch.py does.
        changed = LIB.rename_entity(msg["old"], msg["new"], automatic=True)
        res = {"changed": changed}
        persist = True
    elif t == "lexi_assist/apply_language_pack":
        ws = apply_language_pack_to_workspace(
            LIB.workspace(), msg["language_code"], bool(msg.get("replace_actions", True))
        )
        e = LIB.save(LIB.editing_id, ws)
        res = {"workspace": LIB.workspace(), "stats": _stats(e), **_dicts(ctx)}
        persist = True
    elif t == "lexi_assist/get_combinations":
        e = LIB.engine()
        res = e.list_combinations(
            query=msg.get("query", ""),
            sort=msg.get("sort", "phrase_asc"),
            source=msg.get("source", "all"),
            only_collisions=bool(msg.get("only_collisions")),
            only_blocked=bool(msg.get("only_blocked")),
            limit=int(msg.get("limit", 500)),
        )
        if msg.get("include_yaml", True):
            res["automations_yaml"] = LIB.render_automations_yaml()
    elif t == "lexi_assist/test_phrase":
        did = msg.get("dictionary_id") or LIB.editing_id
        res = LIB.engine(did).match(msg["text"])
        res["dictionary_id"] = did
        if res.get("matched"):
            _speech(res, ctx)
            if msg.get("execute") and res.get("service_call") and res["entry"]["intent_type"] != "query":
                res["_execute"] = True
    elif t == "sandbox/assist":
        # What Home Assistant's conversation agent does: route by the spoken language.
        did, e = LIB.engine_for_language(msg.get("language"))
        res = e.match(msg["text"]) if e else {"matched": False, "no_dictionary": True}
        res["dictionary_id"] = did
        res["dictionary_name"] = (LIB.info(did) or {}).get("name", "") if did else ""
        device = msg.get("device_id", "")
        lang = msg.get("language") or ""
        if res.get("matched"):
            BOOK.count("local")
            _speech(res, ctx)
            if res.get("service_call") and res["entry"]["intent_type"] != "query":
                res["_execute"] = True
        elif BOOK.is_learning(device):
            BOOK.record(msg["text"], lang, "learn", device_id=device, dictionary_id=did or "")
            BOOK.count("learn")
            res["learned"] = True
            res["speech"] = learn_reply(lang)
        elif LIB.fallback_agent_id:
            calls = _simulated_ai(msg["text"], ctx)
            BOOK.record(msg["text"], lang, "ai", calls=calls, device_id=device, dictionary_id=did or "")
            BOOK.count("ai")
            res["ai_calls"] = calls
        else:
            BOOK.record(msg["text"], lang, "miss", device_id=device, dictionary_id=did or "")
            BOOK.count("miss")
        persist = True
        settings = (e.workspace if e else LIB.workspace()).get("settings", {})
        res["_settings"] = {
            "unknownResponse": settings.get("unknownResponse", ""),
            "fallbackAgentId": LIB.fallback_agent_id,
        }
    elif t == "lexi_assist/learn":
        # Mirrors ws_learn in websocket_api.py.
        action = msg["action"]
        if action == "list" and msg.get("since") is not None and msg["since"] == BOOK.seq:
            return json.dumps({"seq": BOOK.seq, "unchanged": True, "mode": BOOK.mode_state()})
        if action == "mode":
            BOOK.set_mode(bool(msg.get("enabled")), msg.get("minutes") or 30, msg.get("device_id", ""), msg.get("device_name", ""))
        elif action == "resolve":
            BOOK.resolve(msg["item_id"], msg["resolution"], msg.get("info"))
        elif action == "clear":
            BOOK.clear(msg.get("status") or "added")
        elif action == "forget_never":
            BOOK.forget_never()
        res = {**BOOK.payload(), "satellites": SPEAKERS}
        persist = action != "list"
    elif t == "lexi_assist/dictionaries":
        action = msg["action"]
        did = msg.get("dictionary_id") or ""
        res = {}
        if action == "create":
            new_id = LIB.create(
                msg.get("name", ""), msg.get("language") or "", mode=msg.get("mode", "pack"),
                source_id=msg.get("source_id"), workspace=msg.get("workspace"),
            )
            if msg.get("open", True):
                LIB.open(new_id)
            res["dictionary_id"] = new_id
        elif action == "rename":
            LIB.rename(did, msg.get("name", ""))
        elif action == "delete":
            LIB.delete(did)
        elif action in ("activate", "deactivate"):
            LIB.set_active(did, action == "activate")
        elif action == "open":
            LIB.open(did)
        elif action == "ignore_language":
            LIB.ignore_language(msg.get("language") or "")
        elif action == "export":
            info = LIB.info(did or LIB.editing_id)
            res["export"] = {
                "lexiAssistDictionary": 1, "name": info["name"], "language": info["language"],
                "workspace": LIB.workspaces[info["id"]],
            }
        res.update(_dicts(ctx))
        persist = action != "export"
    else:
        raise ValueError(f"Unknown command {t}")
    if persist:
        res["_persist"] = _state()
    return json.dumps(res, default=str)
