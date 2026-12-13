"""Ultra-fast local Cartesian phrase generator & matcher for inflected languages."""

from __future__ import annotations

from dataclasses import dataclass, field
from difflib import SequenceMatcher
from functools import lru_cache
import json
import re
import time
from typing import Any
import unicodedata


_RE_PUNCT = re.compile(r"[^\w\s.,%-]", re.UNICODE)
_RE_DECIMAL = re.compile(r"(\d),(\d)")
_RE_SPACES = re.compile(r"\s+")


@lru_cache(maxsize=131072)
def normalize_text(text: str, fold_diacritics: bool = True) -> str:
    """Normalize text for O(1) lookup, optionally folding diacritics.

    Cached: a rebuild after Save normalizes mostly the same phrases again.
    """
    value = text.lower().strip()
    if fold_diacritics and not value.isascii():
        value = unicodedata.normalize("NFD", value)
        value = "".join(ch for ch in value if unicodedata.category(ch) != "Mn")
    value = _RE_PUNCT.sub(" ", value)
    value = _RE_DECIMAL.sub(r"\1.\2", value)
    value = value.replace(",", " ")
    return _RE_SPACES.sub(" ", value).strip()


@lru_cache(maxsize=64)
def _filler_pattern(fillers: tuple[str, ...], fold_diacritics: bool) -> re.Pattern[str] | None:
    cleaned = sorted(
        {normalize_text(w, fold_diacritics) for w in fillers if w.strip()} - {""},
        key=len,
        reverse=True,
    )
    if not cleaned:
        return None
    return re.compile(r"\s(?:" + "|".join(re.escape(f) for f in cleaned) + r")(?=\s)")


def strip_fillers(normalized: str, filler_words: list[str], fold_diacritics: bool) -> str:
    """Remove polite / filler words so natural speech still hits the exact index."""
    if not filler_words:
        return normalized
    pattern = _filler_pattern(tuple(filler_words), fold_diacritics)
    if pattern is None:
        return normalized
    result = f" {normalized} "
    # Repeat: adjacent fillers share the separating space ("prosím mi").
    while True:
        new = pattern.sub(" ", result)
        if new == result:
            break
        result = new
    return _RE_SPACES.sub(" ", result).strip()


def extract_numeric_slot(
    normalized: str, suffixes: list[str], fold_diacritics: bool
) -> tuple[float | int | None, str]:
    """Extract a numeric value (e.g. brightness %, temperature) and strip unit suffixes."""
    match = re.search(r"(?:^|\s)(-?\d+(?:\.\d+)?)(?:\s*%|\s|$)", normalized)
    if not match:
        return None, normalized
    num_value: float | int = float(match.group(1))
    if isinstance(num_value, float) and num_value.is_integer():
        num_value = int(num_value)
    stripped = (
        normalized[: match.start()] + " " + normalized[match.end() :]
    ).replace("%", " ")
    stripped = re.sub(r"\s+", " ", stripped).strip()

    norm_suffixes = [
        normalize_text(s, fold_diacritics)
        for s in suffixes
        if s.strip() and s.strip() != "%"
    ]
    if norm_suffixes:
        stripped = strip_fillers(stripped, norm_suffixes, False)
    return num_value, stripped


def _default_direct_service(domain: str) -> str:
    """Return the default Home Assistant service for a direct-phrase entity."""
    dom = (domain or "").lower().strip()
    if dom == "script":
        return "script.turn_on"
    if dom == "scene":
        return "scene.turn_on"
    if dom == "button":
        return "button.press"
    if dom == "input_button":
        return "input_button.press"
    if dom == "automation":
        return "automation.trigger"
    if dom == "vacuum":
        return "vacuum.start"
    if not dom or dom == "custom":
        return "homeassistant.turn_on"
    return f"{dom}.turn_on"


# Virtual service ids let several commands share one real HA service
# (e.g. light.turn_on with brightness, effect or colour).
VIRTUAL_SERVICE_MAP: dict[str, str] = {
    "light.turn_on_brightness": "light.turn_on",
    "light.turn_on_effect": "light.turn_on",
    "light.turn_on_color": "light.turn_on",
}


def resolve_call_service(action: dict[str, Any]) -> str:
    """Return the real Home Assistant service an action calls."""
    explicit = str(action.get("callService") or "").strip()
    if explicit:
        return explicit
    svc = str(action.get("service") or "").strip()
    return VIRTUAL_SERVICE_MAP.get(svc, svc)


def _option_phrases(option: dict[str, Any]) -> list[str]:
    """Spoken phrases for one option value; falls back to the raw value itself."""
    phrases = [str(p).strip() for p in (option.get("phrases") or []) if str(p).strip()]
    if phrases:
        return phrases
    raw = str(option.get("value") or "").strip()
    return [raw.replace("_", " ")] if raw else []


def effective_options(entity: dict[str, Any], action: dict[str, Any]) -> list[dict[str, Any]]:
    """Merge global action options with entity-specific options (entity wins per value)."""
    merged: dict[str, dict[str, Any]] = {}
    for opt in action.get("slotOptions") or []:
        val = str(opt.get("value") or "").strip()
        if val:
            merged[val] = opt
    per_entity = (entity.get("slotOptions") or {}).get(action.get("service", ""), [])
    for opt in per_entity or []:
        val = str(opt.get("value") or "").strip()
        if not val:
            continue
        if opt.get("disabled"):
            merged.pop(val, None)
            continue
        merged[val] = opt
    return list(merged.values())


