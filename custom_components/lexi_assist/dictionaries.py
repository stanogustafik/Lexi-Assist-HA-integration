"""Several named dictionaries (lexicons), one active dictionary per language.

Pure Python (no Home Assistant imports) so the sandbox runs the same code.
The first dictionary keeps the id "main" and the storage key of LexiAssist <= 1.3,
so existing installations need no data migration and a downgrade keeps working.
"""

from __future__ import annotations

import copy
import re
import time
import unicodedata
import uuid
from typing import Any, Callable

from .language_presets import apply_language_pack_to_workspace, build_initial_workspace
from .lexicon_engine import LexiconEngine, migrate_workspace

MAIN_ID = "main"
LIBRARY_VERSION = 1

DEFAULT_NAMES = {
    "sk": "Môj slovník",
    "cs": "Můj slovník",
    "pl": "Mój słownik",
    "de": "Mein Wörterbuch",
    "nl": "Mijn woordenboek",
    "it": "Il mio dizionario",
    "fr": "Mon dictionnaire",
    "hr": "Moj rječnik",
    "hu": "Saját szótár",
    "ru": "Мой словарь",
    "uk": "Мій словник",
}


def base_language(code: str | None) -> str:
    """'sk-SK' / 'sk_SK' -> 'sk'."""
    return (code or "").replace("_", "-").split("-", 1)[0].lower().strip()


def default_name(language: str) -> str:
    return DEFAULT_NAMES.get(base_language(language), "My dictionary")


def ensure_workspace(ws: dict[str, Any]) -> dict[str, Any]:
    ws.setdefault("settings", {})
    for key in ("areas", "entities", "actions", "groupCommands", "attributeCommands", "blockedPhrases"):
        ws.setdefault(key, [])
    return ws


# ---------- entity references (1.4.0b3) ----------
RENAME_LOG_LIMIT = 100


def norm_entity_id(eid: Any) -> str:
    return str(eid or "").strip().lower()


def _merge_forms(target: dict[str, Any], src: dict[str, Any]) -> None:
    for key in ("standaloneForms", "forms"):
        have = {str(x).strip().lower() for x in target.get(key) or []}
        for f in src.get(key) or []:
            if str(f).strip().lower() not in have:
                target.setdefault(key, []).append(f)
                have.add(str(f).strip().lower())


def rename_in_workspace(ws: dict[str, Any], old: str, new: str) -> bool:
    """Point every reference of entity `old` at `new`. An entity item that already exists for `new`
    keeps its settings and gets the phrases of the renamed one."""
    old, new = norm_entity_id(old), norm_entity_id(new)
    if not old or not new or old == new:
        return False
    changed = False
    ents = ws.get("entities") or []
    target = next((e for e in ents if norm_entity_id(e.get("entityId")) == new), None)
    keep: list[dict[str, Any]] = []
    for e in ents:
        if norm_entity_id(e.get("entityId")) == old:
            changed = True
            if target is not None:
                _merge_forms(target, e)
                continue
            e["entityId"] = new
            e["domain"] = new.split(".")[0]
        keep.append(e)
    ws["entities"] = keep
    for g in ws.get("groupCommands") or []:
        ids = [norm_entity_id(x) for x in g.get("entityIds") or []]
        if old in ids:
            out: list[str] = []
            for x in ids:
                x = new if x == old else x
                if x not in out:
                    out.append(x)
            g["entityIds"] = out
            changed = True
    for c in ws.get("attributeCommands") or []:
        if norm_entity_id(c.get("entityId")) == old:
            c["entityId"] = new
            changed = True
    for b in ws.get("blockedPhrases") or []:
        if isinstance(b, dict) and norm_entity_id(b.get("entityId")) == old:
            b["entityId"] = new
            changed = True
    return changed


def remove_from_workspace(ws: dict[str, Any], eid: str) -> bool:
    """Remove entity `eid` from entities, group targets, attribute commands and switched-off phrases."""
    eid = norm_entity_id(eid)
    before = (
        len(ws.get("entities") or []),
        sum(len(g.get("entityIds") or []) for g in ws.get("groupCommands") or []),
        len(ws.get("attributeCommands") or []),
        len(ws.get("blockedPhrases") or []),
    )
    ws["entities"] = [e for e in ws.get("entities") or [] if norm_entity_id(e.get("entityId")) != eid]
    for g in ws.get("groupCommands") or []:
        g["entityIds"] = [x for x in g.get("entityIds") or [] if norm_entity_id(x) != eid]
    ws["attributeCommands"] = [c for c in ws.get("attributeCommands") or [] if norm_entity_id(c.get("entityId")) != eid]
    ws["blockedPhrases"] = [
        b for b in ws.get("blockedPhrases") or [] if not (isinstance(b, dict) and norm_entity_id(b.get("entityId")) == eid)
    ]
    after = (
        len(ws["entities"]),
        sum(len(g.get("entityIds") or []) for g in ws.get("groupCommands") or []),
        len(ws["attributeCommands"]),
        len(ws["blockedPhrases"]),
    )
    return before != after


