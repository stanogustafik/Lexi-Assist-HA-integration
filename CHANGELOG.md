# Changelog

## 1.4.0b5 (beta)

### New
- **🎓 Learning mode.** Sit next to a speaker and say your commands the way you naturally would. Turn it on in the new **✨ Learned** tab, for all speakers or just one, for 15, 30, 60 or 120 minutes (it switches itself off). Sentences LexiAssist does not know are **written down instead of executed** and not sent to the AI; the speaker answers *"Noted. Pick the entity in the LexiAssist panel."* Sentences it knows keep working as usual.
- **✨ Learned tab.** Every sentence LexiAssist did not know shows up here: from learning mode, from the fallback AI agent (with what the AI actually did, e.g. `fan.turn_on → fan.ventilator_pracovna`), and sentences nobody understood. Pick the right device from the suggestions (what the AI controlled comes first, then the best name matches, including the aliases set in Home Assistant) and click **Add to dictionary**:
  - the device name you used becomes an **alias** of the entity (the entity is added to the dictionary if it is not there yet),
  - an unknown command word (*nahoď*) is added to the command, so it works for every device of that kind,
  - if the dictionary has no command for that kind of device yet, a new one is created,
  - when the AI switched several devices with one sentence, it can become a **group command**,
  - for scenes, scripts and buttons the whole sentence becomes a direct phrase.
  
  Next time the same sentence is handled locally, instantly. Items can also be skipped, sent back, deleted, or marked **never offer again**. Questions the AI only answered (no device controlled) are kept apart under *Questions for AI*.
- **Statistics:** how many commands in the last 7 days were handled locally, by the AI, recorded in learning mode or not understood, and how many sentences you have taught. They are shown in the ✨ tab (the numbers row above the tabs is hidden there).
- The ✨ tab shows how many sentences are waiting.

### Changes
- **Entity search:** the search box says *Find in this dictionary*; below the list it also shows matching Home Assistant entities that are not in the dictionary yet, each with **+ Add**. Search also matches the aliases set in Home Assistant.
- Sandbox: a simulated speaker and a simulated AI agent (choose it as the fallback agent in Settings) let you try learning mode and the ✨ tab.

## 1.4.0b4 (beta)

Includes everything from **1.3.7** (Russian, Ukrainian, Spanish and Portuguese starter packs, alphabetical language lists, plural forms of numbers, spoken name fills the aliases). The sandbox voice language list has the new languages too.

### Changes
- **Confirmations and renaming inside the panel** instead of the browser's pop-up windows: discarding unsaved changes, renaming and deleting a dictionary, removing a missing entity. **Enter** confirms, **Esc** cancels; for actions that delete something, the focus starts on **Cancel** and the confirm button is red.
- **Better name for a new dictionary.** The *Name* field is filled in for you: *New dictionary*, *Copy – My dictionary* for a copy in the same language, or *My dictionary (CS)* for a copy in another language. It follows the choice of language and starting point until you type your own name.
- **Correct plural forms** also in the dictionary list (*1 entita · 2 skupiny · 5 atribútov*) and in the removal confirmation (*1 použitie*, *2 použitia*, *5 použití*).

## 1.4.0b3 (beta)

### New
- **Entities renamed in Home Assistant are followed automatically.** When you change an entity ID in Home Assistant (Settings → Entities), LexiAssist updates it in every dictionary: entities, group command targets, attribute commands and switched-off phrases. A green note lists what was changed until you click **OK**. If the new ID is already in a dictionary, the existing item keeps its settings and gets the phrases of the renamed one. A panel left open with unsaved changes cannot bring the old ID back: saving applies the renames that happened meanwhile.
- **Entities that no longer exist are reported.** An entity used in a dictionary that Home Assistant no longer knows (deleted device, removed integration) shows an orange note in the panel, a **missing in HA** badge in the entity list and an issue in **Settings → Repairs**. **Resolve…** lists each one with where it is used and offers **Replace** (with another entity: phrases, aliases and replies stay), **Remove** (from all dictionaries) or **Ignore** (e.g. a device that comes back later; can be undone).
- The check runs after Home Assistant has started (no false alarms while integrations are still loading), after entities are added or removed, and while the panel is open.
- Sandbox: each simulated device has ✎ (rename) and 🗑 (remove) to try this out.

### Changes
- The panel shows its version next to the title.

## 1.4.0b2 (beta)

Same as 1.4.0b1 plus the fixes and improvements of the stable **1.3.6** (below):
- An entity can be in a dictionary's list only once: picking one that is already there opens the saved one; duplicates are marked.
- The lists keep their scroll position.
- Search and sorting in Group Commands, Attribute Commands and Commands.

