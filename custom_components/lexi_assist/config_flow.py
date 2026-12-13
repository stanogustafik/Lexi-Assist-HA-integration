"""Config flow for LexiAssist Voice Lexicon with auto-detected Assist language."""

from __future__ import annotations

from typing import Any
import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_ACTIVE_DICTIONARIES,
    CONF_DETECTED_LANGUAGE,
    CONF_FALLBACK_AGENT,
    CONF_LANGUAGE,
    CONF_SIDEBAR_TITLE,
    DEFAULT_SIDEBAR_TITLE,
    DOMAIN,
)
from .language_presets import async_detect_assistant_language, load_language_presets
from .storage import async_persist


class LexiAssistConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle a config flow for LexiAssist."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> config_entries.ConfigFlowResult:
        """Handle the initial step: auto-detect Assist Pipeline language and let user choose."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        detected = await async_detect_assistant_language(self.hass)

        if user_input is not None:
            entry_data = {
                **user_input,
                CONF_DETECTED_LANGUAGE: detected.get("raw_code", ""),
            }
            return self.async_create_entry(
                title=user_input.get(CONF_SIDEBAR_TITLE, DEFAULT_SIDEBAR_TITLE),
                data=entry_data,
            )

        presets = await self.hass.async_add_executor_job(load_language_presets)
        language_options = [
            selector.SelectOptionDict(value=p["code"], label=p["label"])
            for p in presets
        ]

        schema = vol.Schema(
            {
                vol.Required(
                    CONF_LANGUAGE,
                    default=detected["preset_code"],
                ): selector.SelectSelector(
                    selector.SelectSelectorConfig(
                        options=language_options,
                        mode=selector.SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Required(CONF_SIDEBAR_TITLE, default=DEFAULT_SIDEBAR_TITLE): str,
                vol.Optional(
                    CONF_FALLBACK_AGENT,
                    default="",
                ): str,
            }
        )
        return self.async_show_form(
            step_id="user",
            data_schema=schema,
            description_placeholders={
                "detected_language": f"{detected['raw_code']} ({detected['source']})",
            },
        )

    @staticmethod
    @callback
    def async_get_options_flow(
        config_entry: config_entries.ConfigEntry,
    ) -> LexiAssistOptionsFlow:
        """Create the options flow."""
        return LexiAssistOptionsFlow(config_entry)


class LexiAssistOptionsFlow(config_entries.OptionsFlow):
    """Handle LexiAssist options."""

    def __init__(self, config_entry: config_entries.ConfigEntry) -> None:
        self._entry = config_entry

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> config_entries.ConfigFlowResult:
        """Fallback AI agent and the active dictionary of each language."""
        runtime = self.hass.data.get(DOMAIN, {})
        library = runtime.get("library")
        errors: dict[str, str] = {}

        if user_input is not None:
            chosen = list(user_input.pop(CONF_ACTIVE_DICTIONARIES, []) or [])
            if library is not None:
                langs = [library.info(d)["language"] for d in chosen if library.info(d)]
                if len(langs) != len(set(langs)):
                    errors[CONF_ACTIVE_DICTIONARIES] = "one_per_language"
                else:
                    for info in library.meta_list():
                        library.set_active(info["id"], info["id"] in chosen)
                    await async_persist(self.hass)
            if not errors:
                return self.async_create_entry(title="", data=user_input)

        fields: dict[Any, Any] = {
            vol.Optional(
                CONF_FALLBACK_AGENT,
                default=self._entry.options.get(
                    CONF_FALLBACK_AGENT,
                    self._entry.data.get(CONF_FALLBACK_AGENT, ""),
                ),
            ): str,
        }
        if library is not None:
            fields[
                vol.Optional(CONF_ACTIVE_DICTIONARIES, default=library.active_ids())
            ] = selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=[
                        selector.SelectOptionDict(
                            value=d["id"], label=f"{d['name']} ({d['language']})"
                        )
                        for d in library.meta_list()
                    ],
                    multiple=True,
                    mode=selector.SelectSelectorMode.LIST,
                )
            )
        return self.async_show_form(
            step_id="init", data_schema=vol.Schema(fields), errors=errors
        )
