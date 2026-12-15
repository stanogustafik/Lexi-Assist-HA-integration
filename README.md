<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — Voice Lexicon for Home Assistant

🇬🇧 **English** · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** is a custom Home Assistant integration and native sidebar studio that makes local **Home Assistant Assist (Whisper + Piper)** fast and reliable in **any language** — especially heavily inflected and conjugated languages such as Slovak, Czech, Polish, German, Hungarian, Croatian, and others.

---

## Why LexiAssist Was Created

Home Assistant's built-in voice assistant works well in English, where nouns rarely change form (*"turn on bedroom lamp"*). In inflected and conjugated languages, however, users face a frustrating dilemma:

1. **Built-in local intents break on declensions & natural phrasing:** Nouns change endings depending on grammatical case (*lampa → lampu, spálňová lampa → spálňovú lampu*), verbs have multiple everyday synonyms (*zažni, zasvieť, zapni, rozsvieť*), and home devices often have technical entity IDs (like `switch.christmas_tree` or `light.pc_lamp_zb`) that do not match how people naturally speak at home.
2. **Delegating everything to an AI / LLM agent is too slow:** Handing every simple command to an LLM solves grammar, but adds **2–6 seconds of waiting** just to switch on a lamp or check bedroom temperature — and often requires cloud APIs or heavy local GPU hardware.

**LexiAssist was created to eliminate that trade-off.** It lets every Home Assistant user build a personalized dictionary of commands, declined entity aliases, and spoken voice responses tailored to their own language and household — executing daily smart-home commands **100% locally in under 1 millisecond**, while optionally passing unknown general questions to an AI agent.

---

## How Much Time and Money It Saves

In **hybrid mode** LexiAssist answers the everyday commands it knows, and only the rest goes to your AI agent. Every command answered locally saves the AI's thinking time and the tokens of one request. Home Assistant sends the AI its instructions, tools and the list of exposed entities with **every** request, so even *"turn on the lamp"* costs thousands of tokens.

| Household | Commands per day | Time saved per day | Time saved per month | Tokens saved per day | Tokens saved per month | AI cost saved per month* |
|---|---|---|---|---|---|---|
| Small (flat, ~30 entities) | 15 | ~45 s | ~23 min | ~75,000 | ~2.3 M | ~$0.20–3.40 |
| Medium (house, ~100 entities) | 40 | ~2 min | ~1 h | ~200,000 | ~6 M | ~$0.60–9 |
| Large (smart house, 200+ entities) | 100 | ~5 min | ~2.5 h | ~500,000 | ~15 M | ~$1.50–22.50 |

**These are estimates, not measurements.** Assumptions:

- the commands in the table are ones LexiAssist knows (the rest still goes to the AI);
- an AI agent takes about **3 s** to answer; LexiAssist under 1 ms (speech-to-text and text-to-speech take the same time either way);
- one AI request uses about **5,000 input tokens** — what Home Assistant users report with roughly 100 exposed entities; fewer entities mean fewer tokens, more entities many more;
- *cost: **$0.10–1.50 per million input tokens**, the usual range of the small and mid-size cloud models in 2026 (output tokens left out). Prices change; check your provider. With a local model (Ollama, llama.cpp) you save GPU time and electricity instead of money.

Beyond the numbers: local commands keep working when the internet or the AI service is down, and nothing you say at home leaves your house.

---

## What LexiAssist Does

- **Domain Command Aliases:** Assign your own spoken verbs to any Home Assistant domain service — for example:
  - `light.turn_on` → *zažni, zasvieť, zapni, rozsvieť*
  - `light.turn_off` → *zhasni, vypni*
  - `lock.unlock` → *odomkni, otvor*
  - `cover.close_cover` → *zatvor, zavri, zatiahni*