## 1.4.0b1 (beta)

Beta release: HACS shows it only when *Show beta versions* is on for LexiAssist. The stable 1.3.x line continues.

### New
- **Several named dictionaries.** Create, duplicate, rename, delete, export and import dictionaries in the new **Dictionaries…** window (button under the panel title); the selector next to it switches the opened dictionary. Each dictionary has its own language, entities, groups, attribute commands, commands and filler words. The fallback AI agent and the panel language are shared.
- **One active dictionary per language.** A voice command is answered by the active dictionary of its language; a language without an active dictionary goes straight to the fallback AI agent. With only one active dictionary, it answers every language, as before.
- **New dictionary: language first.** You choose the language (default: your Assist language) and the start: the starter pack of that language, an empty dictionary, or a copy of the opened one. A copy into another language keeps the entities and loads that language's verbs and replies.
- **Home Assistant language changed?** When Assist speaks a language with no active dictionary (e.g. you switched from Slovak to Czech), a banner offers to activate a dictionary in that language, duplicate the opened one into it, create a new one, or ignore it.
- **Live tester in any dictionary**, active or not, without changing what answers voice commands.
- **Configure** (Settings → Devices & services → LexiAssist) lists the dictionaries; tick the active one for each language.
- Automations YAML contains the phrases of every active dictionary.

### Upgrading
- Nothing is converted: your current workspace becomes your first dictionary (named after its language, e.g. *Môj slovník*, *My dictionary*; active) and keeps its storage file, so going back to 1.3.x still works. Other dictionaries are stored in `.storage/lexi_assist_dict_*`, the list in `.storage/lexi_assist_library`.
## 1.3.7

### New
- **Starter packs for Russian, Ukrainian, Spanish and Portuguese.** Everyday verbs for lights, switches, locks, covers and sensor questions, filler words (*пожалуйста* · *будь ласка* · *por favor, el, la* · *por favor, o, a*) and voice replies. They are offered in the setup dialog and picked automatically when your Assist pipeline uses one of these languages. LexiAssist now ships 14 starter languages.
- **The spoken name fills the aliases.** While the aliases field is empty, or only repeats the spoken name, it follows what you type into **Spoken name**; more aliases are added after a comma. **Save & Rebuild** no longer reports an item that has a spoken name but no aliases: the spoken name is used as the first alias.
- **Version number** next to the panel title.

### Changes
- **Language lists are sorted alphabetically** (in the setup dialog and in Engine & Fallback Settings), with *Custom / Empty Starter* last. In the panel the language of your Assist pipeline comes first.
- **Correct plural forms of numbers** in all 11 panel languages (*1 entita, 2 entity, 5 entít* · *1 encja, 2 encje, 5 encji* · *1 entity, 2 entities*), for example in the number of found entities, saved combinations and group targets.

## 1.3.6

### New
- **An entity can be in the list only once.** When you pick an entity that is already in the lexicon (for example after **+ New Entity**), LexiAssist does not create a second copy: it opens the saved one, scrolls the list to it and says *this entity is already in the lexicon*. Changing the Entity ID of an existing item to an entity that is already used is undone, with a link to the item that has it. The entity picker marks entities that are already added. Entities that are already in the list twice (from older versions) get a red **duplicate** badge and a note with links to the other copies; **Save & Rebuild** still refuses to save them. Using an entity in group commands is not affected.
- **Search and sorting in Group Commands, Attribute Commands and Commands**, like in Entities. Group commands can be sorted by newest / oldest, name or number of entities; attribute commands by newest / oldest, name or entity; command domains by default order, domain A–Z / Z–A or number of commands. The chosen sorting is remembered.

### Fixes
- **The list keeps its place.** Clicking an item, or changing a field in the editor, no longer scrolls the list back to the top. Each tab remembers its own scroll position.
- A field that loses focus while the panel is redrawn could apply its change to a different item; this is now ignored.

## 1.3.5

### New
- **Starter packs for Dutch, Italian and French.** Everyday verbs for lights, switches, locks, covers and sensor questions, filler words including articles (*de, het, een* · *il, lo, la, l’* · *le, la, les, l’*) and voice replies. They are offered in the setup dialog and picked automatically when your Assist pipeline uses one of these languages. The Dutch pack also understands separable verbs: *zet de keukenlamp aan*, *doe het rolluik dicht*, *doe de voordeur op slot*.
- **Switch off nonsensical phrases in Combinations.** Each phrase has a **Switch off** button (wrong word order, wrong gender and so on). After **Save & Rebuild** LexiAssist no longer recognizes it and leaves it out of the automations YAML. The **Switched off (N)** filter lists these phrases, and **Restore** brings one back. Switching off a phrase also removes its collision.
- **README: How much time and money it saves.** An estimate table for small, medium and large homes, with the assumptions behind it.