class DictionaryLibrary:
    """Holds every dictionary, its compiled engine (lazily) and the library metadata.

    Callers persist what `take_dirty()` reports after each change.
    """

    def __init__(
        self,
        meta: dict[str, Any] | None,
        workspaces: dict[str, dict[str, Any]],
        engine_factory: Callable[[dict[str, Any]], LexiconEngine] = LexiconEngine,
    ) -> None:
        self._factory = engine_factory
        self.workspaces: dict[str, dict[str, Any]] = {
            k: ensure_workspace(v) for k, v in workspaces.items() if isinstance(v, dict)
        }
        self.engines: dict[str, LexiconEngine] = {}
        self._dirty_ws: set[str] = set()
        self._removed: set[str] = set()
        self._meta_dirty = False
        self.meta = self._normalize_meta(meta)

    # ---------- metadata ----------
    def _normalize_meta(self, meta: dict[str, Any] | None) -> dict[str, Any]:
        meta = copy.deepcopy(meta) if isinstance(meta, dict) else {}
        if not meta:
            self._meta_dirty = True
        meta.setdefault("version", LIBRARY_VERSION)
        meta.setdefault("ignoredLanguages", [])
        meta.setdefault("ignoredMissing", [])
        meta.setdefault("renameSeq", 0)
        meta.setdefault("renameLog", [])
        meta.setdefault("renameNoticeSeq", 0)
        meta.setdefault("shared", {})
        dicts = [d for d in meta.get("dictionaries", []) if isinstance(d, dict) and d.get("id") in self.workspaces]
        known = {d["id"] for d in dicts}
        # Workspaces without metadata (first start of 1.4, or a lost library file).
        for wid in self.workspaces:
            if wid not in known:
                lang = base_language(self.workspaces[wid].get("settings", {}).get("languageCode")) or "custom"
                dicts.append(
                    {
                        "id": wid,
                        "name": default_name(lang),
                        "language": lang,
                        "active": not any(x.get("active") and x.get("language") == lang for x in dicts),
                        "createdAt": int(time.time()),
                    }
                )
                self._meta_dirty = True
        dicts.sort(key=lambda d: d["id"] != MAIN_ID)
        meta["dictionaries"] = dicts
        if meta.get("editingId") not in self.workspaces and dicts:
            meta["editingId"] = dicts[0]["id"]
            self._meta_dirty = True
        if "fallbackAgentId" not in meta["shared"]:
            first = self.workspaces.get(meta.get("editingId") or "", {})
            meta["shared"]["fallbackAgentId"] = first.get("settings", {}).get("fallbackAgentId", "")
            self._meta_dirty = True
        self.meta = meta
        self._enforce_one_active()
        return meta

    def _enforce_one_active(self, keep: str | None = None) -> None:
        seen: dict[str, str] = {}
        order = sorted(
            self.meta_list(), key=lambda d: d["id"] != keep
        )
        for d in order:
            if not d.get("active"):
                continue
            lang = d.get("language")
            if lang in seen:
                d["active"] = False
                self._meta_dirty = True
            else:
                seen[lang] = d["id"]

    def meta_list(self) -> list[dict[str, Any]]:
        return self.meta.get("dictionaries", [])

    def info(self, did: str) -> dict[str, Any] | None:
        return next((d for d in self.meta_list() if d["id"] == did), None)

    @property
    def editing_id(self) -> str:
        return self.meta.get("editingId") or MAIN_ID

    @property
    def fallback_agent_id(self) -> str:
        return str(self.meta.get("shared", {}).get("fallbackAgentId") or "")

    # ---------- engines ----------
    def workspace(self, did: str | None = None) -> dict[str, Any]:
        ws = self.workspaces[did or self.editing_id]
        # Shared settings live in the library; every dictionary shows the same values.
        ws["settings"]["fallbackAgentId"] = self.fallback_agent_id
        return ws

    def engine(self, did: str | None = None) -> LexiconEngine:
        did = did or self.editing_id
        eng = self.engines.get(did)
        if eng is None:
            eng = self._factory(self.workspace(did))
            self.engines[did] = eng
        return eng

    def active_ids(self) -> list[str]:
        return [d["id"] for d in self.meta_list() if d.get("active")]

    def engine_for_language(self, language: str | None) -> tuple[str | None, LexiconEngine | None]:
        """Active dictionary for a spoken language.

        With a single active dictionary it answers every language, as LexiAssist <= 1.3 did.
        """
        active = self.active_ids()
        lang = base_language(language)
        for did in active:
            if self.info(did).get("language") == lang:
                return did, self.engine(did)
        if len(active) == 1:
            return active[0], self.engine(active[0])
        return None, None

    # ---------- dirty tracking ----------
    def _touch(self, did: str | None = None) -> None:
        self._meta_dirty = True
        if did:
            self._dirty_ws.add(did)

    def mark_changed(self, did: str) -> None:
        """A workspace was changed outside save() (e.g. migrated on load)."""
        self._touch(did)

    def take_dirty(self) -> tuple[bool, set[str], set[str]]:
        """(meta changed, dictionary ids to save, dictionary ids to delete)."""
        out = (self._meta_dirty, set(self._dirty_ws), set(self._removed))
        self._meta_dirty = False
        self._dirty_ws.clear()
        self._removed.clear()
        return out

    # ---------- operations ----------
    def list(self) -> list[dict[str, Any]]:
        out = []
        for d in self.meta_list():
            ws = self.workspaces.get(d["id"], {})
            eng = self.engines.get(d["id"])
            out.append(
                {
                    **d,
                    "editing": d["id"] == self.editing_id,
                    "entityCount": len(ws.get("entities", [])),
                    "groupCount": len(ws.get("groupCommands", [])),
                    "attributeCount": len(ws.get("attributeCommands", [])),
                    "phraseCount": eng.phrase_count if eng else None,
                    "languageName": ws.get("settings", {}).get("languageName", ""),
                }
            )
        return out

    def _new_id(self, name: str) -> str:
        folded = "".join(
            ch for ch in unicodedata.normalize("NFD", name.lower()) if unicodedata.category(ch) != "Mn"
        )
        slug = re.sub(r"[^a-z0-9]+", "_", folded).strip("_")[:24] or "dict"
        return f"{slug}_{uuid.uuid4().hex[:6]}"

    def _unique_name(self, name: str) -> str:
        names = {d["name"] for d in self.meta_list()}
        name = (name or "").strip() or "Slovník"
        if name not in names:
            return name
        i = 2
        while f"{name} ({i})" in names:
            i += 1
        return f"{name} ({i})"

    def create(
        self,
        name: str,
        language: str,
        mode: str = "pack",
        source_id: str | None = None,
        workspace: dict[str, Any] | None = None,
        activate: bool | None = None,
    ) -> str:
        """mode: pack (starter pack of `language`), empty, duplicate (of source_id), import (workspace)."""
        lang = base_language(language) or "custom"
        if mode == "duplicate":
            src = self.workspaces[source_id or self.editing_id]
            ws = copy.deepcopy(src)
            if base_language(src.get("settings", {}).get("languageCode")) != lang:
                # Keep entities, load the other language's verbs, fillers and replies.
                ws = apply_language_pack_to_workspace(ws, lang, True)
                if ws["settings"].get("languageCode") == "custom":
                    ws["settings"]["languageCode"] = lang
        elif mode == "import":
            ws = copy.deepcopy(workspace or {})
            ensure_workspace(ws)
            migrate_workspace(ws)
            lang = base_language(ws["settings"].get("languageCode")) or lang
        else:
            ws = build_initial_workspace(lang, lang, "LexiAssist", self.fallback_agent_id)
            if mode == "empty":
                ws["actions"] = []
        ensure_workspace(ws)
        ws["settings"].setdefault("languageCode", lang)
        did = self._new_id(name)
        self.workspaces[did] = ws
        if activate is None:
            activate = not any(d.get("active") and d.get("language") == lang for d in self.meta_list())
        self.meta["dictionaries"].append(
            {
                "id": did,
                "name": self._unique_name(name or default_name(lang)),
                "language": lang,
                "active": False,
                "createdAt": int(time.time()),
            }
        )
        self._touch(did)
        if activate:
            self.set_active(did, True)
        return did

    def rename(self, did: str, name: str) -> None:
        info = self.info(did)
        if info is None:
            raise KeyError(did)
        name = (name or "").strip()
        if not name:
            raise ValueError("empty name")
        if name != info["name"]:
            info["name"] = self._unique_name(name)
            self._touch()

    def set_active(self, did: str, active: bool) -> list[str]:
        """Activate (deactivating the other dictionary of the same language) or deactivate.

        Returns the ids whose state changed.
        """
        info = self.info(did)
        if info is None:
            raise KeyError(did)
        changed = []
        if active:
            for d in self.meta_list():
                if d["id"] != did and d.get("active") and d.get("language") == info["language"]:
                    d["active"] = False
                    changed.append(d["id"])
        if bool(info.get("active")) != active:
            info["active"] = active
            changed.append(did)
        if changed:
            self._touch()
        return changed

    def open(self, did: str) -> None:
        if did not in self.workspaces:
            raise KeyError(did)
        if self.meta.get("editingId") != did:
            self.meta["editingId"] = did
            self._touch()

    def delete(self, did: str) -> None:
        if did not in self.workspaces:
            raise KeyError(did)
        if len(self.workspaces) <= 1:
            raise ValueError("last dictionary")
        self.workspaces.pop(did)
        self.engines.pop(did, None)
        self.meta["dictionaries"] = [d for d in self.meta_list() if d["id"] != did]
        if self.meta.get("editingId") == did:
            self.meta["editingId"] = self.meta_list()[0]["id"]
        self._removed.add(did)
        self._dirty_ws.discard(did)
        self._touch()

    def save(self, did: str | None, workspace: dict[str, Any], rename_seq: int | None = None) -> LexiconEngine:
        """Store the edited workspace of a dictionary and rebuild its engine.

        rename_seq: the rename counter the panel loaded the workspace with; entity renames
        recorded after it are applied, so a save from an older page does not bring back old ids.
        """
        did = did or self.editing_id
        if did not in self.workspaces:
            raise KeyError(did)
        ws = ensure_workspace(workspace)
        migrate_workspace(ws)
        if rename_seq is not None:
            for item in self.meta.get("renameLog", []):
                if item.get("seq", 0) > rename_seq:
                    rename_in_workspace(ws, item.get("old"), item.get("new"))
        self.meta["shared"]["fallbackAgentId"] = ws["settings"].get("fallbackAgentId", "") or ""
        self.workspaces[did] = ws
        info = self.info(did)
        lang = base_language(ws["settings"].get("languageCode")) or info["language"]
        if lang != info["language"]:
            info["language"] = lang
            if info.get("active"):
                self.set_active(did, True)
        eng = self.engines.get(did)
        if eng is None:
            eng = self.engine(did)
        else:
            eng.rebuild(self.workspace(did))
        self._touch(did)
        return eng

    def ignore_language(self, language: str) -> None:
        lang = base_language(language)
        if lang and lang not in self.meta["ignoredLanguages"]:
            self.meta["ignoredLanguages"].append(lang)
            self._touch()

    def language_warning(self, ha_language: str | None) -> dict[str, Any] | None:
        """Home Assistant speaks a language no active dictionary covers (e.g. switched SK -> CS)."""
        lang = base_language(ha_language)
        if not lang or lang in self.meta.get("ignoredLanguages", []):
            return None
        active_langs = {d.get("language") for d in self.meta_list() if d.get("active")}
        if lang in active_langs:
            return None
        return {
            "language": lang,
            "activeLanguages": sorted(x for x in active_langs if x),
            "candidates": [d["id"] for d in self.meta_list() if d.get("language") == lang],
        }

    # ---------- entity references (1.4.0b3) ----------
    @property
    def rename_seq(self) -> int:
        return int(self.meta.get("renameSeq") or 0)

    def references(self) -> dict[str, list[dict[str, Any]]]:
        """entity_id -> where the dictionaries use it."""
        out: dict[str, list[dict[str, Any]]] = {}

        def add(eid: Any, did: str, kind: str, name: str, rid: Any) -> None:
            eid = norm_entity_id(eid)
            if "." not in eid:
                return
            out.setdefault(eid, []).append({"dictionaryId": did, "kind": kind, "name": name or "", "id": rid})

        for d in self.meta_list():
            ws = self.workspaces.get(d["id"])
            if not ws:
                continue
            for e in ws.get("entities") or []:
                add(e.get("entityId"), d["id"], "entity", e.get("friendlyName") or ", ".join((e.get("standaloneForms") or [])[:2]), e.get("id"))
            for g in ws.get("groupCommands") or []:
                for eid in g.get("entityIds") or []:
                    add(eid, d["id"], "group", (g.get("phrases") or [g.get("name") or ""])[0], g.get("id"))
            for c in ws.get("attributeCommands") or []:
                add(c.get("entityId"), d["id"], "attribute", (c.get("phrases") or [""])[0], c.get("id"))
        return out

    def missing_entities(self, exists: Callable[[str], bool]) -> list[dict[str, Any]]:
        """Entities the dictionaries use that Home Assistant does not know (ignored ones flagged)."""
        ignored = set(self.meta.get("ignoredMissing", []))
        names = {d["id"]: d.get("name", d["id"]) for d in self.meta_list()}
        out = []
        for eid, refs in sorted(self.references().items()):
            if exists(eid):
                continue
            for r in refs:
                r["dictionaryName"] = names.get(r["dictionaryId"], r["dictionaryId"])
            out.append({"entityId": eid, "refs": refs, "ignored": eid in ignored})
        return out

    def _rebuilt(self, did: str) -> None:
        self._touch(did)
        eng = self.engines.get(did)
        if eng is not None:
            eng.rebuild(self.workspace(did))

    def rename_entity(self, old: str, new: str, automatic: bool = False) -> list[str]:
        """Rename an entity in every dictionary; returns the ids of the dictionaries changed."""
        old, new = norm_entity_id(old), norm_entity_id(new)
        if "." not in old or "." not in new or old == new:
            raise ValueError("invalid entity id")
        changed = [did for did, ws in self.workspaces.items() if rename_in_workspace(ws, old, new)]
        for did in changed:
            self._rebuilt(did)
        ign = self.meta.setdefault("ignoredMissing", [])
        if old in ign:
            ign.remove(old)
        # Logged even when nothing changed here: an open panel may still hold the old id.
        seq = self.rename_seq + 1
        self.meta["renameSeq"] = seq
        log = self.meta.setdefault("renameLog", [])
        log.append({"seq": seq, "old": old, "new": new, "at": int(time.time()), "automatic": automatic, "dictionaries": changed})
        del log[:-RENAME_LOG_LIMIT]
        self._touch()
        return changed

    def remove_entity(self, eid: str) -> list[str]:
        eid = norm_entity_id(eid)
        changed = [did for did, ws in self.workspaces.items() if remove_from_workspace(ws, eid)]
        for did in changed:
            self._rebuilt(did)
        ign = self.meta.setdefault("ignoredMissing", [])
        if eid in ign:
            ign.remove(eid)
        self._touch()
        return changed

    def ignore_missing(self, eid: str, ignore: bool = True) -> None:
        eid = norm_entity_id(eid)
        ign = self.meta.setdefault("ignoredMissing", [])
        if ignore and eid not in ign:
            ign.append(eid)
        elif not ignore and eid in ign:
            ign.remove(eid)
        self._touch()

    def rename_notices(self) -> list[dict[str, Any]]:
        """Automatic renames the user has not acknowledged yet (only those that changed something)."""
        seen = int(self.meta.get("renameNoticeSeq") or 0)
        names = {d["id"]: d.get("name", d["id"]) for d in self.meta_list()}
        return [
            {**x, "dictionaryNames": [names.get(i, i) for i in x.get("dictionaries", [])]}
            for x in self.meta.get("renameLog", [])
            if x.get("automatic") and x.get("dictionaries") and x.get("seq", 0) > seen
        ]

    def dismiss_rename_notices(self) -> None:
        self.meta["renameNoticeSeq"] = self.rename_seq
        self._touch()

    def render_automations_yaml(self) -> str:
        """Automations of every active dictionary (ids prefixed outside the main one)."""
        parts: list[str] = []
        for i, did in enumerate(self.active_ids()):
            text = self.engine(did).render_automations_yaml()
            if did != MAIN_ID:
                text = text.replace('- id: "', f'- id: "{did}_')
            if i:
                text = "\n".join(l for l in text.split("\n") if not l.startswith("# "))
            parts.append(text.rstrip("\n"))
        return "\n".join(parts) + "\n" if parts else "# Auto-generated by LexiAssist\n# No active dictionary.\n"
