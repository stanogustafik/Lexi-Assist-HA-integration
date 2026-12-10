# Changelog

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
