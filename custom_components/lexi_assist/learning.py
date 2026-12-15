"""Learning (1.4.0b5): sentences LexiAssist did not know, for the user to add to a dictionary.

Pure Python (no Home Assistant imports) so the Pyodide sandbox uses the same code.

Sources of a sentence:
- "learn": said while the learning mode was on (not executed, the user picks the entity);
- "ai":    handled by the fallback AI agent; the services it called are kept as a suggestion;
- "miss":  not understood and no AI agent is set up.
"""

from __future__ import annotations

import re
import time
import unicodedata
import uuid
from typing import Any

MAX_ITEMS = 300
MAX_NEVER = 1000
STATS_DAYS = 30
MAX_MODE_MINUTES = 240
SOURCES = ("learn", "ai", "miss")
STAT_KINDS = ("local", "ai", "learn", "miss")

# Spoken right after a sentence is recorded in the learning mode.
LEARN_REPLIES = {
    "sk": "Zapísané. Vyber entitu v paneli LexiAssist.",
    "cs": "Zapsáno. Vyber entitu v panelu LexiAssist.",
    "pl": "Zapisane. Wybierz encję w panelu LexiAssist.",
    "hr": "Zapisano. Odaberi entitet u panelu LexiAssist.",
    "de": "Notiert. Wähle die Entität im LexiAssist-Panel.",
    "nl": "Genoteerd. Kies de entiteit in het LexiAssist-paneel.",
    "fr": "C’est noté. Choisis l’entité dans le panneau LexiAssist.",
    "it": "Annotato. Scegli l’entità nel pannello LexiAssist.",
    "hu": "Feljegyeztem. Válaszd ki az entitást a LexiAssist panelen.",
    "ru": "Записано. Выберите объект в панели LexiAssist.",
    "uk": "Записано. Виберіть об'єкт у панелі LexiAssist.",
    "es": "Anotado. Elige la entidad en el panel de LexiAssist.",
    "pt": "Anotado. Escolhe a entidade no painel do LexiAssist.",
    "en": "Noted. Pick the entity in the LexiAssist panel.",
}


def base_language(code: Any) -> str:
    return re.split(r"[-_]", str(code or "").lower().strip())[0]


def learn_reply(language: Any) -> str:
    return LEARN_REPLIES.get(base_language(language), LEARN_REPLIES["en"])


def sentence_key(text: Any) -> str:
    """Same sentence regardless of case, punctuation, spaces and diacritics."""
    folded = "".join(
        ch for ch in unicodedata.normalize("NFD", str(text or "").lower()) if unicodedata.category(ch) != "Mn"
    )
    return " ".join(re.sub(r"[^\w']+", " ", folded).split())


def _day(ts: float) -> str:
    return time.strftime("%Y-%m-%d", time.localtime(ts))


def _norm_calls(calls: Any) -> list[dict[str, Any]]:
    """[{service: "light.turn_on", entity_ids: [...]}] with no duplicates; calls without entities are dropped."""
    grouped: dict[str, set[str]] = {}
    for call in calls or []:
        service = str(call.get("service") or "").strip()
        ids = call.get("entity_ids") or []
        if isinstance(ids, str):
            ids = [ids]
        ids = [str(i).strip().lower() for i in ids if isinstance(i, str) and "." in i]
        if "." not in service or not ids:
            continue
        domain, name = service.split(".", 1)
        for eid in ids:
            # homeassistant.turn_on light.x is the same as light.turn_on light.x (HA calls both)
            svc = f"{eid.split('.')[0]}.{name}" if domain == "homeassistant" else service
            grouped.setdefault(svc, set()).add(eid)
    return [{"service": svc, "entity_ids": sorted(ids)} for svc, ids in grouped.items()]