- **Inflected Entity Aliases (Live HA Autocomplete):** Pick any real entity directly from your Home Assistant installation (synced live from `hass.states` and Area/Entity Registries) and assign the exact inflected forms you naturally say (e.g. `light.pc_lamp_zb` → *spálňovú lampu, lampu v spálni*; `switch.christmas_tree` → *vianočný stromček, stromček*).
- **Active Controls, Direct Full-Phrase Scripts, Group Commands & Passive Sensors:**
  - **Active Control:** Combines your domain verbs with your entity aliases (`action + entity`) to call real Home Assistant services and speak an optional confirmation reply (or stay silent if left empty).
  - **Group Commands (Command-First Multi-Entity Control):** Define a spoken command first, pick *Turn on*, *Turn off* or *Toggle*, and select the target entities — they can mix lights, switches, fans, media players, climate, scripts and other on/off domains. No need to create Home Assistant Groups.
  - **Direct Full Phrase (Scripts, Scenes & Sequences):** Assign complete natural sentences directly to any script, scene, button, or entity without needing a separate domain verb (e.g. `script.vacuum_kitchen` → *"vacuum kitchen"*, *"uprac kuchyňu"*).
  - **Passive Sensor:** Triggers directly from the sensor's spoken phrase **without needing a verb** (e.g. saying *"bedroom temperature"* / *"teplota v spálni"* immediately reads the live state of `sensor.bedroom_temperature` and replies with the live value).
- **Attribute Commands (colours, brightness, effects, modes, temperature...):** A dedicated section for whole voice commands that change one attribute of one entity. Pick the entity, pick the attribute it supports, write the whole phrases (including the entity name) and choose the values:
  - *farba stromčeka zelená* → `light.turn_on` with `color_name: green`
  - *efekt stromčeka let it snow* → `light.turn_on` with `effect: Let it snow` (e.g. Govee light strings)
  - *nastav jas zrkadla na 50 %* → `light.turn_on` with `brightness_pct: 50`
  - *kúrenie v kuchyni vyhrievanie* → `climate.set_hvac_mode` with `hvac_mode: heat`
  - Covers climate HVAC/preset/fan/swing mode and temperature, light colour/effect/brightness, media source and sound mode, vacuum fan speed, cover position, fan speed and preset, humidifier mode and humidity, water heater, `select` / `input_select`, `number` / `input_number`, plus a **custom service** for anything else.
  - The value can be said after or before the phrase; use `{value}` to put it in the middle (*zasvieť {value} stromček*). Numbers can be said anywhere in the sentence.
  - Values come from **the entity itself** (its live `effect_list`, `hvac_modes`, `source_list`, `options`...), from the **built-in option database** (HVAC/fan/preset modes and colours with spoken aliases in 12 languages), or are **added manually**. Every value can have its own inflected aliases and can be switched off.
  - You write the whole reply yourself; use `{option}` (value as spoken) or `{number}` in it.
- **Remote Control Keys:** Send keys such as *MUTE* or *VOLUME_UP* to `remote.*` entities (e.g. Android TV) with phrases like *stíš televízor*.
- **Smart Search, Duplicate and Duplicate Checks:** Find entities by name, area, alias or entity ID with words in any order (diacritics and word endings ignored), duplicate an entity, group command or attribute command with one click, and get a warning before saving phrases that would clash.
- **Custom Commands for Any Domain:** Add your own command manually for any Home Assistant service and domain — with a JSON data template.
- **Translated Panel:** The sidebar panel is available in English, Slovak, Czech, Polish, Croatian, German, Dutch, French, Italian, Russian and Ukrainian (follows your Home Assistant profile language, switchable in the top bar). Placeholder examples follow your voice language.
- **Non-Destructive Updates:** All user-configured commands, entities, group commands, and voice responses are stored permanently in Home Assistant's `.storage/lexi_assist_workspace` and are always preserved across HACS updates.
- **Native Home Assistant Sidebar Panel:** Add, edit, remove, and test phrases anytime directly inside Home Assistant's sidebar — changes take effect immediately with **zero Home Assistant restarts**.

---

## How It Works

### 1. Automatic Cartesian Phrase Compilation
You never have to manually write dozens of repetitive automations. When you save your commands and entities, LexiAssist's background compiler automatically generates every meaningful combination:

| Domain Command (`light.turn_on`) | × | Entity Aliases (`light.pc_lamp_zb`) | → | Generated Instant Voice Commands |
| :--- | :-: | :--- | :-: | :--- |
| `zažni`, `zasvieť`, `zapni`, `rozsvieť` | × | `spálňovú lampu`, `lampu v spálni` | → | *zažni spálňovú lampu*, *zažni lampu v spálni*, *zasvieť spálňovú lampu*, *zapni lampu v spálni*, *rozsvieť spálňovú lampu*, … (8 exact phrases) |

### 2. Four-Stage Sub-Millisecond Local Matching Engine
When Whisper transcribes your voice and sends the text to **LexiAssist**, the engine resolves it locally in **< 1 ms** using four stages:

1. **Exact O(1) Hash Lookup** (with optional Unicode diacritic folding so *zazni spalnovu lampu* matches *Zažni spálňovú lampu*).
2. **Polite / Filler Word Stripping** (ignores natural speech fillers like *prosím, mi, teraz, please, bitte* so *"Zažni mi prosím spálňovú lampu"* still hits the exact match).
3. **Numeric Slot Extraction** (extracts numbers and units for brightness percentages or thermostat temperatures).
4. **Optional Local Fuzzy Fallback** (catches minor Whisper transcription typos using a configurable similarity threshold).

If a spoken sentence is **not** in your home lexicon (for example, *"What is the distance to the Moon?"*), LexiAssist can seamlessly forward it to your **optional fallback AI Conversation Agent** — giving you instant local control for your home and AI intelligence for everything else.

### 3. Dual Execution in Home Assistant
- **Primary (Zero-Config):** LexiAssist registers a native Home Assistant `ConversationEntity`. Once selected in your Assist Pipeline, it executes services and reads live sensor states directly.
- **Secondary (Automatic YAML Sync):** On startup and every time you click **Save & Rebuild**, LexiAssist also writes native Home Assistant `trigger: conversation` automations (with `set_conversation_response`) to `/config/lexi_assist_automations.yaml`.

---

## Works in Every Language

LexiAssist declares `MATCH_ALL` language support and full Unicode normalization, meaning it works in **any language** supported by your Whisper/STT and Piper/TTS setup:

