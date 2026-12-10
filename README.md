<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — Voice Lexicon for Home Assistant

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

## What LexiAssist Does

- **Domain Command Aliases:** Assign your own spoken verbs to any Home Assistant domain service — for example:
  - `light.turn_on` → *zažni, zasvieť, zapni, rozsvieť*
  - `light.turn_off` → *zhasni, vypni*
  - `lock.unlock` → *odomkni, otvor*
  - `cover.close_cover` → *zatvor, zavri, zatiahni*
- **Inflected Entity Aliases (Live HA Autocomplete):** Pick any real entity directly from your Home Assistant installation (synced live from `hass.states` and Area/Entity Registries) and assign the exact inflected forms you naturally say (e.g. `light.pc_lamp_zb` → *spálňovú lampu, lampu v spálni*; `switch.christmas_tree` → *vianočný stromček, stromček*).
- **Active Controls, Direct Full-Phrase Scripts, Group Commands & Passive Sensors:**
  - **Active Control:** Combines your domain verbs with your entity aliases (`action + entity`) to call real Home Assistant services and speak an optional confirmation reply (or stay silent if left empty).
  - **Group Commands (Command-First Multi-Entity Control):** Define a spoken command first, pick `light.turn_on`, `light.turn_off`, `switch.turn_on`, or `switch.turn_off`, and select multiple `light.*` or `switch.*` entities directly — no need to create Home Assistant Groups.
  - **Direct Full Phrase (Scripts, Scenes & Sequences):** Assign complete natural sentences directly to any script, scene, button, or entity without needing a separate domain verb (e.g. `script.vacuum_kitchen` → *"vacuum kitchen"*, *"uprac kuchyňu"*).
  - **Passive Sensor:** Triggers directly from the sensor's spoken phrase **without needing a verb** (e.g. saying *"bedroom temperature"* / *"teplota v spálni"* immediately reads the live state of `sensor.bedroom_temperature` and replies with the live value).
- **Attribute Settings (colours, brightness, effects, modes, temperature...):** A dedicated section for whole voice commands that change one attribute of one entity. Pick the entity, pick the attribute it supports, write the phrases and choose the values:
  - *farba stromčeka zelená* → `light.turn_on` with `color_name: green`
  - *efekt stromčeka let it snow* → `light.turn_on` with `effect: Let it snow` (e.g. Govee light strings)
  - *nastav jas zrkadla na 50 %* → `light.turn_on` with `brightness_pct: 50`
  - *kúrenie v kuchyni vyhrievanie* → `climate.set_hvac_mode` with `hvac_mode: heat`
  - Covers climate HVAC/preset/fan/swing mode and temperature, light colour/effect/brightness, media source and sound mode, vacuum fan speed, cover position, fan speed and preset, humidifier mode and humidity, water heater, `select` / `input_select`, `number` / `input_number`, plus a **custom service** for anything else.
  - The value can be said after or before the phrase; use `{value}` to put it in the middle (*zasvieť {value} stromček*). Numbers can be said anywhere in the sentence.
  - Values come from **the entity itself** (its live `effect_list`, `hvac_modes`, `source_list`, `options`...), from the **built-in option database** (HVAC/fan/preset modes and colours with spoken aliases in 12 languages), or are **added manually**. Every value can have its own inflected aliases and can be switched off.
  - Use `{option}` (value as spoken) or `{number}` in the reply.
- **Duplicate, Find and Duplicate Checks:** Duplicate an entity, group command or attribute setting with one click, find entities by entity ID, name or alias (diacritics ignored), and get a warning before saving phrases that would clash.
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
- **Bundled Starter Packs:** Includes ready-to-edit starter command packs for **Slovak, Czech, Polish, German, Hungarian, Croatian, and English**, plus a **Custom / Empty Starter** for any other language.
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
   - Click **+ Add Command** to define or customize verbs per domain (`light`, `switch`, `lock`, `cover`, `climate`, etc.) and leave the reply empty whenever you prefer silent execution.
   - Click **+ Add Entity**, search your live Home Assistant entities, choose **Active Control**, **Direct Full Phrase** (auto-selected for `script.*`, `scene.*`, `button.*`, and `automation.*` so you can type complete phrases like *"uprac kuchyňu"*), or **Passive Sensor**, add your aliases/phrases and optional TTS response, and click **Save Entity & Rebuild**.
   - Use **Live Voice Tester** right inside the sidebar panel to dry-run phrases or execute them live on your Home Assistant instance.