def is_set_action(action: dict[str, Any]) -> bool:
    """True for a "set" command (value from a list or a spoken number), as stored up to 1.3.1."""
    if action.get("intentType") == "query":
        return False
    return action.get("slotType") == "option" or bool(action.get("requiresNumber"))


def _slot_field(action: dict[str, Any]) -> str:
    field_name = str(action.get("slotField") or "").strip()
    if field_name:
        return field_name
    try:
        data = json.loads(action.get("serviceDataTemplate") or "{}")
    except (json.JSONDecodeError, TypeError):
        return ""
    if isinstance(data, dict):
        for key, val in data.items():
            if "{number}" in str(val) or "{option}" in str(val):
                return str(key)
    return ""


# Domains a group command can switch (1.3.4). Each target gets the service of its own domain.
GROUP_ACTIONS = ("turn_on", "turn_off", "toggle")
GROUP_DOMAINS: dict[str, tuple[str, ...]] = {
    "light": GROUP_ACTIONS,
    "switch": GROUP_ACTIONS,
    "fan": GROUP_ACTIONS,
    "input_boolean": GROUP_ACTIONS,
    "media_player": GROUP_ACTIONS,
    "climate": GROUP_ACTIONS,
    "humidifier": GROUP_ACTIONS,
    "water_heater": ("turn_on", "turn_off"),
    "remote": GROUP_ACTIONS,
    "siren": GROUP_ACTIONS,
    "camera": ("turn_on", "turn_off"),
    "automation": GROUP_ACTIONS,
    "script": GROUP_ACTIONS,
}


def group_action(grp: dict[str, Any]) -> str:
    """turn_on / turn_off / toggle of a group command (1.3.3 and older stored light.turn_off etc.)."""
    act = str(grp.get("action") or "").strip()
    if act in GROUP_ACTIONS:
        return act
    svc = str(grp.get("service") or "light.turn_off").strip()
    act = svc.split(".", 1)[-1]
    return act if act in GROUP_ACTIONS else "turn_off"


def group_service_calls(action: str, entity_ids: list[str]) -> list[dict[str, Any]]:
    """One service call per domain, in the order the domains first appear."""
    by_domain: dict[str, list[str]] = {}
    for eid in entity_ids:
        dom = eid.split(".", 1)[0]
        if action not in GROUP_DOMAINS.get(dom, ("turn_on", "turn_off")):
            continue
        by_domain.setdefault(dom, []).append(eid)
    return [
        {
            "domain": dom,
            "service": action,
            "target": {"entity_id": ids if len(ids) > 1 else ids[0]},
            "data": {},
        }
        for dom, ids in by_domain.items()
    ]


def _migrate_groups(workspace: dict[str, Any]) -> bool:
    changed = False
    for grp in workspace.get("groupCommands") or []:
        if grp.get("action") not in GROUP_ACTIONS:
            grp["action"] = group_action(grp)
            changed = True
    return changed


def migrate_workspace(workspace: dict[str, Any]) -> bool:
    """Bring a stored workspace up to date; returns True when it changed.

    1.3.4: group commands store a domain-free action (turn_on / turn_off / toggle).
    1.3.2: move 1.3.0/1.3.1 "set" commands into per-entity attribute commands.

    Every enabled active entity of a set command's domain gets one attribute command with
    phrases "<verb> <entity form>" (option commands also "<verb> {value} <entity form>"),
    its effective values and its reply. The set command and the entity's per-command values
    and replies are then removed. Returns True when the workspace changed.
    """
    groups_changed = _migrate_groups(workspace)
    attr_cmds = workspace.setdefault("attributeCommands", [])
    actions = workspace.get("actions") or []
    set_actions = [a for a in actions if is_set_action(a)]
    if not set_actions:
        return groups_changed

    stamp = int(time.time() * 1000)
    for a_idx, action in enumerate(set_actions):
        svc = str(action.get("service") or "")
        is_number = bool(action.get("requiresNumber")) and action.get("slotType") != "option"
        verbs = [str(v).strip() for v in action.get("phrases") or [] if str(v).strip()]
        for e_idx, entity in enumerate(workspace.get("entities") or []):
            if entity.get("domain", "custom") not in (action.get("domains") or []):
                continue
            if entity.get("mode", "active") in ("passive", "direct"):
                continue
            targets = [
                f.strip()
                for f in list(entity.get("standaloneForms") or []) + list(entity.get("forms") or [])
                if str(f).strip()
            ]
            values = [] if is_number else [
                {
                    "value": str(o.get("value")).strip(),
                    "phrases": [str(p).strip() for p in (o.get("phrases") or []) if str(p).strip()],
                }
                for o in effective_options(entity, action)
                if str(o.get("value") or "").strip()
            ]
            if not verbs or not targets or (not is_number and not values):
                continue
            phrases: list[str] = []
            for verb in verbs:
                for tgt in targets:
                    phrases.append(f"{verb} {tgt}")
                    if not is_number:
                        phrases.append(f"{verb} {{value}} {tgt}")
            reply = (
                str((entity.get("actionResponses") or {}).get(svc) or "").strip()
                or str(entity.get("customResponse") or "").strip()
                or str(action.get("responseTemplate") or "").strip()
            )
            attr_cmds.append(
                {
                    "id": f"attr-{stamp}-{a_idx}-{e_idx}",
                    "entityId": entity.get("entityId", ""),
                    "attribute": svc,
                    "name": action.get("name") or svc,
                    "callService": resolve_call_service(action),
                    "field": _slot_field(action),
                    "slot": "number" if is_number else "option",
                    "dataTemplate": action.get("serviceDataTemplate") or "{}",
                    "numberSuffixes": list(action.get("numberSuffixes") or []),
                    "attr": action.get("slotAttribute") or "",
                    "catalog": action.get("slotCatalog") or "",
                    "spokenLabel": entity.get("spokenLabel") or entity.get("friendlyName") or "",
                    "phrases": list(dict.fromkeys(phrases)),
                    "values": values,
                    "responseTemplate": reply,
                    "enabled": bool(action.get("enabled", True)) and bool(entity.get("enabled", True)),
                    "createdAt": stamp,
                    "migratedFrom": svc,
                }
            )

    set_services = {str(a.get("service") or "") for a in set_actions}
    workspace["actions"] = [a for a in actions if not is_set_action(a)]
    for entity in workspace.get("entities") or []:
        for key in ("slotOptions", "actionResponses"):
            store = entity.get(key)
            if isinstance(store, dict):
                for svc in set_services:
                    store.pop(svc, None)
                if not store:
                    entity.pop(key, None)
    return True


