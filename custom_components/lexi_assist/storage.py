"""Persistence of the dictionary library in Home Assistant's .storage folder."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import (
    AUTOMATIONS_FILENAME,
    DOMAIN,
    LEARN_STORAGE_KEY,
    LIBRARY_STORAGE_KEY,
    STORAGE_KEY,
    STORAGE_KEY_DICT_PREFIX,
    STORAGE_VERSION,
)
from .dictionaries import MAIN_ID, DictionaryLibrary
from .learning import LearnBook

_LOGGER = logging.getLogger(__name__)


def store_for(hass: HomeAssistant, did: str) -> Store:
    """The first dictionary keeps the pre-1.4 key, so nothing has to be migrated."""
    runtime = hass.data.setdefault(DOMAIN, {})
    stores: dict[str, Store] = runtime.setdefault("stores", {})
    if did not in stores:
        key = STORAGE_KEY if did == MAIN_ID else f"{STORAGE_KEY_DICT_PREFIX}{did}"
        stores[did] = Store(hass, STORAGE_VERSION, key)
    return stores[did]


def library_store(hass: HomeAssistant) -> Store:
    runtime = hass.data.setdefault(DOMAIN, {})
    if "library_store" not in runtime:
        runtime["library_store"] = Store(hass, STORAGE_VERSION, LIBRARY_STORAGE_KEY)
    return runtime["library_store"]


def get_library(hass: HomeAssistant) -> DictionaryLibrary:
    return hass.data[DOMAIN]["library"]


async def async_persist(hass: HomeAssistant, write_yaml: bool = True) -> None:
    """Save what changed in the library; optionally refresh lexi_assist_automations.yaml."""
    lib = get_library(hass)
    meta_dirty, to_save, to_remove = lib.take_dirty()
    for did in to_save:
        if did in lib.workspaces:
            await store_for(hass, did).async_save(lib.workspaces[did])
    for did in to_remove:
        await store_for(hass, did).async_remove()
        hass.data[DOMAIN].get("stores", {}).pop(did, None)
    if meta_dirty:
        await library_store(hass).async_save(lib.meta)
    if write_yaml:
        await async_write_yaml(hass)


def _write(config_dir: str, content: str) -> None:
    (Path(config_dir) / AUTOMATIONS_FILENAME).write_text(content, encoding="utf-8")


async def async_write_yaml(hass: HomeAssistant) -> None:
    content = get_library(hass).render_automations_yaml()
    await hass.async_add_executor_job(_write, hass.config.config_dir, content)


async def async_load_library(
    hass: HomeAssistant, main_factory: Any
) -> DictionaryLibrary:
    """Load the library metadata and every dictionary.

    main_factory() builds the first workspace on a fresh installation.
    """
    meta = await library_store(hass).async_load()
    ids = [d.get("id") for d in (meta or {}).get("dictionaries", []) if isinstance(d, dict)]
    workspaces: dict[str, dict] = {}
    main_ws = await store_for(hass, MAIN_ID).async_load()
    if main_ws:
        workspaces[MAIN_ID] = main_ws
    elif not meta or MAIN_ID in ids or not ids:
        workspaces[MAIN_ID] = await main_factory()
        await store_for(hass, MAIN_ID).async_save(workspaces[MAIN_ID])
    for did in ids:
        if did and did != MAIN_ID:
            ws = await store_for(hass, did).async_load()
            if ws:
                workspaces[did] = ws
            else:
                _LOGGER.warning("LexiAssist: dictionary %s has no stored data, skipped", did)
    return DictionaryLibrary(meta, workspaces)


# ---------- learning (1.4.0b5) ----------
LEARN_SAVE_DELAY = 10


def learn_store(hass: HomeAssistant) -> Store:
    runtime = hass.data.setdefault(DOMAIN, {})
    if "learn_store" not in runtime:
        runtime["learn_store"] = Store(hass, STORAGE_VERSION, LEARN_STORAGE_KEY)
    return runtime["learn_store"]


async def async_load_learnbook(hass: HomeAssistant) -> LearnBook:
    return LearnBook(await learn_store(hass).async_load())


def get_learnbook(hass: HomeAssistant) -> LearnBook:
    return hass.data[DOMAIN]["learnbook"]


def schedule_learn_save(hass: HomeAssistant) -> None:
    """Statistics change with every voice command: write at most every few seconds."""
    book = get_learnbook(hass)
    learn_store(hass).async_delay_save(book.to_dict, LEARN_SAVE_DELAY)