### Optional: Using the Auto-Generated Automations YAML
If you also want to include the generated `trigger: conversation` automations directly in Home Assistant's automation engine, add this single line to `configuration.yaml`:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Note:** For medium and large setups (1,000+ combinations), we recommend using **LexiAssist as the Conversation Agent** without `!include`-ing the YAML file into Home Assistant's automation engine (see Performance & Scalability below).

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
   - Go to **Commands & Grammar → Engine & Fallback Settings**.
   - In **Optional Fallback AI Conversation Agent**, choose your AI agent from the dropdown (for example `conversation.google_generative_ai_conversation`, `conversation.openai_conversation`, or `conversation.ollama_conversation`).
   - Click **Save & Rebuild**.
   - *(Alternatively, you can also set the fallback agent during initial integration setup or under **Settings → Devices & Services → LexiAssist → Configure**.)*

From that moment on, every daily home command in your lexicon runs locally in **< 1 ms** with **zero AI latency and zero API token cost**, while open-ended questions or unlisted commands seamlessly fall through to your AI agent.

---

## Performance, Scalability & Home Assistant Stability

A common question is whether generating thousands of phrase combinations can slow down or destabilize Home Assistant. The short answer: **for any realistic smart home, LexiAssist has virtually zero impact on Home Assistant** — as long as you understand how the three parts scale:

### 1. Exact, Filler-Stripped & Numeric Lookups — `O(1)` Constant Time
All compiled phrases are stored in an in-memory Python hash dictionary (`dict`). Hash table lookup is **O(1)**, meaning **50 phrases and 50,000 phrases take essentially the same time (< 0.1 ms)** to look up. Each compiled phrase uses roughly 400–500 bytes of RAM (`@dataclass(slots=True)`).

### 2. Where Slowdowns Can Happen at Very Large Scale
There are only **two** places where very high phrase counts affect performance:
- **Local Fuzzy Matching (`enableFuzzyFallback`) on unmatched phrases:** When you say something *not* in the lexicon (e.g. a general question going to AI, or a typo), fuzzy fallback scans candidate phrases of similar length. Up to ~5,000–10,000 phrases this takes only a few milliseconds, but above **15,000–20,000 phrases** on a Raspberry Pi it can add 150–400 ms per unmatched utterance. **Fix:** simply uncheck *Enable local fuzzy matching* if your lexicon ever exceeds ~10,000 phrases — exact matching remains **< 1 ms** even at 100,000 phrases.
- **Manually `!include`-ing `lexi_assist_automations.yaml`:** Home Assistant Core's built-in automation engine compiles every `trigger: conversation` rule on restart/reload. Including **> 2,000–5,000** YAML conversation triggers can noticeably slow down HA restarts/reloads. **Fix:** use **LexiAssist as your Conversation Agent** (the default mode), which executes everything from RAM and never loads YAML automations into HA Core.

### 3. Practical Sizing Guide (Raspberry Pi 4 / Mini PC)

| Home Size | Typical Entities | Compiled Combinations | RAM Used | Exact Match Speed | Fuzzy Fallback Speed (Unmatched) | HA Stability Impact |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Small / Average** | 15 – 60 | 200 – 2,000 | < 1 MB | < 0.1 ms | 1 – 8 ms | None — instant |
| **Large Home** | 60 – 200 | 2,000 – 10,000 | 2 – 5 MB | < 0.2 ms | 10 – 50 ms | None — completely stable |
| **Very Large** | 200 – 500 | 10,000 – 25,000 | 5 – 12 MB | < 0.3 ms | 60 – 200 ms *(consider disabling fuzzy)* | Stable via Conversation Agent (avoid YAML `!include`) |
| **Extreme** | 500+ | 50,000+ | 25+ MB | < 0.5 ms | Disable fuzzy fallback | Keep fuzzy off & do not `!include` YAML |

### Best Practices to Keep Your Lexicon Lean & Blazing Fast
- **Only add entities you actually control by voice** — you do not need to import all 400 diagnostic entities from HA.
- **Avoid redundant `{area}` permutations** when your standalone aliases already include the room name (e.g. if your alias is *"spálňovú lampu"*, leave the Area field empty so it doesn't multiply unnecessarily).
- **Use LexiAssist as the Conversation Agent** rather than loading thousands of triggers via `lexi_assist_automations.yaml`.

## Integration Brand Icon

LexiAssist bundles transparent PNG brand icons in `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) for Home Assistant's built-in local custom integration brand support. For older Home Assistant releases that fetch icons from `brands.home-assistant.io`, you can also submit `assets/icon.png` and `assets/icon@2x.png` to `home-assistant/brands` under `custom_integrations/lexi_assist/`.

---

## Package Summary

- **Export Mode:** Clean Final HACS Release (zero preloaded entities, auto-detected multi-language setup)
- **Bundled Starter Languages:** Slovak (`sk`), Czech (`cs`), Polish (`pl`), German (`de`), Hungarian (`hu`), Croatian (`hr`), English (`en`), plus Custom (`custom`)
- **Preloaded Command Groups:** 10
- **Preloaded Entities:** 0
- **Pre-compiled Combinations:** Compiled live in <1 ms as soon as you add entities in HA