class LearnBook:
    """Queue of sentences to learn, the learning mode and usage statistics."""

    def __init__(self, data: dict[str, Any] | None = None) -> None:
        data = dict(data or {})
        self.items: list[dict[str, Any]] = list(data.get("items") or [])
        self.never: list[str] = list(data.get("never") or [])
        self.stats: dict[str, dict[str, int]] = dict(data.get("stats") or {})
        self.mode: dict[str, Any] = dict(data.get("mode") or {})
        self.seq: int = int(data.get("seq") or 0)

    # ---------- persistence ----------
    def to_dict(self) -> dict[str, Any]:
        return {"items": self.items, "never": self.never, "stats": self.stats, "mode": self.mode, "seq": self.seq}

    def _touch(self) -> None:
        self.seq += 1

    # ---------- learning mode ----------
    def mode_state(self, now: float | None = None) -> dict[str, Any]:
        now = time.time() if now is None else now
        until = float(self.mode.get("until") or 0)
        on = bool(self.mode.get("enabled")) and until > now
        return {
            "enabled": on,
            "until": until if on else 0,
            "remaining_s": int(until - now) if on else 0,
            "device_id": self.mode.get("device_id") or "",
            "device_name": self.mode.get("device_name") or "",
            "minutes": int(self.mode.get("minutes") or 30),
        }

    def set_mode(self, enabled: bool, minutes: int = 30, device_id: str = "", device_name: str = "", now: float | None = None) -> None:
        now = time.time() if now is None else now
        minutes = max(1, min(int(minutes or 30), MAX_MODE_MINUTES))
        self.mode = {
            "enabled": bool(enabled),
            "until": now + minutes * 60 if enabled else 0,
            "minutes": minutes,
            "device_id": device_id or "",
            "device_name": device_name or "",
        }
        self._touch()

    def is_learning(self, device_id: Any = None, now: float | None = None) -> bool:
        state = self.mode_state(now)
        if not state["enabled"]:
            return False
        return not state["device_id"] or state["device_id"] == (device_id or "")

    # ---------- statistics ----------
    def count(self, kind: str, now: float | None = None) -> None:
        if kind not in STAT_KINDS:
            return
        now = time.time() if now is None else now
        day = self.stats.setdefault(_day(now), {})
        day[kind] = int(day.get(kind, 0)) + 1
        if len(self.stats) > STATS_DAYS:
            for old in sorted(self.stats)[:-STATS_DAYS]:
                self.stats.pop(old, None)

    def summary(self, days: int = 7, now: float | None = None) -> dict[str, int]:
        now = time.time() if now is None else now
        keep = {_day(now - i * 86400) for i in range(days)}
        total = {k: 0 for k in STAT_KINDS}
        for day, vals in self.stats.items():
            if day in keep:
                for k in STAT_KINDS:
                    total[k] += int(vals.get(k, 0))
        total["days"] = days
        total["added"] = sum(
            1 for it in self.items if it.get("status") == "added" and float(it.get("resolved_at") or 0) >= now - days * 86400
        )
        return total

    # ---------- queue ----------
    def record(
        self,
        text: str,
        language: str,
        source: str,
        calls: Any = None,
        device_id: str = "",
        dictionary_id: str = "",
        now: float | None = None,
    ) -> dict[str, Any] | None:
        """Add a sentence (or count it again). Returns the item, or None if it is never to be offered."""
        now = time.time() if now is None else now
        key = sentence_key(text)
        if not key or source not in SOURCES or key in self.never:
            return None
        calls = _norm_calls(calls)
        # A sentence the AI only answered (no device was controlled) is a question, not a command.
        kind = "question" if source == "ai" and not calls else "command"
        item = next((it for it in self.items if it.get("key") == key and base_language(it.get("language")) == base_language(language)), None)
        if item is None:
            item = {
                "id": uuid.uuid4().hex[:10],
                "key": key,
                "text": " ".join(str(text).split()),
                "language": language or "",
                "dictionary_id": dictionary_id or "",
                "source": source,
                "kind": kind,
                "calls": calls,
                "count": 0,
                "first": now,
                "status": "open" if kind == "command" else "question",
            }
            self.items.append(item)
        else:
            if calls:
                item["calls"] = calls
                item["kind"] = "command"
            # Saying it again in the learning mode, or a new AI action, brings it back to the queue.
            if item.get("status") in ("ignored", "question", "added") and (source == "learn" or calls):
                item["status"] = "open"
            if source == "learn" or (source == "ai" and calls) or not item.get("source"):
                item["source"] = source
            if dictionary_id:
                item["dictionary_id"] = dictionary_id
        item["count"] = int(item.get("count", 0)) + 1
        item["last"] = now
        if device_id:
            item["device_id"] = device_id
        self._trim()
        self._touch()
        return item

    def _trim(self) -> None:
        if len(self.items) <= MAX_ITEMS:
            return
        # Drop the oldest finished items first, then the oldest of the rest.
        rank = {"added": 0, "question": 1, "ignored": 2, "open": 3}
        self.items.sort(key=lambda it: (rank.get(it.get("status"), 3), float(it.get("last") or 0)))
        del self.items[: len(self.items) - MAX_ITEMS]
        self.items.sort(key=lambda it: float(it.get("first") or 0))

    def get(self, item_id: str) -> dict[str, Any] | None:
        return next((it for it in self.items if it.get("id") == item_id), None)

    def resolve(self, item_id: str, action: str, info: dict[str, Any] | None = None, now: float | None = None) -> None:
        """action: added | ignore | never | reopen | delete."""
        now = time.time() if now is None else now
        item = self.get(item_id)
        if item is None:
            raise ValueError(f"Unknown item {item_id}")
        if action == "added":
            item["status"] = "added"
            item["resolved_at"] = now
            if info:
                item["added"] = {k: info[k] for k in ("entity_id", "alias", "verb", "dictionary_id", "group") if k in info}
        elif action == "ignore":
            item["status"] = "ignored"
        elif action == "reopen":
            item["status"] = "open"
        elif action == "never":
            if item["key"] not in self.never:
                self.never.append(item["key"])
                del self.never[:-MAX_NEVER]
            self.items.remove(item)
        elif action == "delete":
            self.items.remove(item)
        else:
            raise ValueError(f"Unknown action {action}")
        self._touch()

    def forget_never(self) -> None:
        self.never = []
        self._touch()

    def clear(self, status: str) -> int:
        before = len(self.items)
        self.items = [it for it in self.items if it.get("status") != status]
        if len(self.items) != before:
            self._touch()
        return before - len(self.items)

    def payload(self, now: float | None = None) -> dict[str, Any]:
        items = sorted(self.items, key=lambda it: float(it.get("last") or 0), reverse=True)
        return {
            "seq": self.seq,
            "items": items,
            "never_count": len(self.never),
            "mode": self.mode_state(now),
            "stats": self.summary(7, now),
        }