def _resolve_response_template(
    entity: dict[str, Any], action: dict[str, Any] | None
) -> str:
    mode = entity.get("mode", "active")
    if mode == "direct":
        return str(entity.get("customResponse") or "").strip()
    if mode == "passive":
        tpl = (entity.get("passiveResponseTemplate") or "").strip()
        if tpl:
            return tpl
        if action and action.get("responseTemplate"):
            return action["responseTemplate"]
        label = entity.get("spokenLabel") or entity.get("friendlyName") or entity["entityId"]
        return f"{label}: {{state}}"

    if action:
        overrides = entity.get("actionResponses") or {}
        svc = action.get("service", "")
        if overrides.get(svc, "").strip():
            return overrides[svc].strip()
    if (entity.get("customResponse") or "").strip():
        return entity["customResponse"].strip()
    if action is not None:
        return str(action.get("responseTemplate") or "").strip()
    return ""


def render_service_data(
    template: str,
    number_val: Any = None,
    option_value: str | None = None,
    yaml_mode: bool = False,
) -> dict[str, Any]:
    """Fill {number} / {option} placeholders of a JSON service data template."""

    def fill(value: Any) -> Any:
        if isinstance(value, dict):
            return {k: fill(v) for k, v in value.items()}
        if isinstance(value, list):
            return [fill(v) for v in value]
        if value == "{number}":
            if yaml_mode:
                return "{{ trigger.slots.value }}"
            return number_val if number_val is not None else 0
        if value == "{option}":
            return option_value if option_value is not None else ""
        if isinstance(value, str):
            if "{number}" in value:
                value = value.replace(
                    "{number}",
                    "{{ trigger.slots.value }}" if yaml_mode else str(number_val if number_val is not None else 0),
                )
            if "{option}" in value:
                value = value.replace("{option}", option_value or "")
        return value

    try:
        data = json.loads(template or "{}")
    except (json.JSONDecodeError, TypeError):
        return {}
    if not isinstance(data, dict):
        return {}
    return fill(data)


@dataclass(slots=True)
class PhraseEntry:
    """Single compiled phrase entry pointing directly to a Home Assistant service or sensor."""

    key: str
    phrase: str
    action_id: str
    action_name: str
    entity_id: str
    entity_friendly_name: str
    spoken_label: str
    domain: str
    service: str
    service_data_template: str
    response_template: str
    intent_type: str
    requires_number: bool
    entity_ids: list[str] = field(default_factory=list)
    option_value: str | None = None
    option_label: str = ""
    group_action: str = ""
    source: str = "entity"  # entity | group | attribute
    created_at: int = 0


def _record_time(rec: dict[str, Any]) -> int:
    """createdAt of a workspace record (ms), or the timestamp in an "ent-<ms>" style id."""
    value = rec.get("createdAt")
    if isinstance(value, (int, float)) and value > 0:
        return int(value)
    m = re.search(r"-(\d{10,})", str(rec.get("id") or ""))
    return int(m.group(1)) if m else 0


def _search_words(text: str) -> list[str]:
    return [w for w in re.split(r"[\s._:/,()-]+", normalize_text(text, True)) if w]


def _token_matches(token: str, words: list[str]) -> bool:
    """Substring of a word, or the same stem (shared start of 4+ letters, e.g. natasi ~ natasha)."""
    for word in words:
        if token in word:
            return True
        if len(token) >= 4 and len(word) >= 4:
            n = 0
            for a, b in zip(token, word):
                if a != b:
                    break
                n += 1
            if n >= 4 and n >= len(token) - 2:
                return True
    return False


def blocked_phrase_keys(workspace: dict[str, Any], fold: bool) -> set[tuple[str, str]]:
    """(normalized phrase, entity id) pairs from workspace["blockedPhrases"]."""
    out: set[tuple[str, str]] = set()
    for item in workspace.get("blockedPhrases") or []:
        if not isinstance(item, dict):
            continue
        key = normalize_text(str(item.get("key") or item.get("phrase") or ""), fold)
        eid = str(item.get("entityId") or "").strip()
        if key and eid:
            out.add((key, eid))
    return out


COMBINATION_SORTS = ("phrase_asc", "phrase_desc", "entity", "action", "type", "newest", "oldest")