### Fixes
- **No more doubled questions for passive sensors.** A sensor phrase that is already a question (*aká je teplota na dvore*) no longer gets the query verbs from Commands put in front of it, so phrases like *aká je aká je teplota na dvore* are no longer created. The passive entity editor has a new switch, **Also ask with the query verbs from Commands**, for sensors whose phrases are all whole questions.
- Number suffixes: duplicates removed; added *degré* and *grado*.

## 1.3.4

### New
- **Group commands for every on/off domain.** A group command now has the action *Turn on*, *Turn off* or *Toggle* and its targets can mix lights, switches, fans, `input_boolean`, media players, climate, humidifiers, water heaters, remotes, sirens, cameras, automations and scripts (e.g. *idem spať* turns off `light.*`, `switch.tv_socket` and `fan.bedroom` at once). LexiAssist calls each domain's own service. *Toggle* is offered only where the domain supports it; unsupported targets are greyed out or listed in a warning; turning off an automation shows a warning. The target list has domain filter buttons. Existing light / switch group commands are converted automatically.
- **Smart entity search everywhere** (new entity, Find in Entities, group targets, the Entity field of Attribute Commands): words in any order, no case or diacritics, word prefixes and different word endings — *natasha big* and *Natasi* both find `light.big_natasha_light` (*Svetlo u Natasi*). Searches the name, aliases, area and entity ID; name matches first. The Entity field of Attribute Commands uses the same picker instead of the browser's suggestion list.
- **Remote control keys:** new attribute *Remote control (send_command)* for `remote.*` entities. It calls `remote.send_command` with the chosen key; *Load from database* adds common keys (POWER, MUTE, VOLUME_UP/DOWN, CHANNEL_UP/DOWN, HOME, BACK, MENU, arrows, OK, PLAY/PAUSE) with spoken aliases in 12 languages.
- **Combinations: search, filters and sorting.** Search in phrase, entity, action and reply; filter by source (entities, group commands, attribute commands) and *Only collisions*; sort by phrase A–Z / Z–A, entity, action, match type, newest / oldest; counter *shown X of Y*. A new *Type* column shows exact / number / option / query. Clicking *Index Collisions* opens the collision filter.

### Changes
- **No more pop-up windows.** *+ New Entity* creates an item marked *new* in the list with the editor on the right. Commands shows the domains on the left (with a preview of their verbs) and the editor on the right; *+ New Command* adds a custom command inline; Engine & Fallback Settings are the first item of the list. Everything is saved with the one **Save & Rebuild** button, which shows **•** while there are unsaved changes; the browser warns before closing or reloading the page with unsaved changes.
- **Fixed layout:** the top bar, tabs and section toolbar stay in place; only the list of saved items scrolls, the editor on the right has its own scroll, and the Combinations table header stays visible. On narrow screens the sections stack.
- **Clearer timing:** the message after saving says it is the index compile time (only on save) — a voice command is matched in a fraction of a millisecond.

### Performance
- Fuzzy matching (typos) is 5–9× faster thanks to a cheap pre-check before the full comparison; a sentence that is not in the lexicon is rejected in ~1–2 ms even at 30,000 combinations. Results are identical to 1.3.3 (verified on 1,800 test sentences).
- Rebuild on save is about 2× faster (cached text normalisation, one combined filler-word pattern).

### Docs
- README in 8 languages: English, Deutsch, Nederlands, Polski, Čeština, Slovenčina, Italiano, Français.
- Performance section rewritten with measured numbers, a *Rebuild on Save* column and a Raspberry Pi 4 estimate; Panel Guide updated for the new layout, group commands and an Android TV remote example.

## 1.3.3

### Changes
- **Attribute commands:** the *Spoken name* field is gone. Voice phrases are whole phrases including the entity name in every form you say (*zrkadlo jas*, *jas zrkadla*, *nastav jas zrkadla na*), and you write the whole voice reply yourself with `{number}` or `{option}` (new default: *Nastavené na {number}.*). Names stored by 1.3.2 are kept only for older replies that still contain `{spoken_label}`.
- **Add buttons moved into their sections:** *+ New Entity* is next to Find and Sort in Entities, *+ New Command* is in Commands. All add buttons look the same; the top bar keeps only the panel language and *Save & Rebuild*.
- **Shorter section names:** Entities, Group Commands, Attribute Commands (was Attribute settings), Commands, Combinations, Live Voice Tester — in all 11 panel languages.