- **Auto-Detected Setup:** When adding the integration, LexiAssist automatically inspects your preferred Home Assistant **Assist Pipeline (STT/TTS language)** (falling back to HA's system language) and pre-selects the matching language pack as the default.
- **Bundled Starter Packs:** Includes ready-to-edit starter command packs for **Slovak, Czech, Polish, German, Hungarian, Croatian, Dutch, Italian, French, English, Russian, Ukrainian, Spanish and Portuguese**, plus a **Custom / Empty Starter** for any other language. Each pack has the everyday verbs (lights, switches, locks, covers, sensor questions), filler words including articles (*de, het, een* · *il, la, l’* · *le, la, les, l’*) and voice replies.
- **Easy Community Contributions:** All starter packs live in `custom_components/lexi_assist/language_presets.json` — adding a new language requires only adding a JSON entry.

---

## Installation Guide

### Option A: Install via HACS (Recommended)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Or manually in HACS:
1. In Home Assistant, open **HACS → Integrations**.
2. Click the **⋮** menu in the top-right corner and select **Custom repositories**.
3. Paste `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, choose category **Integration**, and click **Add**.
4. Find **LexiAssist Voice Lexicon** in HACS, click **Download**, and **Restart Home Assistant**.

### Option B: Manual Installation

1. Copy the folder `custom_components/lexi_assist` into your Home Assistant config directory:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Restart Home Assistant**.

---

## Initial Setup & Connecting to Assist

1. **Add the Integration:**
   - Go to **Settings → Devices & Services → + Add Integration** and search for **LexiAssist Voice Lexicon**.
   - Confirm or change the pre-selected **Voice command starter language** (auto-detected from your Assist Pipeline — or pick **Custom / Empty Starter** to start from scratch).
   - Optionally enter a fallback AI conversation agent (e.g. `conversation.openai_conversation`) or leave it blank for 100% local-only mode.
2. **Connect to Your Voice Assistant Pipeline:**
   - Go to **Settings → Voice Assistants**.
   - Open your Whisper + Piper pipeline (or create one).
   - Set **Conversation agent** to **LexiAssist** and save.
3. **Configure Commands & Pick Your Entities:**
   - Click **LexiAssist** in the Home Assistant left sidebar.
   - In **Commands**, click a domain in the list or **+ New Command** to define or customize verbs per domain (`light`, `switch`, `lock`, `cover`, `climate`, etc.) and leave the reply empty whenever you prefer silent execution.
   - In **Entities**, click **+ New Entity**, search your live Home Assistant entities, choose **Active Control**, **Direct Full Phrase** (auto-selected for `script.*`, `scene.*`, `button.*`, and `automation.*` so you can type complete phrases like *"uprac kuchyňu"*), or **Passive Sensor**, add your aliases/phrases and optional TTS response, and click **Save & Rebuild** in the top bar.
   - Set up colours, brightness, effects or modes in **Attribute Commands** and multi-entity commands in **Group Commands**.
   - See the **Panel Guide** below for what to type into each field, with examples in several languages.
   - Use **Live Voice Tester** right inside the sidebar panel to dry-run phrases or execute them live on your Home Assistant instance.

### Optional: Using the Auto-Generated Automations YAML
If you also want to include the generated `trigger: conversation` automations directly in Home Assistant's automation engine, add this single line to `configuration.yaml`:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Note:** For medium and large setups (1,000+ combinations), we recommend using **LexiAssist as the Conversation Agent** without `!include`-ing the YAML file into Home Assistant's automation engine (see Performance & Scalability below).

---

## Panel Guide: How to Fill In Each Section

LexiAssist never guesses grammar. It only recognises the word forms you type. In languages with cases (Slovak, Czech, Polish, Croatian, Russian, Ukrainian, partly German) the same thing is said in different forms depending on the sentence: *zrkadlo* / *jas zrkadla* / *nad zrkadlom*. **Type every form you actually say.** The examples below show the same setup in several languages, so you can see which form belongs in which field.

General rules for every section:

- Separate phrases and aliases with commas.
- Case and diacritics are ignored when matching (*spalnovu lampu* = *spálňovú lampu*), and polite filler words from **Commands → Engine & Fallback Settings** (*prosím*, *please*, *bitte*…) are dropped before matching.
- An empty voice reply means silent execution.
- Nothing is active until you click **Save & Rebuild** in the top bar. Unsaved changes are marked with **•** on the button, and the browser warns you if you close or reload the page before saving.
- Every section works the same way: the list of saved items on the left (only this list scrolls), the editor on the right. New items are created inline and marked **new** — there are no pop-up windows.
- **Entity search** everywhere (Entity ID fields, Find, group targets) matches words in any order, ignores case and diacritics and tolerates different word endings: *natasha big* and *Natasi* both find `light.big_natasha_light` named *Svetlo u Natasi*. Name, aliases, area and entity ID are searched; name matches are listed first.

### Entities

Click **+ New Entity**: a new item marked **new** appears in the list and the editor opens on the right. Type a few words into **Entity ID** and pick the entity from your Home Assistant; the mode is preselected by domain (scripts and scenes → Direct Full Phrase, sensors → Passive Sensor) and can be changed in **Behavior Mode**.

**Active Control (verb + entity)** — the verbs come from the **Commands** section, the entity names from here. LexiAssist joins them in both orders (*zažni lampu*, *lampu zažni*).

| Field | What to type | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|---|
| Entity ID | The HA entity | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Spoken Name | The form used in replies (`{spoken_label}`) — the form that fits your reply sentence | spálňovú lampu | lampu v ložnici | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Inflected Spoken Aliases | The **object form** (accusative) that follows a verb — every variant you say | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Optional Voice Reply | Whole sentence, `{spoken_label}` = Spoken Name | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **You say** | | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Typing only the Slovak nominative *spálňová lampa* is not enough for *zažni spálňovú lampu* (at best it is caught by fuzzy matching) — after a verb you say the accusative, so that is the form to type. German articles (*die*, *den*, *der*) are filler words, so *Schlafzimmerlampe* is enough.

**Direct Full Phrase (scripts, scenes, buttons, automations)** — type complete sentences; no verb from Commands is added.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Full Spoken Command Phrases | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Voice reply | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Passive Sensor** — the phrase alone reads the sensor, no verb needed. Use `{state}` for the live value.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Passive Trigger Phrases | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Voice Assist Response | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist also puts the question verbs from **Commands** in front of each phrase (*aká je teplota v spálni*). A phrase that is already a question (it starts with a question word such as *aká*, or contains *aká je*) gets none, so *aká je aká je teplota* is never created. If all your phrases are whole questions, untick **Also ask with the query verbs from Commands**.

Other tools in this section: **Find** (entity ID, name or alias), **Sort**, the mode filter, and **Duplicate** — copy an entity with all its settings, then pick another HA entity in *Entity ID* and adjust the aliases. Saving an unchanged copy shows a duplicate warning.

### Group Commands

One phrase for several entities at once — no Home Assistant groups needed, and the targets can mix domains: lights, switches, fans, `input_boolean`, media players, climate, humidifiers, water heaters, remotes, sirens, cameras, automations and scripts. Click **+ New Group Command**.

| Field | What to type | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|---|
| Command Phrases | Whole sentences | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Action | Turn on / Turn off / Toggle | Turn off | Turn off | Turn off | Turn off | Turn off |
| Target entities | Click every entity it should control | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` | | | | |
| Voice reply | Whole sentence or empty | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist calls each domain's own service (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …) in one go. **Toggle** is offered only for domains that support it; entities that cannot do the chosen action are greyed out in the list and listed in a warning if already selected. Turning off an `automation` disables it (warning shown). Scenes cannot be turned off, so they are not offered — use an entity in *Direct Full Phrase* mode for a scene. Use the domain buttons above the list to show only one domain; search works by name, area or entity ID in any order. Group commands from older versions (light / switch on / off) are converted automatically.

### Attribute Commands

Commands that set a **value**: colour, brightness, effect, HVAC / preset / fan mode, temperature, cover position, media source, … Click **+ New Attribute Command**, pick the entity and the attribute it supports.

> **Voice phrases are whole phrases including the entity name.** Writing only *jas* / *brightness* is not enough — write *zrkadlo jas*, *jas zrkadla*, … in every form you say. The value (number or item from the list) is added by LexiAssist.

**Number attributes** (brightness %, temperature, position) — say the number anywhere in the sentence, with or without `%` / *percent* / *degrees*.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| Entity / Attribute | `light.mirror` · Brightness | `light.mirror` · Brightness | `light.mirror` · Brightness | `light.mirror` · Brightness | `light.mirror` · Brightness |
| Voice phrases | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Voice reply | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **You say** | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**List attributes** (colour, effect, modes) — the value is said after or before the phrase. To put it in the middle, write `{value}` into the phrase. Values come from the entity itself (e.g. its `effect_list`), from the built-in database (colours, HVAC modes…) or are added by hand; each value can have its own inflected aliases.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| Entity / Attribute | `light.tree` · Colour | `light.tree` · Colour | `light.tree` · Colour | `light.tree` · Colour | `light.tree` · Colour |
| Voice phrases | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Value `green` → aliases | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | grün | green |
| Voice reply | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **You say** | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

The reply is written by you as a whole sentence: `{number}` = the spoken number, `{option}` = the value as you said it. The **Example sentences** box under the editor shows a few sentences the command will understand.

**Remote control keys** (`remote.*`, e.g. Android TV) — choose the attribute **Remote control (send_command)**. It calls `remote.send_command` with the value as `command`. Click **📚 Load from database** to add common keys with spoken aliases in your language (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, arrows, OK, PLAY / PAUSE), or add your remote's own key names by hand. The reply is empty (silent) by default.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| Entity / Attribute | `remote.android_tv` · Remote control | `remote.android_tv` · Remote control | `remote.android_tv` · Remote control | `remote.android_tv` · Remote control | `remote.android_tv` · Remote control |
| Voice phrases | televízor, telku, android tv | televize, televizi | telewizor | Fernseher | tv, the tv |
| Value `MUTE` → aliases | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Value `VOLUME_UP` → aliases | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | lauter | volume up, louder |
| **You say** | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Commands

Spoken verbs per domain for on / off style commands, used by **Active Control** entities. The domains are listed on the left with a preview of their verbs; click one to edit it on the right. **+ New Command** adds a custom command to the open domain; **+ Other domain** opens any other domain from your Home Assistant.

| Field | 🇸🇰 Slovak | 🇨🇿 Czech | 🇵🇱 Polish | 🇩🇪 German | 🇬🇧 English |
|---|---|---|---|---|---|
| `light.turn_on` aliases | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| `light.turn_off` aliases | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| `cover.close_cover` aliases | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | zu, schließen | close, shut |
| Default voice reply | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Verbs are imperatives and do not change with the entity; the entity aliases carry the case. A per-entity reply in **Entities** overrides the default reply. **Custom command** adds any other Home Assistant service with a JSON data template. **⚙ Engine & Fallback Settings** (language pack, fallback AI agent, filler words, system replies, diacritics folding, fuzzy matching) are the first item of the list.

### Combinations

Overview of every phrase LexiAssist generated (phrase → entity → action → type → reply) and the generated `lexi_assist_automations.yaml` with a **Copy YAML** button. Use it to check that the word form you say is in the list.

- **Search** looks in the phrase, entity, action and reply (words in any order, without diacritics).
- **Source** filter: all, entities, group commands or attribute commands. **Only collisions** shows phrases that point to more than one target — rename one of them. Clicking **Index Collisions** at the top opens this filter directly.
- **Sort** by phrase A–Z / Z–A, entity, action / domain, match type, or newest / oldest (by when the entity or command was created).
- **Switch off** next to a phrase marks it as nonsensical (for example a wrong word order or *aký je teplota*). After **Save & Rebuild** LexiAssist no longer recognizes it and leaves it out of the YAML. **Switched off (N)** lists these phrases; **Restore** brings one back.
- The line under the toolbar shows how many phrases are shown out of how many match and the total; the table header stays in place while you scroll.

### Live Voice Tester

Type a sentence exactly as Whisper would write it. **Dry-Run Match** shows what would be matched (match type, entity, service data, reply) without touching your devices; **Run on Real HA** executes it. *No Local Match* means the form you typed is not in **Combinations** — add the missing form to the aliases or phrases.

---

## Hybrid Mode: Local Lexicon First → AI Agent Fallback

Yes — LexiAssist is specifically designed to act as an **ultra-fast local router in front of your AI agent** (OpenAI, Google Gemini, Ollama, Claude, or built-in Home Assistant Assist):

```text
Voice → Whisper (STT) → LexiAssist (< 1 ms local check)
                           ├── MATCH FOUND → Executes HA service / reads sensor → Piper replies immediately (AI is NOT called)
                           └── NO MATCH    → Forwards full prompt & context to your Fallback AI Agent → Piper speaks AI reply
```

### How to Configure Hybrid Mode in Home Assistant

1. **Keep your AI agent installed** in Home Assistant (for example: *OpenAI Conversation*, *Google Generative AI*, *Ollama*, or *Home Assistant* default agent) — do **not** select the AI agent directly inside the Assist Pipeline.
2. **Set LexiAssist as the Pipeline's Conversation Agent:**
   - Go to **Settings → Voice Assistants**, open your voice pipeline, and set **Conversation agent** to **LexiAssist**.
3. **Select Your Fallback AI Agent inside LexiAssist:**
   - Open **LexiAssist** in the Home Assistant left sidebar.
   - Go to **Commands → Engine & Fallback Settings**.
   - In **Optional Fallback AI Conversation Agent**, choose your AI agent from the dropdown (for example `conversation.google_generative_ai_conversation`, `conversation.openai_conversation`, or `conversation.ollama_conversation`).
   - Click **Save & Rebuild**.
   - *(Alternatively, you can also set the fallback agent during initial integration setup or under **Settings → Devices & Services → LexiAssist → Configure**.)*

From that moment on, every daily home command in your lexicon runs locally in **< 1 ms** with **zero AI latency and zero API token cost**, while open-ended questions or unlisted commands seamlessly fall through to your AI agent.

---

## Performance, Scalability & Home Assistant Stability

A common question is whether generating thousands of phrase combinations can slow down or destabilize Home Assistant. The short answer: **for any realistic smart home, LexiAssist has virtually zero impact on Home Assistant** — as long as you understand how the three parts scale:

### 1. Three different times — and which one you notice

| What | When it runs | What it depends on |
| :--- | :--- | :--- |
| **Rebuild on Save** (index compile) | Only when you click **Save & Rebuild** or Home Assistant starts | Number of combinations — this is the *“Saved 491 combinations in 40 ms”* message |
| **Exact / filler-stripped / number match** | Every voice command | Practically nothing: an `O(1)` hash lookup |
| **Fuzzy fallback** | Only when a sentence has no exact match (typo, AI question) and fuzzy matching is on | Number of combinations |

So the time shown after saving is **not** the time a voice command takes — it is the one-off cost of building the index. A voice command that is in the lexicon is matched in a few microseconds.

### 2. Measured numbers

Measured with LexiAssist 1.3.4 on a desktop CPU (Python 3.11), syllable-style entity names, fuzzy matching on. A Raspberry Pi 4 or a small Celeron box is typically **3–5× slower** (up to ~8× on a busy system), shown as an estimate.

| Combinations | Rebuild on Save — PC | Rebuild on Save — Pi 4 (est.) | Exact match | Fuzzy fallback (typo) — PC | Fuzzy — Pi 4 (est.) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

A sentence that is not in the lexicon at all (e.g. a question for the AI agent) is rejected by a quick pre-check in about 1–2 ms even at 30,000 combinations. Version 1.3.4 made fuzzy matching 5–9× faster and the rebuild about 2× faster than 1.3.3, with identical results.

### 3. When large lexicons matter
- **Fuzzy fallback:** above ~15,000 combinations on a Raspberry Pi, a typo can cost a few hundred milliseconds. If that matters, uncheck *Enable local fuzzy matching* — exact matching stays instant.
- **Manually `!include`-ing `lexi_assist_automations.yaml`:** Home Assistant compiles every `trigger: conversation` rule on restart/reload; more than 2,000–5,000 of them slow down restarts. Use **LexiAssist as your Conversation Agent** (the default mode) instead.

### Best Practices to Keep Your Lexicon Lean & Blazing Fast
- **Only add entities you actually control by voice** — you do not need to import all 400 diagnostic entities from HA.
- **Avoid redundant `{area}` permutations** when your standalone aliases already include the room name (e.g. if your alias is *"spálňovú lampu"*, leave the Area field empty so it doesn't multiply unnecessarily).
- **Use LexiAssist as the Conversation Agent** rather than loading thousands of triggers via `lexi_assist_automations.yaml`.

## Integration Brand Icon

LexiAssist bundles transparent PNG brand icons in `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) for Home Assistant's built-in local custom integration brand support. For older Home Assistant releases that fetch icons from `brands.home-assistant.io`, you can also submit `assets/icon.png` and `assets/icon@2x.png` to `home-assistant/brands` under `custom_integrations/lexi_assist/`.

---

## Package Summary

- **Export Mode:** Clean Final HACS Release (zero preloaded entities, auto-detected multi-language setup)
- **Bundled Starter Languages:** Slovak (`sk`), Czech (`cs`), Polish (`pl`), German (`de`), Hungarian (`hu`), Croatian (`hr`), Dutch (`nl`), Italian (`it`), French (`fr`), English (`en`), Russian (`ru`), Ukrainian (`uk`), Spanish (`es`), Portuguese (`pt`), plus Custom (`custom`)
- **Preloaded Command Groups:** 10
- **Preloaded Entities:** 0
- **Pre-compiled Combinations:** Compiled on save (a few ms for a typical home) as soon as you add entities in HA