class LexiconEngine:
    """In-memory O(1) voice command engine supporting Active controls and Passive sensors."""

    def __init__(self, workspace: dict[str, Any]) -> None:
        self.workspace: dict[str, Any] = workspace
        self.phrases: list[PhraseEntry] = []
        self.exact_map: dict[str, PhraseEntry] = {}
        self.number_map: dict[str, PhraseEntry] = {}
        self.collisions: list[dict[str, Any]] = []
        self.blocked: list[PhraseEntry] = []
        self.phrase_count: int = 0
        self.build_time_ms: float = 0.0
        self.rebuild(workspace)

    def rebuild(self, workspace: dict[str, Any]) -> None:
        """Compile all Active (action + entity) and Passive (direct sensor) combinations."""
        t0 = time.perf_counter()
        self.workspace = workspace
        settings = workspace.get("settings", {})
        fold = bool(settings.get("foldDiacritics", True))
        word_orders = set(
            settings.get(
                "wordOrders",
                [
                    "{action} {entity}",
                    "{entity} {action}",
                    "{action} {entity} {area}",
                    "{action} {area} {entity}",
                    "{area} {action} {entity}",
                ],
            )
        )

        area_map = {a["id"]: a for a in workspace.get("areas", [])}
        entities = [e for e in workspace.get("entities", []) if e.get("enabled", True)]
        actions = [a for a in workspace.get("actions", []) if a.get("enabled", True)]

        phrases: list[PhraseEntry] = []
        exact_map: dict[str, PhraseEntry] = {}
        number_map: dict[str, PhraseEntry] = {}
        collision_buckets: dict[str, list[dict[str, str]]] = {}
        seen_tokens: set[str] = set()
        # Phrases the user marked as nonsensical in Combinations: (normalized key, entity id).
        blocked_keys = blocked_phrase_keys(workspace, fold)
        blocked: list[PhraseEntry] = []

        def register(
            raw_phrase: str,
            action: dict[str, Any] | None,
            entity: dict[str, Any],
            option: tuple[str, str] | None = None,
        ) -> None:
            clean = re.sub(r"\s+", " ", raw_phrase).strip()
            if not clean:
                return
            key = normalize_text(clean, fold)
            if not key:
                return

            is_direct = entity.get("mode") == "direct"
            is_passive = entity.get("mode") == "passive"
            raw_prefix = (
                entity["entityId"].split(".", 1)[0]
                if "." in entity["entityId"]
                else entity.get("domain", "custom")
            )
            action_id = (
                action["id"]
                if action
                else ("direct-custom" if is_direct else "passive-direct")
            )
            if action:
                service = resolve_call_service(action) or "sensor.read"
            elif is_direct:
                service = (entity.get("directService") or "").strip() or _default_direct_service(
                    raw_prefix
                )
            else:
                service = "sensor.read"
            intent_type = (
                "query"
                if (is_passive or (not is_direct and (action or {}).get("intentType") == "query"))
                else "service"
            )
            req_num = bool((action or {}).get("requiresNumber", False))

            opt_value = option[0] if option else None
            token = (
                f"{'N' if req_num else 'E'}:{key}|{entity['entityId']}|{service}|{opt_value or ''}"
            )
            if token in seen_tokens:
                return
            seen_tokens.add(token)

            entry = PhraseEntry(
                key=key,
                phrase=clean,
                action_id=action_id,
                action_name=(action or {}).get(
                    "name", "Direct Command" if is_direct else "Passive Sensor"
                ),
                entity_id=entity["entityId"],
                entity_friendly_name=entity.get("friendlyName", entity["entityId"]),
                spoken_label=entity.get("spokenLabel")
                or entity.get("friendlyName", entity["entityId"]),
                domain=entity.get("domain", "custom"),
                service=service,
                service_data_template=(action or {}).get("serviceDataTemplate", "{}"),
                response_template=_resolve_response_template(entity, action),
                intent_type=intent_type,
                requires_number=req_num,
                entity_ids=[entity["entityId"]],
                option_value=opt_value,
                option_label=option[1] if option else "",
                source=entity.get("_source", "entity"),
                created_at=_record_time(entity),
            )
            if (key, entry.entity_id) in blocked_keys:
                blocked.append(entry)
                return
            phrases.append(entry)

            target = number_map if req_num else exact_map
            existing = target.get(key)
            if existing is None:
                target[key] = entry
            elif (
                existing.entity_id != entry.entity_id
                or existing.service != entry.service
                or existing.option_value != entry.option_value
            ):
                bucket = collision_buckets.setdefault(
                    key,
                    [{"entityId": existing.entity_id, "service": existing.service}],
                )
                collision_item = {"entityId": entry.entity_id, "service": entry.service}
                if entry.option_value is not None:
                    collision_item["option"] = entry.option_value
                if collision_item not in bucket:
                    bucket.append(collision_item)

        for entity in entities:
            area = area_map.get(entity.get("areaId")) if entity.get("areaId") else None
            area_forms = [
                f.strip() for f in (area.get("forms", []) if area else []) if f.strip()
            ]
            noun_forms = [f.strip() for f in entity.get("forms", []) if f.strip()]
            standalone_forms = [
                f.strip() for f in entity.get("standaloneForms", []) if f.strip()
            ]
            domain = entity.get("domain", "custom")
            is_direct = entity.get("mode") == "direct"
            is_passive = entity.get("mode") == "passive"
            # Passive entity: its own phrases are often whole questions already
            # ("aká je teplota vonku"), so query verbs are not put in front of those.
            q_verbs: set[str] = set()
            q_heads: set[str] = set()
            if is_passive:
                if entity.get("queryPrefixes", True) is False:
                    q_verbs = {"*"}
                else:
                    for qa in actions:
                        if qa.get("intentType") == "query" and domain in qa.get("domains", []):
                            for v in qa.get("phrases", []):
                                nv = normalize_text(v, fold)
                                if nv:
                                    q_verbs.add(nv)
                                    q_heads.add(nv.split(" ", 1)[0])

            def is_question(form: str) -> bool:
                if "*" in q_verbs:
                    return True
                nf = normalize_text(form, fold)
                if not nf:
                    return False
                if nf.split(" ", 1)[0] in q_heads:
                    return True
                padded = f" {nf} "
                return any(f" {v} " in padded for v in q_verbs)

            if is_direct:
                for standalone in standalone_forms:
                    register(standalone, None, entity)
                for noun in noun_forms:
                    register(noun, None, entity)
                continue

            if is_passive:
                for standalone in standalone_forms:
                    register(standalone, None, entity)
                for noun in noun_forms:
                    if area_forms:
                        for af in area_forms:
                            register(f"{noun} {af}", None, entity)
                    else:
                        register(noun, None, entity)

            for action in actions:
                if domain not in action.get("domains", []):
                    continue
                if is_passive and action.get("intentType") != "query":
                    continue
                if not is_passive and action.get("intentType") == "query":
                    continue

                if action.get("slotType") == "option":
                    if is_passive:
                        continue
                    options = effective_options(entity, action)
                    targets = list(standalone_forms) + list(noun_forms)
                    for verb in action.get("phrases", []):
                        clean_verb = verb.strip()
                        if not clean_verb:
                            continue
                        for opt in options:
                            opt_val = str(opt.get("value")).strip()
                            for op in _option_phrases(opt):
                                slot = (opt_val, op)
                                for tgt in targets:
                                    register(f"{clean_verb} {tgt} {op}", action, entity, slot)
                                    register(f"{clean_verb} {op} {tgt}", action, entity, slot)
                                for noun in noun_forms:
                                    for area_form in area_forms:
                                        register(
                                            f"{clean_verb} {noun} {area_form} {op}",
                                            action, entity, slot,
                                        )
                                        register(
                                            f"{clean_verb} {op} {noun} {area_form}",
                                            action, entity, slot,
                                        )
                                        register(
                                            f"{area_form} {clean_verb} {noun} {op}",
                                            action, entity, slot,
                                        )
                    continue

                if is_passive and q_verbs:
                    p_standalone = [f for f in standalone_forms if not is_question(f)]
                    p_nouns = [f for f in noun_forms if not is_question(f)]
                else:
                    p_standalone, p_nouns = standalone_forms, noun_forms

                for verb in action.get("phrases", []):
                    clean_verb = verb.strip()
                    if not clean_verb:
                        continue

                    for standalone in p_standalone:
                        if "{action} {entity}" in word_orders:
                            register(f"{clean_verb} {standalone}", action, entity)
                        if not is_passive and "{entity} {action}" in word_orders:
                            register(f"{standalone} {clean_verb}", action, entity)

                    if area_forms and p_nouns:
                        for noun in p_nouns:
                            for area_form in area_forms:
                                if "{action} {entity} {area}" in word_orders:
                                    register(
                                        f"{clean_verb} {noun} {area_form}", action, entity
                                    )
                                if "{action} {area} {entity}" in word_orders:
                                    register(
                                        f"{clean_verb} {area_form} {noun}", action, entity
                                    )
                                if "{area} {action} {entity}" in word_orders:
                                    register(
                                        f"{area_form} {clean_verb} {noun}", action, entity
                                    )
                    elif not area_forms and p_nouns:
                        for noun in p_nouns:
                            if "{action} {entity}" in word_orders:
                                register(f"{clean_verb} {noun}", action, entity)
                            if not is_passive and "{entity} {action}" in word_orders:
                                register(f"{noun} {clean_verb}", action, entity)

        # Attribute commands: whole phrases per entity + a value from a list or a number.
        # Since 1.3.3 they have no own spoken name; {spoken_label} (kept for older replies and
        # error messages) falls back to the entity's name in the lexicon.
        lexicon_labels = {
            str(e.get("entityId") or ""): str(e.get("spokenLabel") or e.get("friendlyName") or "").strip()
            for e in workspace.get("entities", []) or []
        }
        for cmd in workspace.get("attributeCommands", []) or []:
            if not cmd.get("enabled", True):
                continue
            eid = str(cmd.get("entityId") or "").strip()
            call = str(cmd.get("callService") or "").strip()
            if not eid or "." not in call:
                continue
            is_number = cmd.get("slot") == "number"
            field_name = str(cmd.get("field") or "").strip()
            tpl = str(cmd.get("dataTemplate") or "").strip()
            if not tpl or tpl == "{}":
                tpl = (
                    json.dumps({field_name: "{number}" if is_number else "{option}"})
                    if field_name
                    else "{}"
                )
            spoken = (
                str(cmd.get("spokenLabel") or "").split(",")[0].strip()
                or lexicon_labels.get(eid)
                or eid
            )
            pseudo_action = {
                "id": str(cmd.get("id") or f"attr-{eid}"),
                "name": str(cmd.get("name") or field_name or call),
                "service": call,
                "callService": call,
                "serviceDataTemplate": tpl,
                "requiresNumber": is_number,
                "intentType": "service",
                "responseTemplate": str(cmd.get("responseTemplate") or ""),
            }
            pseudo_entity = {
                "entityId": eid,
                "domain": eid.split(".", 1)[0],
                "mode": "active",
                "spokenLabel": spoken,
                "friendlyName": spoken,
                "_source": "attribute",
                "createdAt": _record_time(cmd),
            }
            cmd_phrases = [
                str(p).strip() for p in (cmd.get("phrases") or []) if str(p).strip()
            ]
            if is_number:
                for phrase in cmd_phrases:
                    register(phrase.replace("{value}", " "), pseudo_action, pseudo_entity)
                continue
            for opt in cmd.get("values") or []:
                opt_val = str(opt.get("value") or "").strip()
                if not opt_val or opt.get("disabled"):
                    continue
                for op in _option_phrases(opt):
                    slot = (opt_val, op)
                    for phrase in cmd_phrases:
                        if "{value}" in phrase:
                            register(phrase.replace("{value}", op), pseudo_action, pseudo_entity, slot)
                        else:
                            register(f"{phrase} {op}", pseudo_action, pseudo_entity, slot)
                            register(f"{op} {phrase}", pseudo_action, pseudo_entity, slot)

        for grp in workspace.get("groupCommands", []):
            if not grp.get("enabled", True):
                continue
            raw_ids = [
                str(eid).strip()
                for eid in (grp.get("entityIds") or [])
                if str(eid).strip()
            ]
            entity_ids = list(dict.fromkeys(raw_ids))
            if not entity_ids:
                continue
            action = group_action(grp)
            domains = list(dict.fromkeys(eid.split(".", 1)[0] for eid in entity_ids))
            service = "+".join(domains) + "." + action
            dom = domains[0] if len(domains) == 1 else "group"
            grp_id = str(grp.get("id") or "grp")
            grp_phrases = [
                str(p).strip() for p in (grp.get("phrases") or []) if str(p).strip()
            ]
            grp_name = str(
                grp.get("name") or (grp_phrases[0] if grp_phrases else "Group Command")
            ).strip()
            reply = str(grp.get("responseTemplate") or "").strip()
            joined_ids = ", ".join(entity_ids)

            for raw_phrase in grp_phrases:
                clean = re.sub(r"\s+", " ", raw_phrase).strip()
                if not clean:
                    continue
                key = normalize_text(clean, fold)
                if not key:
                    continue
                token = f"G:{key}|{joined_ids}|{service}"
                if token in seen_tokens:
                    continue
                seen_tokens.add(token)

                entry = PhraseEntry(
                    key=key,
                    phrase=clean,
                    action_id=grp_id,
                    action_name=grp_name,
                    entity_id=joined_ids,
                    entity_friendly_name=grp_name,
                    spoken_label=grp_name,
                    domain=dom,
                    service=service,
                    service_data_template="{}",
                    response_template=reply,
                    intent_type="service",
                    requires_number=False,
                    entity_ids=entity_ids,
                    group_action=action,
                    source="group",
                    created_at=_record_time(grp),
                )
                if (key, joined_ids) in blocked_keys:
                    blocked.append(entry)
                    continue
                phrases.append(entry)

                existing = exact_map.get(key)
                if existing is None:
                    exact_map[key] = entry
                elif existing.entity_id != entry.entity_id or existing.service != entry.service:
                    bucket = collision_buckets.setdefault(
                        key,
                        [{"entityId": existing.entity_id, "service": existing.service}],
                    )
                    collision_item = {"entityId": entry.entity_id, "service": entry.service}
                    if collision_item not in bucket:
                        bucket.append(collision_item)

        self.phrases = phrases
        self.blocked = blocked
        self.exact_map = exact_map
        self.number_map = number_map
        self.phrase_count = len(phrases)
        self.collisions = [{"key": k, "targets": v} for k, v in collision_buckets.items()]
        self.build_time_ms = round((time.perf_counter() - t0) * 1000, 2)

    def list_combinations(
        self,
        query: str = "",
        sort: str = "phrase_asc",
        source: str = "all",
        only_collisions: bool = False,
        limit: int = 500,
        only_blocked: bool = False,
    ) -> dict[str, Any]:
        """Filtered, sorted page of compiled phrases for the Combinations section.

        only_blocked lists the phrases the user switched off instead of the live ones.
        """
        collision_keys = {c["key"] for c in self.collisions}
        tokens = _search_words(query)
        items: list[PhraseEntry] = []
        for p in self.blocked if only_blocked else self.phrases:
            if source != "all" and p.source != source:
                continue
            if only_collisions and p.key not in collision_keys:
                continue
            if tokens:
                words = _search_words(
                    " ".join(
                        (p.phrase, p.entity_id, p.service, p.response_template, p.option_value or "", p.option_label)
                    )
                )
                if not all(_token_matches(t, words) for t in tokens):
                    continue
            items.append(p)

        def kind(p: PhraseEntry) -> str:
            if p.intent_type == "query":
                return "3-query"
            if p.requires_number:
                return "1-number"
            return "2-option" if p.option_value else "0-exact"

        sort_keys = {
            "phrase_asc": lambda p: p.key,
            "phrase_desc": lambda p: p.key,
            "entity": lambda p: (p.entity_id, p.key),
            "action": lambda p: (p.service, p.key),
            "type": lambda p: (kind(p), p.key),
            "newest": lambda p: (-p.created_at, p.key),
            "oldest": lambda p: (p.created_at, p.key),
        }
        items.sort(key=sort_keys.get(sort, sort_keys["phrase_asc"]), reverse=sort == "phrase_desc")
        limit = max(1, min(int(limit), 5000))
        return {
            "total": self.phrase_count,
            "blocked_count": len(self.blocked),
            "matched": len(items),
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
                    "source": p.source,
                    "type": kind(p)[2:],
                    "created_at": p.created_at,
                    "collision": p.key in collision_keys and not only_blocked,
                    "blocked": only_blocked,
                }
                for p in items[:limit]
            ],
            "collisions": self.collisions[:50],
        }

    def render_automations_yaml(self) -> str:
        """Render native Home Assistant trigger:conversation automations YAML."""
        groups: dict[str, dict[str, Any]] = {}
        for item in self.phrases:
            gkey = (
                f"{item.entity_id}::{'passive' if item.intent_type == 'query' else item.service}"
                f"::{'num' if item.requires_number else 'exact'}::{item.action_id}"
                f"::{item.option_value or ''}"
            )
            grp = groups.setdefault(
                gkey,
                {
                    "entity_id": item.entity_id,
                    "entity_ids": item.entity_ids or [item.entity_id],
                    "friendly": item.entity_friendly_name,
                    "spoken_label": item.spoken_label,
                    "service": item.service,
                    "intent_type": item.intent_type,
                    "requires_number": item.requires_number,
                    "response_template": item.response_template.replace(
                        "{option}", item.option_label
                    ),
                    "service_data_template": item.service_data_template,
                    "option_value": item.option_value,
                    "action_id": item.action_id,
                    "group_action": item.group_action,
                    "commands": [],
                },
            )
            cmd = f"{item.phrase} {{value}}" if item.requires_number else item.phrase
            if cmd not in grp["commands"]:
                grp["commands"].append(cmd)

        lines = [
            "# Auto-generated by LexiAssist",
            "# Include in configuration.yaml: automation lexi_assist: !include lexi_assist_automations.yaml",
            "",
        ]
        for grp in groups.values():
            suffix = grp["service"]
            if grp.get("option_value"):
                suffix += f"_{grp['action_id']}_{grp['option_value']}"
            elif grp["requires_number"]:
                suffix += f"_{grp['action_id']}"
            raw_id = re.sub(
                r"[^a-z0-9]+", "_", f"lexi_assist_{grp['entity_id']}_{suffix}".lower()
            ).strip("_")
            alias = f"LexiAssist: {grp['entity_id']} ({'Passive Reply' if grp['intent_type'] == 'query' else grp['service']})"
            if grp.get("group_action"):
                raw_id = re.sub(
                    r"[^a-z0-9]+", "_", f"lexi_assist_group_{grp['action_id']}".lower()
                ).strip("_")
                alias = f"LexiAssist group: {grp['friendly']} ({grp['group_action']})"
            if grp.get("option_value"):
                alias += f" = {grp['option_value']}"
            alias = alias.replace('"', '\\"')
            lines.append(f'- id: "{raw_id}"')
            lines.append(f'  alias: "{alias}"')
            lines.append("  mode: parallel")
            lines.append("  triggers:")
            lines.append("    - trigger: conversation")
            lines.append("      command:")
            for cmd in grp["commands"]:
                escaped = cmd.replace('"', '\\"')
                lines.append(f'        - "{escaped}"')
            lines.append("  actions:")
            if grp["intent_type"] == "query":
                reply = (
                    grp["response_template"]
                    .replace("{spoken_label}", grp["spoken_label"])
                    .replace("{state}", f"{{{{ states('{grp['entity_id']}') }}}}")
                    .replace('"', '\\"')
                )
                lines.append(f'    - set_conversation_response: "{reply}"')
            elif grp.get("group_action"):
                for call in group_service_calls(grp["group_action"], grp["entity_ids"]):
                    lines.append(f"    - action: {call['domain']}.{call['service']}")
                    lines.append("      target:")
                    ids = call["target"]["entity_id"]
                    if isinstance(ids, list):
                        lines.append("        entity_id:")
                        for eid in ids:
                            lines.append(f"          - {eid}")
                    else:
                        lines.append(f"        entity_id: {ids}")
                reply = grp["response_template"].replace('"', '\\"')
                lines.append(f'    - set_conversation_response: "{reply}"')
            else:
                lines.append(f"    - action: {grp['service']}")
                lines.append("      target:")
                eids = grp.get("entity_ids") or [grp["entity_id"]]
                if len(eids) > 1:
                    lines.append("        entity_id:")
                    for eid in eids:
                        lines.append(f"          - {eid}")
                else:
                    lines.append(f"        entity_id: {eids[0]}")
                data = render_service_data(
                    grp.get("service_data_template") or "{}",
                    option_value=grp.get("option_value"),
                    yaml_mode=True,
                )
                if data:
                    lines.append("      data:")
                    for d_key, d_val in data.items():
                        lines.append(f"        {d_key}: {json.dumps(d_val, ensure_ascii=False)}")
                reply = (
                    grp["response_template"]
                    .replace("{spoken_label}", grp["spoken_label"])
                    .replace("{number}", "{{ trigger.slots.value }}")
                    .replace('"', '\\"')
                )
                lines.append(f'    - set_conversation_response: "{reply}"')
            lines.append("")
        return "\n".join(lines)

    def _build_service_calls(
        self, entry: PhraseEntry, number_val: float | int | None
    ) -> list[dict[str, Any]]:
        """All service calls of a match: one per domain for group commands, else one."""
        if entry.intent_type == "query":
            return []
        if entry.group_action:
            return group_service_calls(entry.group_action, entry.entity_ids)
        payload = self._build_service_payload(entry, number_val)
        return [payload] if payload else []

    def _build_service_payload(
        self, entry: PhraseEntry, number_val: float | int | None
    ) -> dict[str, Any] | None:
        if entry.intent_type == "query":
            return None
        if entry.group_action:
            calls = group_service_calls(entry.group_action, entry.entity_ids)
            return calls[0] if calls else None
        svc_domain, svc_name = (
            entry.service.split(".", 1)
            if "." in entry.service
            else (entry.domain, entry.service)
        )
        data = render_service_data(
            entry.service_data_template or "{}", number_val, entry.option_value
        )
        target_entity_id: str | list[str] = (
            entry.entity_ids
            if len(entry.entity_ids) > 1
            else (entry.entity_ids[0] if entry.entity_ids else entry.entity_id)
        )
        return {
            "domain": svc_domain,
            "service": svc_name,
            "target": {"entity_id": target_entity_id},
            "data": data,
        }

    def match(self, raw_text: str) -> dict[str, Any]:
        """Match spoken input in <1ms using O(1) lookup, numeric slot extraction, and optional fuzzy fallback."""
        t0 = time.perf_counter()
        settings = self.workspace.get("settings", {})
        fold = bool(settings.get("foldDiacritics", True))
        fillers = settings.get("fillerWords", [])
        enable_fuzzy = bool(settings.get("enableFuzzyFallback", True))
        fuzzy_threshold = float(settings.get("fuzzyThreshold", 0.85))

        normalized = normalize_text(raw_text, fold)
        if not normalized:
            return {"matched": False, "match_type": "fallback", "latency_ms": 0.0}

        if hit := self.exact_map.get(normalized):
            return self._result(hit, "exact", 1.0, None, normalized, t0)

        stripped = strip_fillers(normalized, fillers, fold)
        if stripped and stripped != normalized:
            if hit := self.exact_map.get(stripped):
                return self._result(hit, "filler_stripped", 0.99, None, stripped, t0)

        all_suffixes = [
            s
            for a in self.workspace.get("actions", [])
            for s in a.get("numberSuffixes", [])
        ] + [
            s
            for c in self.workspace.get("attributeCommands", []) or []
            for s in c.get("numberSuffixes", []) or []
        ]
        num_val, num_stripped = extract_numeric_slot(
            stripped or normalized, all_suffixes, fold
        )
        if num_val is not None:
            cleaned_num = strip_fillers(num_stripped, fillers, fold)
            hit = self.number_map.get(num_stripped) or self.number_map.get(cleaned_num)
            if not hit and stripped != normalized:
                # The stored phrase may itself contain a filler word ("nastav jas na"):
                # try again on the unstripped input.
                raw_val, raw_stripped = extract_numeric_slot(normalized, all_suffixes, fold)
                if raw_val is not None and (hit := self.number_map.get(raw_stripped)):
                    num_val, cleaned_num = raw_val, raw_stripped
            if hit:
                return self._result(
                    hit, "number_slot", 0.98, num_val, cleaned_num or num_stripped, t0
                )

        if enable_fuzzy:
            query = (
                strip_fillers(num_stripped, fillers, fold)
                if num_val is not None
                else (stripped or normalized)
            )
            pool = self.number_map if num_val is not None else self.exact_map
            best_score = 0.0
            best_entry: PhraseEntry | None = None
            q_len = len(query)
            max_diff = max(6, int(q_len * 0.35))
            # The query is the cached second sequence; real_quick_ratio() and quick_ratio()
            # are cheap upper bounds of ratio(), so keys that cannot beat the threshold or
            # the best score so far are skipped without the expensive comparison.
            matcher = SequenceMatcher(None, autojunk=False)
            matcher.set_seq2(query)
            for key, entry in pool.items():
                if abs(len(key) - q_len) > max_diff:
                    continue
                matcher.set_seq1(key)
                bound = matcher.real_quick_ratio()
                if bound < fuzzy_threshold or bound <= best_score:
                    continue
                bound = matcher.quick_ratio()
                if bound < fuzzy_threshold or bound <= best_score:
                    continue
                score = matcher.ratio()
                if score > best_score:
                    best_score = score
                    best_entry = entry

            if best_entry is not None and best_score >= fuzzy_threshold:
                return self._result(
                    best_entry, "fuzzy", round(best_score, 3), num_val, query, t0
                )

        return {
            "matched": False,
            "match_type": "fallback",
            "confidence": 0.0,
            "normalized_input": stripped or normalized,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 3),
        }

    def _result(
        self,
        entry: PhraseEntry,
        match_type: str,
        confidence: float,
        number_val: float | int | None,
        normalized_input: str,
        t0: float,
    ) -> dict[str, Any]:
        return {
            "matched": True,
            "match_type": match_type,
            "confidence": confidence,
            "normalized_input": normalized_input,
            "extracted_number": number_val,
            "entry": {
                "phrase": entry.phrase,
                "entity_id": entry.entity_id,
                "entity_ids": entry.entity_ids,
                "spoken_label": entry.spoken_label,
                "action_name": entry.action_name,
                "intent_type": entry.intent_type,
                "response_template": entry.response_template.replace(
                    "{option}", entry.option_label
                ),
                "option_value": entry.option_value,
                "option_label": entry.option_label,
            },
            "service_call": self._build_service_payload(entry, number_val),
            "service_calls": self._build_service_calls(entry, number_val),
            "latency_ms": round((time.perf_counter() - t0) * 1000, 3),
        }
