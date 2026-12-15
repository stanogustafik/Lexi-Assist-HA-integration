"""Home Assistant Conversation Agent backed by the LexiAssist local phrase engine."""

from __future__ import annotations

import logging
from typing import Literal

from homeassistant.components import conversation
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import ATTR_ENTITY_ID, EVENT_CALL_SERVICE, MATCH_ALL
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import intent
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .learning import learn_reply
from .storage import schedule_learn_save

_LOGGER = logging.getLogger(__name__)


async def async_setup_entry(
    hass: HomeAssistant,
    config_entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up the LexiAssist conversation entity."""
    async_add_entities([LexiAssistConversationEntity(hass, config_entry)])


class LexiAssistConversationEntity(conversation.ConversationEntity):
    """Fast local conversation agent for inflected languages with optional AI fallback."""

    _attr_has_entity_name = True
    _attr_name = "LexiAssist"

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self._attr_unique_id = f"{entry.entry_id}_conversation"

    @property
    def supported_languages(self) -> list[str] | Literal["*"]:
        """Support every language configured in the user's lexicon."""
        return MATCH_ALL

    async def async_process(
        self, user_input: conversation.ConversationInput
    ) -> conversation.ConversationResult:
        """Process active commands and passive sensor queries locally in <1ms."""
        library = self.hass.data[DOMAIN]["library"]
        # One active dictionary per language; a single active dictionary answers every language.
        _did, engine = library.engine_for_language(user_input.language)
        if engine is None:
            # No dictionary for this language: hand the request to the AI agent.
            settings = library.workspace().get("settings", {})
            result: dict = {"matched": False}
        else:
            settings = engine.workspace.get("settings", {})
            result = engine.match(user_input.text)

        book = self.hass.data[DOMAIN].get("learnbook")
        if result.get("matched"):
            if book is not None:
                book.count("local")
                schedule_learn_save(self.hass)
            entry_info = result["entry"]
            service_call = result["service_call"]
            num_val = result.get("extracted_number")
            spoken_label = entry_info["spoken_label"]
            entity_id = entry_info["entity_id"]
            response_tpl = entry_info["response_template"]

            if entry_info["intent_type"] == "query":
                state_obj = self.hass.states.get(entity_id)
                if state_obj is None:
                    unavail_tpl = settings.get(
                        "unavailableResponse", "{spoken_label} is unavailable."
                    )
                    speech = unavail_tpl.replace("{spoken_label}", spoken_label).replace(
                        "{entity}", entity_id
                    )
                else:
                    speech = (
                        response_tpl.replace("{spoken_label}", spoken_label)
                        .replace("{state}", str(state_obj.state))
                        .replace("{entity}", entity_id)
                    )
            else:
                try:
                    # Group commands switch several domains: one call per domain.
                    for call in result.get("service_calls") or [service_call]:
                        await self.hass.services.async_call(
                            call["domain"],
                            call["service"],
                            call.get("data", {}),
                            target=call.get("target"),
                            blocking=True,
                            context=user_input.context,
                        )
                    speech = (
                        response_tpl.replace("{spoken_label}", spoken_label)
                        .replace("{number}", "" if num_val is None else str(num_val))
                        .replace("{option}", str(entry_info.get("option_label") or ""))
                        .replace("{entity}", entity_id)
                    )
                except Exception as err:  # noqa: BLE001
                    _LOGGER.error("LexiAssist service call failed: %s", err)
                    err_tpl = settings.get(
                        "errorResponse", "Could not run command for {spoken_label}."
                    )
                    speech = err_tpl.replace("{spoken_label}", spoken_label).replace(
                        "{entity}", entity_id
                    )

            response = intent.IntentResponse(language=user_input.language)
            response.async_set_speech(speech.strip())
            return conversation.ConversationResult(
                response=response,
                conversation_id=user_input.conversation_id,
            )

        # Learning mode (1.4.0b5): an unknown sentence is written down, not executed and not sent to AI.
        if book is not None and book.is_learning(user_input.device_id):
            book.record(
                user_input.text, user_input.language, "learn",
                device_id=user_input.device_id or "", dictionary_id=_did or "",
            )
            book.count("learn")
            schedule_learn_save(self.hass)
            response = intent.IntentResponse(language=user_input.language)
            response.async_set_speech(learn_reply(user_input.language))
            return conversation.ConversationResult(
                response=response,
                conversation_id=user_input.conversation_id,
            )

        fallback_agent = library.fallback_agent_id or self.entry.options.get(
            "fallback_agent_id", ""
        )
        if fallback_agent and fallback_agent != self.entity_id:
            # Watch which services the AI agent calls for this sentence (any agent: its tools run
            # Home Assistant intents with our context), so the sentence can be learned later.
            calls: list[dict] = []
            context_id = user_input.context.id if user_input.context else None

            @callback
            def _on_call(event: Event) -> None:
                ctx = event.context
                if context_id is None or (ctx.id != context_id and ctx.parent_id != context_id):
                    return
                data = event.data.get("service_data") or {}
                ids = data.get(ATTR_ENTITY_ID) or []
                calls.append(
                    {
                        "service": f"{event.data.get('domain')}.{event.data.get('service')}",
                        "entity_ids": [ids] if isinstance(ids, str) else list(ids),
                    }
                )

            unsub = self.hass.bus.async_listen(EVENT_CALL_SERVICE, _on_call)
            try:
                ai_result = await conversation.async_converse(
                    hass=self.hass,
                    text=user_input.text,
                    conversation_id=user_input.conversation_id,
                    context=user_input.context,
                    language=user_input.language,
                    agent_id=fallback_agent,
                    device_id=user_input.device_id,
                )
            finally:
                unsub()
            if book is not None:
                book.record(
                    user_input.text, user_input.language, "ai", calls=calls,
                    device_id=user_input.device_id or "", dictionary_id=_did or "",
                )
                book.count("ai")
                schedule_learn_save(self.hass)
            return ai_result

        if book is not None:
            book.record(
                user_input.text, user_input.language, "miss",
                device_id=user_input.device_id or "", dictionary_id=_did or "",
            )
            book.count("miss")
            schedule_learn_save(self.hass)

        unknown_reply = settings.get(
            "unknownResponse", "Sorry, this command is not in my lexicon."
        )
        response = intent.IntentResponse(language=user_input.language)
        response.async_set_speech(unknown_reply)
        return conversation.ConversationResult(
            response=response,
            conversation_id=user_input.conversation_id,
        )