### Docs
- New **Panel Guide** in the README: what to type into every field of every section, with examples in Slovak, Czech, Polish, German and English showing which inflected form goes where.

## 1.3.2

### New
- **Attribute settings section.** "Set" commands (colour, brightness, effect, HVAC/preset/fan mode, temperature, media source, vacuum fan speed, cover position, `select`, `number`, ...) moved out of the domain commands into their own section. Each setting is one entity + one attribute + whole phrases + values, e.g. *farba stromčeka zelená*, *nastav jas zrkadla na 50 %*, *kúrenie v kuchyni vyhrievanie*. Only attributes the entity supports are offered; values come from the entity, the option database or are added by hand. The value can be said after or before the phrase, or in the middle with `{value}`; numbers anywhere in the sentence. A custom service covers anything else.
- **Duplicate** button for entities, group commands and attribute settings. The copy keeps every setting and is marked as a copy until saved.
- **Find** field next to Sort in Entities & responses: searches entity ID, name, spoken name and aliases, ignores case and diacritics, works with the mode filter and sorting.
- **Duplicate check on save:** the same entity twice blocks saving (pick another entity in the copy); phrases that would clash with another entity, group command or attribute setting show a warning with "Save anyway".
- Entity ID in the entity editor now offers your Home Assistant entities while typing and updates the name and domain.
- The entity editor lists the entity's attribute settings with a shortcut to add one.

### Changes
- Existing set commands and the values and replies stored per entity are **converted automatically** into attribute settings on the first start of 1.3.2 (also for workspaces from 1.2.x). Nothing is lost; on/off-style commands stay in Commands & grammar.
- Custom commands in Commands & grammar no longer take a `{number}` / `{option}` slot — use a custom attribute setting instead.

### Fixes
- Number commands whose phrase contains a filler word (e.g. *nastav jas zrkadla **na** 50 %*) now match exactly instead of only by fuzzy matching.

## 1.3.1

### Fixes
- **Blank (black) LexiAssist panel after updating to 1.3.0.** Home Assistant creates a custom panel as soon as its script has loaded, without waiting for the element to be defined. In 1.3.0 the panel waited for its translation files before defining itself, so Home Assistant handed `hass` to an element that was not ready yet and the panel never started. The panel now defines itself at once and loads its translations in the background. Your saved commands and entities were never affected.

## 1.3.0

### New
- **"Set" commands with a value from a list (`{option}` slot).** New built-in commands:
  - `climate`: set HVAC mode, preset, fan mode, swing mode
  - `light`: set colour (`color_name`), set effect (`effect`, e.g. Govee light strings), set brightness %
  - `fan`: set speed %, set preset · `humidifier`: set humidity, set mode · `water_heater`: set temperature, set operation mode
  - `media_player`: play, next track, select source, select sound mode · `vacuum`: pause, set fan speed
  - `cover`: set position % · `select` / `input_select`: select option · `number` / `input_number`: set value
- **Values per entity:** when you open an entity, LexiAssist offers the list the device itself reports (`effect_list`, `hvac_modes`, `fan_modes`, `source_list`, `options`, ...). Pick single values or take all of them, give each value its own spoken (inflected) aliases, or disable it for that entity.
- **Option database:** HVAC, fan and preset modes and colours with spoken aliases in 12 languages (en, sk, cs, pl, de, hu, hr, ru, uk, nl, fr, it). Values can also be added manually.
- **Custom commands:** add your own command for any domain and any Home Assistant service, with a JSON data template and an optional `{number}` or `{option}` slot.
- **`{option}` in replies** speaks the value back in the form the user said it.
- **Panel translations:** English, Slovak, Czech, Polish, Croatian, German, Dutch, French, Italian, Russian, Ukrainian. The panel follows the Home Assistant profile language; it can be switched in the top bar.
- **Config flow translations** for the same languages.
- **Placeholder examples (e.g. …)** in empty fields now show one clear example in your voice language instead of a mix of three languages.

### Fixes
- The generated `lexi_assist_automations.yaml` now passes service `data` (temperature, brightness, effect, ...) — previously numeric commands like `climate.set_temperature` were written without their value.
- Quotes in phrases and replies are now correctly escaped in the generated YAML.

### Compatibility
- Existing workspaces, entities and commands are kept unchanged; the new fields are optional.
