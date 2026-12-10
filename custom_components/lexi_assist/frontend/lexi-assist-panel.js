/**
 * LexiAssist Native Home Assistant Sidebar Panel (<lexi-assist-panel>)
 * Pulls live entities directly from this Home Assistant instance (WebSocket + hass.states fallback).
 * Zero build step required — adapts automatically to Home Assistant Light & Dark themes.
 */
// Sub-modules inherit the ?v=<version> cache-buster of this panel module so HACS updates are never stale.
const _ver = new URL(import.meta.url).searchParams.get("v");
const _q = _ver ? "?v=" + encodeURIComponent(_ver) : "";
// No top-level await here: Home Assistant creates the panel element and assigns hass/narrow/panel
// right after this module's script "load" event, without waiting for customElements.whenDefined.
// A top-level await delays the define, so those assignments landed on an un-upgraded element and
// the panel stayed blank (1.3.0). The element is defined synchronously; helpers load in the background.
let getCatalogOptions, getCatalogPhrases, translate, resolveUiLanguage, UI_LANGUAGES, hasLanguage;
const _depsReady = Promise.all([import("./lexi-option-catalog.js" + _q), import("./lexi-i18n.js" + _q)]).then(
  ([catalog, i18n]) => {
    ({ getCatalogOptions, getCatalogPhrases } = catalog);
    ({ translate, resolveUiLanguage, UI_LANGUAGES, hasLanguage } = i18n);
  }
);

const TEMP_SUFFIXES = ["°c", "°f", "°", "degrees", "degree", "stupňov", "stupne", "stupeň", "stupňů", "stupně", "stopni", "stopnie", "grad", "grade", "fok", "fokra", "stupnjeva", "stupnja", "градусов", "градуса", "градусів", "градуси", "graden", "degrés", "gradi"];
const PCT_SUFFIXES = ["%", "percent", "percento", "percent", "percent", "percenta", "prozent", "procent", "procenta", "procentu", "posto", "százalék", "százalékra", "процентов", "процента", "відсотків", "відсотки", "pour cent", "per cento"];

/**
 * Built-in command templates per domain.
 * slot: "number" → spoken number fills {number}; slot: "option" → value from a list fills {option}.
 * call: real HA service when `service` is a virtual id (several commands sharing one service).
 * attr: entity attribute with the live list of allowed values; catalog: option database key.
 */
const DOMAIN_SERVICES = {
  light: [
    { service: "light.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "light.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "light.toggle", label: "svc.toggle", reply: "reply.toggle" },
    { service: "light.turn_on_brightness", call: "light.turn_on", label: "svc.brightness", reply: "reply.set_number", slot: "number", field: "brightness_pct", suffixes: PCT_SUFFIXES },
    { service: "light.turn_on_color", call: "light.turn_on", label: "svc.color", reply: "reply.set_option", slot: "option", field: "color_name", catalog: "color" },
    { service: "light.turn_on_effect", call: "light.turn_on", label: "svc.effect", reply: "reply.set_option", slot: "option", field: "effect", attr: "effect_list" },
  ],
  switch: [
    { service: "switch.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "switch.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "switch.toggle", label: "svc.toggle", reply: "reply.toggle" },
  ],
  lock: [
    { service: "lock.lock", label: "svc.lock", reply: "reply.lock" },
    { service: "lock.unlock", label: "svc.unlock", reply: "reply.unlock" },
  ],
  cover: [
    { service: "cover.open_cover", label: "svc.open", reply: "reply.open" },
    { service: "cover.close_cover", label: "svc.close", reply: "reply.close" },
    { service: "cover.stop_cover", label: "svc.stop", reply: "reply.stop" },
    { service: "cover.set_cover_position", label: "svc.position", reply: "reply.set_number", slot: "number", field: "position", suffixes: PCT_SUFFIXES },
  ],
  climate: [
    { service: "climate.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "climate.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "climate.set_temperature", label: "svc.temperature", reply: "reply.set_number", slot: "number", field: "temperature", suffixes: TEMP_SUFFIXES },
    { service: "climate.set_hvac_mode", label: "svc.hvac_mode", reply: "reply.set_option", slot: "option", field: "hvac_mode", attr: "hvac_modes", catalog: "hvac_mode" },
    { service: "climate.set_preset_mode", label: "svc.preset_mode", reply: "reply.set_option", slot: "option", field: "preset_mode", attr: "preset_modes", catalog: "preset_mode" },
    { service: "climate.set_fan_mode", label: "svc.fan_mode", reply: "reply.set_option", slot: "option", field: "fan_mode", attr: "fan_modes", catalog: "fan_mode" },
    { service: "climate.set_swing_mode", label: "svc.swing_mode", reply: "reply.set_option", slot: "option", field: "swing_mode", attr: "swing_modes" },
  ],
  fan: [
    { service: "fan.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "fan.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "fan.set_percentage", label: "svc.percentage", reply: "reply.set_number", slot: "number", field: "percentage", suffixes: PCT_SUFFIXES },
    { service: "fan.set_preset_mode", label: "svc.preset_mode", reply: "reply.set_option", slot: "option", field: "preset_mode", attr: "preset_modes", catalog: "fan_mode" },
  ],
  humidifier: [
    { service: "humidifier.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "humidifier.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "humidifier.set_humidity", label: "svc.humidity", reply: "reply.set_number", slot: "number", field: "humidity", suffixes: PCT_SUFFIXES },
    { service: "humidifier.set_mode", label: "svc.mode", reply: "reply.set_option", slot: "option", field: "mode", attr: "available_modes", catalog: "preset_mode" },
  ],
  water_heater: [
    { service: "water_heater.set_temperature", label: "svc.temperature", reply: "reply.set_number", slot: "number", field: "temperature", suffixes: TEMP_SUFFIXES },
    { service: "water_heater.set_operation_mode", label: "svc.operation_mode", reply: "reply.set_option", slot: "option", field: "operation_mode", attr: "operation_list" },
  ],
  media_player: [
    { service: "media_player.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "media_player.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "media_player.media_play", label: "svc.play", reply: "reply.play" },
    { service: "media_player.media_pause", label: "svc.pause", reply: "reply.pause" },
    { service: "media_player.media_next_track", label: "svc.next", reply: "reply.next" },
    { service: "media_player.select_source", label: "svc.source", reply: "reply.set_option", slot: "option", field: "source", attr: "source_list" },
    { service: "media_player.select_sound_mode", label: "svc.sound_mode", reply: "reply.set_option", slot: "option", field: "sound_mode", attr: "sound_mode_list" },
  ],
  vacuum: [
    { service: "vacuum.start", label: "svc.start", reply: "reply.start" },
    { service: "vacuum.pause", label: "svc.pause", reply: "reply.pause" },
    { service: "vacuum.return_to_base", label: "svc.return", reply: "reply.dock" },
    { service: "vacuum.set_fan_speed", label: "svc.fan_speed", reply: "reply.set_option", slot: "option", field: "fan_speed", attr: "fan_speed_list" },
  ],
  select: [
    { service: "select.select_option", label: "svc.select_option", reply: "reply.set_option", slot: "option", field: "option", attr: "options" },
  ],
  input_select: [
    { service: "input_select.select_option", label: "svc.select_option", reply: "reply.set_option", slot: "option", field: "option", attr: "options" },
  ],
  number: [
    { service: "number.set_value", label: "svc.set_value", reply: "reply.set_number", slot: "number", field: "value", suffixes: [] },
  ],
  input_number: [
    { service: "input_number.set_value", label: "svc.set_value", reply: "reply.set_number", slot: "number", field: "value", suffixes: [] },
  ],
  script: [{ service: "script.turn_on", label: "svc.run_script", reply: "reply.run" }],
  scene: [{ service: "scene.turn_on", label: "svc.scene", reply: "reply.scene" }],
  sensor: [{ service: "sensor.read", label: "svc.query", reply: "reply.query" }],
  binary_sensor: [{ service: "binary_sensor.read", label: "svc.query", reply: "reply.query" }],
};

/** "Set" commands (value from a list or a number) live in the Attribute commands section since 1.3.2. */
const ATTR_DEFS = Object.fromEntries(
  Object.entries(DOMAIN_SERVICES).map(([dom, list]) => [dom, list.filter((d) => d.slot)])
);
const COLOR_MODES = ["hs", "rgb", "rgbw", "rgbww", "xy"];

/** Lower-case, diacritics-free text for search and duplicate checks. */
function foldText(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s{}%.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const GROUP_COMMAND_SERVICES = [
  { service: "light.turn_on", domain: "light", label: "grp.light_on" },
  { service: "light.turn_off", domain: "light", label: "grp.light_off" },
  { service: "switch.turn_on", domain: "switch", label: "grp.switch_on" },
  { service: "switch.turn_off", domain: "switch", label: "grp.switch_off" },
];

class LexiAssistPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._narrow = false;
    this._workspace = null;
    this._stats = { phrase_count: 0, collision_count: 0, build_time_ms: 0 };
    this._haEntities = [];
    this._conversationAgents = [];
    this._availableLanguages = [];
    this._detectedLanguage = {};
    this._selectedLangPack = "";
    this._combinations = { total: 0, phrases: [], automations_yaml: "", collisions: [] };

    try {
      this._uiLangPref = window.localStorage.getItem("lexi_assist_ui_lang") || "auto";
    } catch {
      this._uiLangPref = "auto";
    }

    this._tab = "entities";
    this._entFilter = "all";
    try {
      this._entSort = window.localStorage.getItem("lexi_assist_ent_sort") || "newest";
    } catch {
      this._entSort = "newest";
    }
    this._selectedEntIdx = 0;
    this._selectedGrpIdx = 0;
    this._selectedAttrIdx = 0;
    this._grpEntitySearch = "";
    this._entQuery = "";
    this._dirty = new Set(); // "ent:<id>" | "grp:<id>" | "attr:<id>" edited since the last save
    this._saveCheck = null;
    this._comboSubtab = "phrases";

    this._modal = null; // null | "command" | "entity"
    this._cmdDomain = "light";
    this._cmdDraft = null;
    this._entSearch = "";
    this._entSelected = "";
    this._entMode = "active";
    this._entDirectService = "script.turn_on";
    this._entAliases = "";
    this._entResponse = "";

    this._testText = "";
    this._testResult = null;
    this._saving = false;
    this._statusMsg = "";

    // Properties assigned before the element was upgraded (as HA's panel loader may do) are own
    // properties that shadow our setters: re-apply them through the setters.
    for (const prop of ["narrow", "panel", "route", "hass"]) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const value = this[prop];
        delete this[prop];
        this[prop] = value;
      }
    }
  }

  set narrow(value) {
    this._narrow = Boolean(value);
  }

  set hass(hass) {
    const firstLoad = !this._hass;
    this._hass = hass;
    if (firstLoad) {
      this._loadWorkspace();
    }
  }

  // ---------- i18n helpers ----------

  /** Active panel UI language (user override or Home Assistant profile language). */
  get _uiLang() {
    const haLang =
      (this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en";
    return resolveUiLanguage(this._uiLangPref, haLang);
  }

  /** Voice (lexicon) language — used for spoken examples, default replies and the option database. */
  get _voiceLang() {
    const code =
      (this._workspace && this._workspace.settings && this._workspace.settings.languageCode) || "";
    return code || this._uiLang;
  }

  /** Translate a UI string. vars are inserted with %{name}. */
  _t(key, vars) {
    return translate(this._uiLang, key, vars);
  }

  /** Spoken example / default reply in the voice language (falls back to UI language, then English). */
  _ex(key, vars) {
    const lang = hasLanguage(this._voiceLang) ? this._voiceLang : this._uiLang;
    return translate(lang, key, vars);
  }

  _eg(key) {
    return this._t("common.eg") + " " + this._ex(key);
  }

  // ---------- data helpers ----------

  /** Always returns the freshest live entity list from hass.states enriched with Area metadata. */
  _getLiveEntities() {
    if (this._hass && this._hass.states) {
      const areaById = new Map();
      (this._haEntities || []).forEach((item) => {
        if (item.entity_id && item.area) areaById.set(item.entity_id, item.area);
      });
      return Object.values(this._hass.states)
        .map((st) => ({
          entity_id: st.entity_id,
          domain: st.entity_id.split(".")[0],
          friendly_name: (st.attributes && st.attributes.friendly_name) || st.entity_id,
          state: st.state,
          unit: (st.attributes && st.attributes.unit_of_measurement) || "",
          area: areaById.get(st.entity_id) || "",
        }))
        .sort((a, b) => a.entity_id.localeCompare(b.entity_id));
    }
    return this._haEntities || [];
  }

  /** Live list of allowed values for an entity attribute (e.g. effect_list, hvac_modes). */
  _getLiveOptions(entityId, attr) {
    if (!attr || !this._hass || !this._hass.states) return [];
    const st = this._hass.states[entityId];
    const list = st && st.attributes ? st.attributes[attr] : null;
    return Array.isArray(list) ? list.map((v) => String(v)).filter(Boolean) : [];
  }

  _getEntityTimestamp(ent, originalIdx, total) {
    if (typeof ent.createdAt === "number" && Number.isFinite(ent.createdAt)) {
      return ent.createdAt;
    }
    const m = String(ent.id || "").match(/^ent-(\d{10,})/);
    if (m) return Number(m[1]);
    return total - originalIdx;
  }

  _serviceDef(domain, service) {
    return (DOMAIN_SERVICES[domain] || []).find((x) => x.service === service) || null;
  }

  /** Label for a command: built-in label translated, otherwise its stored name. */
  _actionLabel(action, domain) {
    const def = this._serviceDef(domain, action.service);
    return def ? this._t(def.label) : action.name || action.service;
  }

  _shownService(action) {
    if (!action.callService || action.callService === action.service) return action.service;
    return action.callService + (action.slotField ? " (" + action.slotField + ")" : "");
  }

  async _loadWorkspace() {
    if (!this._hass) return;
    try {
      await _depsReady;
    } catch (err) {
      this.shadowRoot.innerHTML =
        '<div style="padding:24px;color:var(--primary-text-color,inherit)">LexiAssist: panel files failed to load (' +
        this._escapeHtml(err.message || err) +
        "). Clear the browser cache and reload.</div>";
      return;
    }
    try {
      const res = await this._hass.callWS({ type: "lexi_assist/get_workspace" });
      this._workspace = res.workspace;
      if (this._workspace && !Array.isArray(this._workspace.groupCommands)) {
        this._workspace.groupCommands = [];
      }
      if (this._workspace && !Array.isArray(this._workspace.attributeCommands)) {
        this._workspace.attributeCommands = [];
      }
      this._stats = res.stats;
      this._haEntities = res.ha_entities || [];
      this._conversationAgents = res.conversation_agents || [];
      this._availableLanguages = res.available_languages || [];
      this._detectedLanguage = res.detected_language || {};
      this._selectedLangPack =
        (res.workspace && res.workspace.settings && res.workspace.settings.languageCode) ||
        this._detectedLanguage.preset_code ||
        "custom";
      this._render();
    } catch (err) {
      this._statusMsg = this._t("status.load_error") + " " + (err.message || err);
      this._render();
    }
  }

  async _applyLanguagePack(languageCode) {
    if (!this._hass || !languageCode) return;
    this._saving = true;
    this._render();
    try {
      const res = await this._hass.callWS({
        type: "lexi_assist/apply_language_pack",
        language_code: languageCode,
        replace_actions: true,
      });
      this._workspace = res.workspace;
      this._stats = res.stats;
      this._selectedLangPack = languageCode;
      this._statusMsg = this._t("status.lang_loaded", {
        code: languageCode,
        count: res.stats.phrase_count,
      });
    } catch (err) {
      this._statusMsg = this._t("status.lang_failed") + " " + (err.message || err);
    } finally {
      this._saving = false;
      this._render();
    }
  }

  async _loadCombinations() {
    if (!this._hass) return;
    try {
      this._combinations = await this._hass.callWS({
        type: "lexi_assist/get_combinations",
        limit: 400,
      });
      this._render();
    } catch (err) {
      this._statusMsg = this._t("status.combo_error") + " " + (err.message || err);
      this._render();
    }
  }

  async _saveWorkspace(force = false) {
    if (!this._hass || !this._workspace) return;
    const issues = this._collectSaveIssues(this._workspace);
    if (issues.errors.length || (!force && issues.warnings.length)) {
      this._saveCheck = issues;
      this._modal = "savecheck";
      this._render();
      return;
    }
    this._saving = true;
    this._render();
    try {
      const res = await this._hass.callWS({
        type: "lexi_assist/save_workspace",
        // keys starting with "_" (copy markers) are panel-only
        workspace: JSON.parse(JSON.stringify(this._workspace, (k, v) => (k.startsWith("_") ? undefined : v))),
      });
      this._dirty.clear();
      ["entities", "groupCommands", "attributeCommands"].forEach((key) =>
        (this._workspace[key] || []).forEach((rec) => delete rec._copyOf)
      );
      this._stats = res.stats;
      this._statusMsg = this._t("status.saved", {
        count: res.stats.phrase_count,
        ms: res.stats.build_time_ms,
      });
      if (this._tab === "combinations") {
        await this._loadCombinations();
      }
    } catch (err) {
      this._statusMsg = this._t("status.save_failed") + " " + (err.message || err);
    } finally {
      this._saving = false;
      this._render();
    }
  }

  async _runTest(executeReal) {
    if (!this._hass || !this._testText.trim()) return;
    try {
      this._testResult = await this._hass.callWS({
        type: "lexi_assist/test_phrase",
        text: this._testText.trim(),
        execute: Boolean(executeReal),
      });
      this._render();
    } catch (err) {
      this._statusMsg = this._t("status.test_error") + " " + (err.message || err);
      this._render();
    }
  }

  _escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _splitCsv(str) {
    return String(str || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  _isDirectDefaultDomain(dom) {
    return ["script", "scene", "button", "input_button", "automation"].includes(
      String(dom || "").toLowerCase()
    );
  }

  _defaultDirectService(dom) {
    const d = String(dom || "").toLowerCase().trim();
    if (d === "script") return "script.turn_on";
    if (d === "scene") return "scene.turn_on";
    if (d === "button") return "button.press";
    if (d === "input_button") return "input_button.press";
    if (d === "automation") return "automation.trigger";
    if (d === "vacuum") return "vacuum.start";
    if (!d || d === "custom") return "homeassistant.turn_on";
    return d + ".turn_on";
  }

  _aliasLabelFor(mode) {
    return mode === "direct"
      ? this._t("ent.alias_direct")
      : mode === "passive"
        ? this._t("ent.alias_passive")
        : this._t("ent.alias_active");
  }

  _aliasPlaceholderFor(mode) {
    return mode === "direct"
      ? this._eg("ex.direct_phrases")
      : mode === "passive"
        ? this._eg("ex.passive_phrases")
        : this._eg("ex.entity_aliases");
  }

  _respPlaceholderFor(mode) {
    return mode === "passive"
      ? this._eg("ex.passive_reply")
      : this._t("ent.reply_silent_hint") + " " + this._eg("ex.done_reply");
  }

  _syncEntityModalFields() {
    const modeSel = this.shadowRoot.getElementById("entModeSel");
    if (modeSel) modeSel.value = this._entMode;

    const svcWrap = this.shadowRoot.getElementById("entDirectSvcWrap");
    if (svcWrap) svcWrap.style.display = this._entMode === "direct" ? "block" : "none";

    const svcInp = this.shadowRoot.getElementById("entDirectSvcInput");
    if (svcInp && this._entDirectService) svcInp.value = this._entDirectService;

    const aliasLabel = this.shadowRoot.getElementById("entAliasLabel");
    if (aliasLabel) aliasLabel.textContent = this._aliasLabelFor(this._entMode);

    const aliasInp = this.shadowRoot.getElementById("entAliasInput");
    if (aliasInp) aliasInp.placeholder = this._aliasPlaceholderFor(this._entMode);

    const respLabel = this.shadowRoot.getElementById("entRespLabel");
    if (respLabel) {
      respLabel.textContent =
        this._entMode === "passive" ? this._t("ent.resp_passive") : this._t("ent.resp_optional");
    }

    const respInp = this.shadowRoot.getElementById("entRespInput");
    if (respInp) respInp.placeholder = this._respPlaceholderFor(this._entMode);
  }

  _updateEntitySuggestionsDom() {
    const box = this.shadowRoot.getElementById("entSuggestionsBox");
    if (!box) return;
    const q = this._entSearch.trim().toLowerCase();
    const all = this._getLiveEntities();
    const matches = all
      .filter(
        (e) =>
          !q ||
          e.entity_id.toLowerCase().includes(q) ||
          (e.friendly_name || "").toLowerCase().includes(q) ||
          (e.area || "").toLowerCase().includes(q)
      )
      .slice(0, 15);

    if (matches.length === 0) {
      box.innerHTML =
        '<div style="padding:10px;font-size:12px;color:var(--secondary-text-color,#64748b)">' +
        this._escapeHtml(this._t("ent.no_match")) +
        "</div>";
      return;
    }

    box.innerHTML = matches
      .map(
        (m) =>
          '<button type="button" class="sugg-item" data-pick-ent="' +
          this._escapeHtml(m.entity_id) +
          '">' +
          '<div><strong>' +
          this._escapeHtml(m.entity_id) +
          "</strong>" +
          (m.area ? ' <span class="muted">· ' + this._escapeHtml(m.area) + "</span>" : "") +
          '<div class="muted">' +
          this._escapeHtml(m.friendly_name) +
          "</div></div>" +
          '<span class="mono muted">' +
          this._escapeHtml(m.state) +
          (m.unit ? " " + this._escapeHtml(m.unit) : "") +
          "</span></button>"
      )
      .join("");

    box.querySelectorAll("[data-pick-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-pick-ent");
        this._entSelected = eid;
        this._entSearch = eid;
        const dom = eid.split(".")[0];
        this._entMode =
          dom === "sensor" || dom === "binary_sensor"
            ? "passive"
            : this._isDirectDefaultDomain(dom)
              ? "direct"
              : "active";
        this._entDirectService = this._defaultDirectService(dom);
        const inp = this.shadowRoot.getElementById("entSearchInput");
        if (inp) inp.value = eid;
        this._syncEntityModalFields();
        box.innerHTML =
          '<div style="padding:8px 10px;font-size:12px;color:var(--primary-color,#0369a1)">' +
          this._escapeHtml(this._t("ent.selected")) +
          " <strong>" +
          this._escapeHtml(eid) +
          "</strong></div>";
      };
    });
  }

  _updateGroupSelectedChipsDom(ws) {
    const chipsBox = this.shadowRoot.getElementById("grpSelectedChips");
    const countEl = this.shadowRoot.getElementById("grpSelectedCount");
    const listCountEl = this.shadowRoot.querySelector(
      '[data-grp-count="' + this._selectedGrpIdx + '"]'
    );
    const grp = (ws.groupCommands || [])[this._selectedGrpIdx];
    if (!grp) return;
    const selectedIds = grp.entityIds || [];
    if (countEl) countEl.textContent = String(selectedIds.length);
    if (listCountEl) {
      listCountEl.textContent = this._t("grp.entity_count", { count: selectedIds.length });
    }
    if (!chipsBox) return;

    if (!selectedIds.length) {
      chipsBox.innerHTML =
        '<div class="muted" style="font-size:12px;">' + this._escapeHtml(this._t("grp.none_selected")) + "</div>";
      return;
    }

    chipsBox.innerHTML = selectedIds
      .map(
        (eid) =>
          '<span class="chip"><span class="mono">' +
          this._escapeHtml(eid) +
          '</span><button type="button" class="chip-x" data-remove-grp-ent="' +
          this._escapeHtml(eid) +
          '" title="' +
          this._escapeHtml(this._t("common.remove")) +
          '">×</button></span>'
      )
      .join("");

    chipsBox.querySelectorAll("[data-remove-grp-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-remove-grp-ent");
        grp.entityIds = (grp.entityIds || []).filter((x) => x !== eid);
        this._updateGroupSelectedChipsDom(ws);
        this._updateGroupEntityPickerDom(ws);
      };
    });
  }

  _updateGroupEntityPickerDom(ws) {
    const box = this.shadowRoot.getElementById("grpEntityPickerBox");
    const grp = (ws.groupCommands || [])[this._selectedGrpIdx];
    if (!box || !grp) return;

    const targetDomain = String(grp.service || "light.turn_off").startsWith("switch.")
      ? "switch"
      : "light";
    const q = this._grpEntitySearch.trim().toLowerCase();
    const selectedSet = new Set(grp.entityIds || []);
    const all = this._getLiveEntities().filter((e) => e.domain === targetDomain);
    const matches = all.filter(
      (e) =>
        !q ||
        e.entity_id.toLowerCase().includes(q) ||
        (e.friendly_name || "").toLowerCase().includes(q) ||
        (e.area || "").toLowerCase().includes(q)
    );

    if (matches.length === 0) {
      box.innerHTML =
        '<div style="padding:10px;font-size:12px;color:var(--secondary-text-color,#64748b)">' +
        this._escapeHtml(this._t("grp.no_entities", { domain: targetDomain + ".*" })) +
        "</div>";
      return;
    }

    box.innerHTML = matches
      .slice(0, 60)
      .map((m) => {
        const isSel = selectedSet.has(m.entity_id);
        return (
          '<button type="button" class="sugg-item ' +
          (isSel ? "sugg-selected" : "") +
          '" data-toggle-grp-ent="' +
          this._escapeHtml(m.entity_id) +
          '">' +
          '<div><strong>' +
          this._escapeHtml(m.friendly_name) +
          "</strong>" +
          (m.area ? ' <span class="muted">· ' + this._escapeHtml(m.area) + "</span>" : "") +
          '<div class="mono muted">' +
          this._escapeHtml(m.entity_id) +
          "</div></div>" +
          '<span style="font-weight:600;font-size:12px;color:' +
          (isSel ? "var(--primary-color,#0369a1)" : "var(--secondary-text-color,#64748b)") +
          '">' +
          this._escapeHtml(isSel ? "✓ " + this._t("grp.selected") : "+ " + this._t("common.add")) +
          "</span></button>"
        );
      })
      .join("");

    box.querySelectorAll("[data-toggle-grp-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-toggle-grp-ent");
        grp.entityIds = grp.entityIds || [];
        this._markDirty("grp", grp);
        if (grp.entityIds.includes(eid)) {
          grp.entityIds = grp.entityIds.filter((x) => x !== eid);
        } else {
          grp.entityIds.push(eid);
        }
        this._updateGroupSelectedChipsDom(ws);
        this._updateGroupEntityPickerDom(ws);
      };
    });
  }

  // ---------- command modal draft ----------

  /** Domains offered in the command editor: built-in ones plus every domain present in this HA. */
  _commandDomains() {
    const builtIn = this._commandBuiltInDomains();
    const set = new Set(builtIn);
    this._getLiveEntities().forEach((e) => set.add(e.domain));
    ((this._workspace && this._workspace.actions) || []).forEach((a) =>
      (a.domains || []).forEach((d) => set.add(d))
    );
    const extra = [...set].filter((d) => !builtIn.includes(d)).sort();
    return [...builtIn, ...extra];
  }

  /** Domains with built-in on/off-style commands (set commands live in the attribute section). */
  _commandBuiltInDomains() {
    return Object.keys(DOMAIN_SERVICES).filter((d) => DOMAIN_SERVICES[d].some((x) => !x.slot));
  }

  /** Build an editable draft of every command (built-in + custom) for the selected domain. */
  _initCmdDraft(ws) {
    const dom = this._cmdDomain;
    const builtIn = (DOMAIN_SERVICES[dom] || []).filter((d) => !d.slot);
    const actions = (ws.actions || []).filter((a) => (a.domains || []).includes(dom));
    const items = builtIn.map((def) => {
      const existing = actions.find((a) => a.service === def.service);
      return {
        builtIn: true,
        def,
        service: def.service,
        phrases: existing ? (existing.phrases || []).join(", ") : "",
        reply: existing ? existing.responseTemplate ?? "" : this._ex(def.reply),
        options:
          def.slot === "option"
            ? JSON.parse(JSON.stringify((existing && existing.slotOptions) || []))
            : [],
      };
    });
    actions
      .filter((a) => !builtIn.some((d) => d.service === a.service))
      .forEach((a) => {
        items.push({
          builtIn: false,
          service: a.service,
          name: a.name || "",
          callService: a.callService || a.service,
          slot: a.slotType === "option" ? "option" : a.requiresNumber ? "number" : "none",
          dataTemplate: a.serviceDataTemplate || "{}",
          attr: a.slotAttribute || "",
          phrases: (a.phrases || []).join(", "),
          reply: a.responseTemplate || "",
          options: JSON.parse(JSON.stringify(a.slotOptions || [])),
        });
      });
    this._cmdDraft = { domain: dom, items };
  }

  _addCustomDraftItem() {
    const dom = this._cmdDomain;
    this._cmdDraft.items.push({
      builtIn: false,
      isNew: true,
      service: "",
      name: "",
      callService: dom + ".",
      slot: "none",
      dataTemplate: "{}",
      attr: "",
      phrases: "",
      reply: "",
      options: [],
    });
  }

  /** Persist the command draft into ws.actions. */
  _commitCmdDraft(ws) {
    const dom = this._cmdDraft.domain;
    const errors = [];
    this._cmdDraft.items.forEach((item) => {
      const phrases = this._splitCsv(item.phrases);
      const reply = String(item.reply || "").trim();
      const options = (item.options || [])
        .map((o) => ({
          value: String(o.value || "").trim(),
          phrases: Array.isArray(o.phrases) ? o.phrases : this._splitCsv(o.phrases),
        }))
        .filter((o) => o.value);

      let record;
      if (item.builtIn) {
        const def = item.def;
        record = {
          name: this._t(def.label),
          intentType: dom === "sensor" || dom === "binary_sensor" ? "query" : "service",
          service: def.service,
          serviceDataTemplate:
            def.slot === "number"
              ? JSON.stringify({ [def.field]: "{number}" })
              : def.slot === "option"
                ? JSON.stringify({ [def.field]: "{option}" })
                : "{}",
          requiresNumber: def.slot === "number",
          numberSuffixes: def.slot === "number" ? def.suffixes || [] : [],
        };
        if (def.call) record.callService = def.call;
        if (def.slot === "option") {
          Object.assign(record, {
            slotType: "option",
            slotField: def.field,
            slotAttribute: def.attr || "",
            slotCatalog: def.catalog || "",
            slotOptions: options,
          });
        }
      } else {
        const call = String(item.callService || "").trim();
        if (!phrases.length && item.isNew) return;
        if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(call)) {
          if (phrases.length) errors.push(call || "?");
          return;
        }
        let tpl = String(item.dataTemplate || "{}").trim() || "{}";
        try {
          JSON.parse(tpl);
        } catch {
          errors.push(call + " (JSON)");
          return;
        }
        item.slot = "none"; // value commands are attribute commands since 1.3.2
        const serviceId = item.service || call + "@" + Math.random().toString(36).slice(2, 7);
        item.service = serviceId;
        record = {
          name: String(item.name || "").trim() || call,
          intentType: "service",
          service: serviceId,
          callService: call,
          serviceDataTemplate: tpl,
          requiresNumber: item.slot === "number",
          numberSuffixes: item.slot === "number" ? [...TEMP_SUFFIXES, ...PCT_SUFFIXES] : [],
        };
        if (item.slot === "option") {
          let field = "";
          try {
            const parsed = JSON.parse(tpl);
            field = Object.keys(parsed).find((k) => String(parsed[k]).includes("{option}")) || "";
          } catch {}
          Object.assign(record, {
            slotType: "option",
            slotField: field,
            slotAttribute: String(item.attr || "").trim(),
            slotOptions: options,
          });
        }
      }

      const idx = (ws.actions || []).findIndex(
        (a) => a.service === record.service && (a.domains || []).includes(dom)
      );
      if (idx >= 0) {
        if (phrases.length) {
          const prev = ws.actions[idx];
          ws.actions[idx] = {
            ...prev,
            ...record,
            // keep a user-edited data template of built-in commands when it still has the slot
            serviceDataTemplate:
              item.builtIn && prev.serviceDataTemplate && prev.serviceDataTemplate !== "{}" &&
              (!record.requiresNumber || prev.serviceDataTemplate.includes("{number}")) &&
              (record.slotType !== "option" || prev.serviceDataTemplate.includes("{option}"))
                ? prev.serviceDataTemplate
                : record.serviceDataTemplate,
            phrases,
            responseTemplate: reply,
          };
        } else {
          ws.actions.splice(idx, 1);
        }
      } else if (phrases.length) {
        ws.actions.push({
          id: "act-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5),
          domains: [dom],
          ...record,
          phrases,
          responseTemplate: reply,
          enabled: true,
        });
      }
    });
    return errors;
  }

  _render() {
    const ws = this._workspace;
    if (!ws) {
      this.shadowRoot.innerHTML =
        '<div style="padding:24px;font-family:var(--paper-font-body1_-_font-family,sans-serif)">' +
        this._escapeHtml(this._t("common.loading")) +
        "</div>";
      return;
    }

    const liveEntities = this._getLiveEntities();
    const activeCount = (ws.entities || []).filter((e) => e.mode !== "passive" && e.mode !== "direct").length;
    const directCount = (ws.entities || []).filter((e) => e.mode === "direct").length;
    const passiveCount = (ws.entities || []).filter((e) => e.mode === "passive").length;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          min-height: 100vh;
          background: var(--primary-background-color, #f8fafc);
          color: var(--primary-text-color, #0f172a);
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
        }
        * { box-sizing: border-box; }
        .topbar {
          display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
          gap: 12px; padding: 14px 24px;
          background: var(--app-header-background-color, var(--card-background-color, #ffffff));
          border-bottom: 1px solid var(--divider-color, #e2e8f0);
        }
        .brand-row { display: flex; align-items: center; gap: 12px; }
        .menu-btn {
          background: none; border: 1px solid var(--divider-color, #cbd5e1);
          color: inherit; border-radius: 6px; padding: 6px 10px; cursor: pointer; font-size: 14px;
        }
        .title { font-size: 18px; font-weight: 700; margin: 0; }
        .meta { font-size: 12px; color: var(--secondary-text-color, #64748b); margin-top: 2px; }
        .actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .btn {
          background: var(--primary-color, #0369a1); color: #ffffff;
          border: none; border-radius: 7px; padding: 8px 14px;
          font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap;
        }
        .btn:hover { opacity: 0.92; }
        .btn-sec {
          background: var(--card-background-color, #ffffff);
          color: var(--primary-text-color, #0f172a);
          border: 1px solid var(--divider-color, #cbd5e1);
        }
        .btn-sm { padding: 5px 10px; font-size: 12px; font-weight: 500; }
        .btn-danger {
          background: transparent; color: #dc2626;
          border: 1px solid rgba(220,38,38,0.3);
        }
        .tabs {
          display: flex; gap: 20px; padding: 0 24px; overflow-x: auto;
          background: var(--card-background-color, #ffffff);
          border-bottom: 1px solid var(--divider-color, #e2e8f0);
        }
        .tab {
          background: none; border: none; border-bottom: 2px solid transparent;
          padding: 12px 2px; font-size: 14px; font-weight: 500;
          color: var(--secondary-text-color, #64748b); cursor: pointer; white-space: nowrap;
        }
        .tab.active {
          color: var(--primary-color, #0369a1);
          border-bottom-color: var(--primary-color, #0369a1);
          font-weight: 600;
        }
        .content { max-width: 1200px; margin: 0 auto; padding: 24px; }
        .stats {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 16px; padding-bottom: 20px; margin-bottom: 20px;
          border-bottom: 1px solid var(--divider-color, #e2e8f0);
        }
        .stat-label { font-size: 12px; color: var(--secondary-text-color, #64748b); }
        .stat-val { font-size: 22px; font-weight: 700; font-family: monospace; margin-top: 2px; }
        .card {
          background: var(--card-background-color, #ffffff);
          border: 1px solid var(--divider-color, #e2e8f0);
          border-radius: 10px; padding: 18px; margin-bottom: 14px;
        }
        .split { display: grid; grid-template-columns: 340px 1fr; gap: 20px; align-items: start; }
        @media (max-width: 860px) { .split { grid-template-columns: 1fr; } }
        .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        @media (max-width: 640px) { .grid2 { grid-template-columns: 1fr; } }
        .domain-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
        .domain-card {
          text-align: left; width: 100%; cursor: pointer;
          background: var(--card-background-color, #ffffff);
          border: 1px solid var(--divider-color, #e2e8f0);
          border-radius: 10px; padding: 14px; color: inherit;
        }
        .domain-card:hover { border-color: var(--primary-color, #0369a1); }
        .list-btn {
          width: 100%; text-align: left; background: none; border: none;
          border-bottom: 1px solid var(--divider-color, #e2e8f0);
          padding: 12px 14px; cursor: pointer; color: inherit;
        }
        .list-btn.active { background: rgba(3, 105, 161, 0.08); }
        label { display: block; font-size: 12px; font-weight: 500; color: var(--secondary-text-color, #64748b); margin-bottom: 4px; }
        input, select, textarea {
          width: 100%; padding: 8px 10px;
          border: 1px solid var(--divider-color, #cbd5e1);
          border-radius: 7px; font-size: 13px;
          background: var(--primary-background-color, #f8fafc);
          color: var(--primary-text-color, #0f172a);
        }
        .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        .muted { font-size: 12px; color: var(--secondary-text-color, #64748b); }
        .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
        .seg { display: inline-flex; gap: 4px; padding: 4px; background: var(--primary-background-color, #f1f5f9); border-radius: 8px; }
        .seg button { border: none; background: transparent; padding: 6px 12px; font-size: 12px; font-weight: 500; border-radius: 6px; cursor: pointer; color: var(--secondary-text-color, #64748b); }
        .seg button.active { background: var(--card-background-color, #fff); color: var(--primary-text-color, #0f172a); font-weight: 600; }
        .backdrop {
          position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55);
          display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 99;
        }
        .modal {
          width: 100%; max-width: 760px; max-height: 88vh; overflow: auto;
          background: var(--card-background-color, #ffffff);
          border: 1px solid var(--divider-color, #e2e8f0);
          border-radius: 12px; padding: 20px;
        }
        .sugg { max-height: 200px; overflow: auto; border: 1px solid var(--divider-color, #e2e8f0); border-radius: 7px; margin-top: 6px; }
        .sugg-item {
          width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px;
          text-align: left; background: none; border: none; border-bottom: 1px solid var(--divider-color, #e2e8f0);
          padding: 9px 12px; cursor: pointer; color: inherit; font-size: 12px;
        }
        .sugg-item:hover { background: rgba(3, 105, 161, 0.08); }
        .sugg-selected { background: rgba(3, 105, 161, 0.12); }
        .chip-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
        .chip {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 8px; border-radius: 6px; font-size: 12px;
          background: rgba(3, 105, 161, 0.1); color: var(--primary-color, #0369a1);
          border: 1px solid rgba(3, 105, 161, 0.25);
        }
        button.chip { cursor: pointer; }
        .chip.used { opacity: 0.45; }
        .chip-x {
          background: none; border: none; color: inherit; cursor: pointer;
          font-size: 14px; line-height: 1; padding: 0 2px; font-weight: 700;
        }
        .opt-row { display: grid; grid-template-columns: 170px 1fr auto; gap: 8px; align-items: center; margin-bottom: 6px; }
        .opt-row.off input:not([type=checkbox]) { opacity: 0.5; }
        @media (max-width: 640px) { .opt-row { grid-template-columns: 1fr; } }
        .slot-box { border: 1px dashed var(--divider-color, #cbd5e1); border-radius: 8px; padding: 10px; margin-top: 10px; }
        .badge-copy { background: rgba(217,119,6,0.14); color: #b45309; }
        .warn-list { margin: 8px 0 0; padding-left: 18px; font-size: 13px; }
        .warn-list li { margin-bottom: 6px; }
        .badge { display: inline-block; font-size: 11px; padding: 1px 6px; border-radius: 5px; background: rgba(3,105,161,0.1); color: var(--primary-color,#0369a1); margin-left: 6px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th, td { text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--divider-color, #e2e8f0); }
        th { font-size: 12px; color: var(--secondary-text-color, #64748b); }
        pre { background: var(--primary-background-color, #f1f5f9); padding: 14px; border-radius: 8px; overflow: auto; font-size: 12px; max-height: 460px; }
      </style>

      <div class="topbar">
        <div class="brand-row">
          ${this._narrow ? '<button class="menu-btn" id="haMenuBtn">☰</button>' : ""}
          <img src="/lexi_assist_static/icon.png" alt="LexiAssist" style="width:32px;height:32px;border-radius:8px;flex-shrink:0;" onerror="this.style.display='none'" />
          <div>
            <h1 class="title">LexiAssist Voice Lexicon</h1>
            <div class="meta">${this._escapeHtml(this._t("top.connected", { count: liveEntities.length }))}</div>
          </div>
        </div>
        <div class="actions">
          ${this._statusMsg ? '<span style="font-size:12px;color:var(--primary-color,#0369a1);">' + this._escapeHtml(this._statusMsg) + "</span>" : ""}
          <select id="uiLangSel" title="${this._escapeHtml(this._t("top.ui_language"))}" style="width:auto;padding:6px 8px;font-size:12px;">
            <option value="auto" ${this._uiLangPref === "auto" ? "selected" : ""}>🌐 ${this._escapeHtml(this._t("top.ui_auto"))}</option>
            ${UI_LANGUAGES.map((l) => '<option value="' + l.code + '"' + (this._uiLangPref === l.code ? " selected" : "") + ">" + this._escapeHtml(l.label) + "</option>").join("")}
          </select>
          <button class="btn btn-sec" id="openCmdModal">+ ${this._escapeHtml(this._t("top.add_command"))}</button>
          <button class="btn btn-sec" id="openEntModal">+ ${this._escapeHtml(this._t("top.add_entity"))}</button>
          <button class="btn" id="saveBtn">${this._escapeHtml(this._saving ? this._t("top.saving") : this._t("top.save"))}</button>
        </div>
      </div>

      <div class="tabs">
        <button class="tab ${this._tab === "entities" ? "active" : ""}" data-tab="entities">${this._escapeHtml(this._t("tab.entities"))} (${(ws.entities || []).length})</button>
        <button class="tab ${this._tab === "groups" ? "active" : ""}" data-tab="groups">${this._escapeHtml(this._t("tab.groups"))} (${(ws.groupCommands || []).length})</button>
        <button class="tab ${this._tab === "attributes" ? "active" : ""}" data-tab="attributes">${this._escapeHtml(this._t("tab.attributes"))} (${(ws.attributeCommands || []).length})</button>
        <button class="tab ${this._tab === "commands" ? "active" : ""}" data-tab="commands">${this._escapeHtml(this._t("tab.commands"))} (${(ws.actions || []).length})</button>
        <button class="tab ${this._tab === "combinations" ? "active" : ""}" data-tab="combinations">${this._escapeHtml(this._t("tab.combinations"))} (${this._stats.phrase_count})</button>
        <button class="tab ${this._tab === "tester" ? "active" : ""}" data-tab="tester">${this._escapeHtml(this._t("tab.tester"))}</button>
      </div>

      <div class="content">
        <div class="stats">
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.combinations"))}</div><div class="stat-val">${this._stats.phrase_count}</div><div class="muted">${this._escapeHtml(this._t("stat.compiled", { ms: this._stats.build_time_ms }))}</div></div>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.entities"))}</div><div class="stat-val">${(ws.entities || []).length}</div><div class="muted">${this._escapeHtml(this._t("stat.entity_split", { active: activeCount, direct: directCount, passive: passiveCount }))}</div></div>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.groups"))}</div><div class="stat-val">${(ws.groupCommands || []).length}</div><div class="muted">${this._escapeHtml(this._t("stat.groups_hint"))}</div></div>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.collisions"))}</div><div class="stat-val">${this._stats.collision_count}</div><div class="muted">${this._escapeHtml(this._stats.collision_count === 0 ? this._t("stat.clean") : this._t("stat.review"))}</div></div>
        </div>

        ${this._tab === "entities" ? this._renderEntitiesTab(ws) : ""}
        ${this._tab === "groups" ? this._renderGroupsTab(ws) : ""}
        ${this._tab === "attributes" ? this._renderAttributesTab(ws) : ""}
        ${this._tab === "commands" ? this._renderCommandsTab(ws) : ""}
        ${this._tab === "combinations" ? this._renderCombinationsTab() : ""}
        ${this._tab === "tester" ? this._renderTesterTab() : ""}
      </div>

      ${this._modal === "command" ? this._renderCommandModal(ws) : ""}
      ${this._modal === "entity" ? this._renderEntityModal(liveEntities.length) : ""}
      ${this._modal === "savecheck" ? this._renderSaveCheckModal() : ""}
      <datalist id="haEntList">${liveEntities.map((e) => '<option value="' + this._escapeHtml(e.entity_id) + '">' + this._escapeHtml(e.friendly_name) + "</option>").join("")}</datalist>
    `;

    this._bindEvents(ws);
    if (this._modal === "entity") {
      this._updateEntitySuggestionsDom();
    }
    if (this._tab === "groups") {
      this._updateGroupSelectedChipsDom(ws);
      this._updateGroupEntityPickerDom(ws);
    }
  }

  _bindEvents(ws) {
    const $ = (id) => this.shadowRoot.getElementById(id);
    const $$ = (sel) => this.shadowRoot.querySelectorAll(sel);

    const menuBtn = $("haMenuBtn");
    if (menuBtn) {
      menuBtn.onclick = () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    }
    const uiLangSel = $("uiLangSel");
    if (uiLangSel) {
      uiLangSel.onchange = (e) => {
        this._uiLangPref = e.target.value;
        this._statusMsg = "";
        try {
          window.localStorage.setItem("lexi_assist_ui_lang", this._uiLangPref);
        } catch {}
        this._render();
      };
    }
    $("saveBtn").onclick = () => this._saveWorkspace();
    $("openCmdModal").onclick = () => {
      this._modal = "command";
      this._initCmdDraft(ws);
      this._render();
    };
    $("openEntModal").onclick = () => {
      this._modal = "entity";
      this._entSearch = "";
      this._entSelected = "";
      this._entAliases = "";
      this._entResponse = "";
      this._entMode = "active";
      this._entDirectService = "script.turn_on";
      this._render();
    };

    $$("[data-tab]").forEach((btn) => {
      btn.onclick = () => {
        this._tab = btn.getAttribute("data-tab");
        if (this._tab === "combinations") {
          this._loadCombinations();
        } else {
          this._render();
        }
      };
    });

    // Entities tab
    $$("[data-ent-filter]").forEach((b) => {
      b.onclick = () => { this._entFilter = b.getAttribute("data-ent-filter"); this._render(); };
    });
    const entSortSel = $("entSortSel");
    if (entSortSel) {
      entSortSel.onchange = (e) => {
        this._entSort = e.target.value;
        try {
          window.localStorage.setItem("lexi_assist_ent_sort", this._entSort);
        } catch {}
        this._render();
      };
    }
    const entSearch = $("entSearch");
    if (entSearch) {
      entSearch.oninput = (e) => {
        this._entQuery = e.target.value;
        const pos = e.target.selectionStart;
        this._render();
        const again = this.shadowRoot.getElementById("entSearch");
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch {}
        }
      };
    }
    const entSearchClear = $("entSearchClear");
    if (entSearchClear) entSearchClear.onclick = () => { this._entQuery = ""; this._render(); };
    $$("[data-select-ent]").forEach((b) => {
      b.onclick = () => { this._selectedEntIdx = Number(b.getAttribute("data-select-ent")); this._render(); };
    });
    $$("[data-ent-edit]").forEach((el) => {
      el.onchange = (e) => {
        const idx = Number(el.getAttribute("data-ent-edit"));
        const field = el.getAttribute("data-field");
        const rec = ws.entities[idx];
        if (!rec) return;
        this._markDirty("ent", rec);
        if (field === "entityId") {
          const eid = e.target.value.trim().toLowerCase();
          rec.entityId = eid;
          rec.domain = eid.split(".")[0] || rec.domain || "custom";
          const meta = this._getLiveEntities().find((x) => x.entity_id === eid);
          if (meta) rec.friendlyName = meta.friendly_name;
          this._render();
          return;
        }
        if (field === "standaloneForms") {
          ws.entities[idx].standaloneForms = this._splitCsv(e.target.value);
        } else if (field.startsWith("resp:")) {
          const svc = field.slice(5);
          ws.entities[idx].actionResponses = ws.entities[idx].actionResponses || {};
          if (e.target.value.trim()) ws.entities[idx].actionResponses[svc] = e.target.value.trim();
          else delete ws.entities[idx].actionResponses[svc];
        } else {
          ws.entities[idx][field] = e.target.value;
          if (field === "mode") {
            if (e.target.value === "direct" && !ws.entities[idx].directService) {
              const dom = (ws.entities[idx].entityId || "").split(".")[0] || ws.entities[idx].domain;
              ws.entities[idx].directService = this._defaultDirectService(dom);
            }
            this._render();
          }
        }
      };
    });
    const dupEntBtn = $("dupSelectedEntBtn");
    if (dupEntBtn) {
      dupEntBtn.onclick = () => {
        const src = ws.entities[this._selectedEntIdx];
        if (!src) return;
        const copy = this._cloneRecord(src, "ent");
        ws.entities.unshift(copy);
        this._selectedEntIdx = 0;
        this._entQuery = "";
        this._statusMsg = this._t("status.copied");
        this._render();
      };
    }
    $$("[data-goto-attr]").forEach((b) => {
      b.onclick = () => {
        this._selectedAttrIdx = Number(b.getAttribute("data-goto-attr"));
        this._tab = "attributes";
        this._render();
      };
    });
    const addAttrForEnt = $("addAttrForEntBtn");
    if (addAttrForEnt) {
      addAttrForEnt.onclick = () => {
        const ent = ws.entities[this._selectedEntIdx];
        this._newAttrCommand(ws, ent ? ent.entityId : "");
        this._tab = "attributes";
        this._render();
      };
    }
    const delEntBtn = $("delSelectedEntBtn");
    if (delEntBtn) {
      delEntBtn.onclick = () => {
        ws.entities.splice(this._selectedEntIdx, 1);
        this._selectedEntIdx = Math.max(0, this._selectedEntIdx - 1);
        this._render();
      };
    }

    // Group Commands tab
    const newGrpBtn = $("newGrpBtn");
    if (newGrpBtn) {
      newGrpBtn.onclick = () => {
        ws.groupCommands = ws.groupCommands || [];
        ws.groupCommands.unshift({
          id: "grp-" + Date.now(),
          name: "",
          phrases: [],
          service: "light.turn_off",
          entityIds: [],
          responseTemplate: "",
          enabled: true,
          createdAt: Date.now(),
        });
        this._markDirty("grp", ws.groupCommands[0]);
        this._selectedGrpIdx = 0;
        this._grpEntitySearch = "";
        this._render();
      };
    }
    $$("[data-select-grp]").forEach((b) => {
      b.onclick = () => {
        this._selectedGrpIdx = Number(b.getAttribute("data-select-grp"));
        this._grpEntitySearch = "";
        this._render();
      };
    });
    $$("[data-grp-edit]").forEach((el) => {
      const idx = Number(el.getAttribute("data-grp-edit"));
      const field = el.getAttribute("data-field");
      const handleUpdate = (e) => {
        const grp = (ws.groupCommands || [])[idx];
        if (!grp) return;
        this._markDirty("grp", grp);
        if (field === "phrases") {
          grp.phrases = this._splitCsv(e.target.value);
          grp.name = grp.phrases[0] || "";
          const titleEl = this.shadowRoot.querySelector('[data-grp-title="' + idx + '"]');
          if (titleEl) titleEl.textContent = grp.phrases[0] || this._t("grp.untitled");
        } else if (field === "service") {
          const prevDom = String(grp.service || "light.turn_off").startsWith("switch.") ? "switch" : "light";
          const nextDom = String(e.target.value || "light.turn_off").startsWith("switch.") ? "switch" : "light";
          grp.service = e.target.value;
          if (prevDom !== nextDom) {
            grp.entityIds = (grp.entityIds || []).filter((id) => id.startsWith(nextDom + "."));
          }
          this._render();
        } else {
          grp[field] = e.target.value;
        }
      };
      if (field === "service") {
        el.onchange = handleUpdate;
      } else {
        el.oninput = handleUpdate;
        el.onchange = handleUpdate;
      }
    });
    const grpSearchEl = $("grpEntitySearch");
    if (grpSearchEl) {
      grpSearchEl.oninput = (e) => {
        this._grpEntitySearch = e.target.value;
        this._updateGroupEntityPickerDom(ws);
      };
    }
    const dupGrpBtn = $("dupSelectedGrpBtn");
    if (dupGrpBtn) {
      dupGrpBtn.onclick = () => {
        const src = (ws.groupCommands || [])[this._selectedGrpIdx];
        if (!src) return;
        ws.groupCommands.unshift(this._cloneRecord(src, "grp"));
        this._selectedGrpIdx = 0;
        this._grpEntitySearch = "";
        this._statusMsg = this._t("status.copied");
        this._render();
      };
    }
    this._bindAttributeEvents(ws);
    const delGrpBtn = $("delSelectedGrpBtn");
    if (delGrpBtn) {
      delGrpBtn.onclick = () => {
        if (!ws.groupCommands) return;
        ws.groupCommands.splice(this._selectedGrpIdx, 1);
        this._selectedGrpIdx = Math.max(0, this._selectedGrpIdx - 1);
        this._render();
      };
    }

    // Commands tab
    $$("[data-open-domain]").forEach((b) => {
      b.onclick = () => {
        this._cmdDomain = b.getAttribute("data-open-domain");
        this._modal = "command";
        this._initCmdDraft(ws);
        this._render();
      };
    });
    const langSel = $("langPackSel");
    if (langSel) {
      langSel.onchange = (e) => (this._selectedLangPack = e.target.value);
    }
    const applyLangBtn = $("applyLangPackBtn");
    if (applyLangBtn) {
      applyLangBtn.onclick = () => this._applyLanguagePack(this._selectedLangPack);
    }
    $$("[data-setting]").forEach((el) => {
      el.onchange = (e) => {
        const key = el.getAttribute("data-setting");
        ws.settings = ws.settings || {};
        if (key === "foldDiacritics" || key === "enableFuzzyFallback") {
          ws.settings[key] = e.target.checked;
        } else if (key === "fuzzyThreshold") {
          ws.settings[key] = parseFloat(e.target.value);
        } else if (key === "fillerWords") {
          ws.settings[key] = this._splitCsv(e.target.value);
        } else {
          ws.settings[key] = e.target.value;
        }
      };
    });

    // Combinations tab
    $$("[data-combo-tab]").forEach((b) => {
      b.onclick = () => { this._comboSubtab = b.getAttribute("data-combo-tab"); this._render(); };
    });
    const copyYamlBtn = $("copyYamlBtn");
    if (copyYamlBtn) {
      copyYamlBtn.onclick = () => {
        navigator.clipboard?.writeText(this._combinations.automations_yaml || "");
        this._statusMsg = this._t("status.yaml_copied");
        this._render();
      };
    }

    // Tester tab
    const testInp = $("testInput");
    if (testInp) testInp.oninput = (e) => (this._testText = e.target.value);
    const dryRunBtn = $("runDryTestBtn");
    if (dryRunBtn) dryRunBtn.onclick = () => this._runTest(false);
    const realRunBtn = $("runRealTestBtn");
    if (realRunBtn) realRunBtn.onclick = () => this._runTest(true);

    // Modals
    const closeBtn = $("closeModalBtn");
    if (closeBtn) closeBtn.onclick = () => { this._modal = null; this._render(); };

    if (this._modal === "savecheck") {
      const anyway = $("saveAnywayBtn");
      if (anyway) anyway.onclick = () => { this._modal = null; this._saveCheck = null; this._saveWorkspace(true); };
      const fix = $("saveCheckFixBtn");
      if (fix) fix.onclick = () => { this._modal = null; this._saveCheck = null; this._render(); };
    }

    if (this._modal === "command") {
      if (!this._cmdDraft || this._cmdDraft.domain !== this._cmdDomain) this._initCmdDraft(ws);
      const draft = this._cmdDraft;
      const domSel = $("cmdDomainSel");
      if (domSel) {
        domSel.onchange = (e) => {
          this._cmdDomain = e.target.value;
          this._initCmdDraft(ws);
          this._render();
        };
      }
      $$("[data-cmd-field]").forEach((el) => {
        const [itemIdx, field] = JSON.parse(el.getAttribute("data-cmd-field"));
        const handler = (e) => {
          const item = draft.items[itemIdx];
          if (!item) return;
          item[field] = e.target.value;
          if (field === "slot") this._render();
        };
        el.oninput = handler;
        el.onchange = handler;
      });
      $$("[data-cmd-opt]").forEach((el) => {
        const [itemIdx, rowIdx, field] = JSON.parse(el.getAttribute("data-cmd-opt"));
        el.oninput = (e) => {
          const row = (draft.items[itemIdx].options || [])[rowIdx];
          if (!row) return;
          if (field === "phrases") row.phrases = this._splitCsv(e.target.value);
          else row.value = e.target.value.trim();
        };
      });
      $$("[data-cmd-opt-del]").forEach((b) => {
        b.onclick = () => {
          const [itemIdx, rowIdx] = JSON.parse(b.getAttribute("data-cmd-opt-del"));
          draft.items[itemIdx].options.splice(rowIdx, 1);
          this._render();
        };
      });
      $$("[data-cmd-opt-add]").forEach((b) => {
        b.onclick = () => {
          const itemIdx = Number(b.getAttribute("data-cmd-opt-add"));
          draft.items[itemIdx].options = draft.items[itemIdx].options || [];
          draft.items[itemIdx].options.push({ value: "", phrases: [] });
          this._render();
        };
      });
      $$("[data-cmd-opt-db]").forEach((b) => {
        b.onclick = () => {
          const [itemIdx, catalog] = JSON.parse(b.getAttribute("data-cmd-opt-db"));
          const item = draft.items[itemIdx];
          item.options = item.options || [];
          getCatalogOptions(catalog, this._voiceLang).forEach((opt) => {
            const existing = item.options.find((o) => o.value === opt.value);
            if (existing) {
              const merged = new Set([...(existing.phrases || []), ...opt.phrases]);
              existing.phrases = [...merged];
            } else {
              item.options.push(opt);
            }
          });
          this._render();
        };
      });
      $$("[data-cmd-del]").forEach((b) => {
        b.onclick = () => {
          const itemIdx = Number(b.getAttribute("data-cmd-del"));
          const item = draft.items[itemIdx];
          if (item.builtIn) return;
          if (item.service) {
            ws.actions = (ws.actions || []).filter(
              (a) => !(a.service === item.service && (a.domains || []).includes(draft.domain))
            );
          }
          draft.items.splice(itemIdx, 1);
          this._render();
        };
      });
      const addCustomBtn = $("addCustomCmdBtn");
      if (addCustomBtn) {
        addCustomBtn.onclick = () => {
          this._addCustomDraftItem();
          this._render();
        };
      }
      const saveCmd = $("saveCmdModalBtn");
      if (saveCmd) {
        saveCmd.onclick = () => {
          const errors = this._commitCmdDraft(ws);
          if (errors.length) {
            this._statusMsg = this._t("cmd.invalid", { list: errors.join(", ") });
            this._render();
            return;
          }
          this._modal = null;
          this._cmdDraft = null;
          this._saveWorkspace();
        };
      }
    }

    if (this._modal === "entity") {
      const searchEl = $("entSearchInput");
      if (searchEl) {
        searchEl.oninput = (e) => {
          this._entSearch = e.target.value;
          const trimmed = this._entSearch.trim().toLowerCase();
          if (trimmed.includes(".")) {
            this._entSelected = trimmed;
            const dom = trimmed.split(".")[0];
            const nextMode =
              dom === "sensor" || dom === "binary_sensor"
                ? "passive"
                : this._isDirectDefaultDomain(dom)
                  ? "direct"
                  : "active";
            if (nextMode !== this._entMode) {
              this._entMode = nextMode;
            }
            this._entDirectService = this._defaultDirectService(dom);
            this._syncEntityModalFields();
          }
          this._updateEntitySuggestionsDom(); // Focus-safe live autocomplete!
        };
      }
      const modeSel = $("entModeSel");
      if (modeSel) {
        modeSel.onchange = (e) => {
          this._entMode = e.target.value;
          if (this._entMode === "direct") {
            const dom = (this._entSelected || this._entSearch).split(".")[0] || "script";
            if (!this._entDirectService) {
              this._entDirectService = this._defaultDirectService(dom);
            }
          }
          this._syncEntityModalFields();
        };
      }
      const svcEl = $("entDirectSvcInput");
      if (svcEl) svcEl.oninput = (e) => (this._entDirectService = e.target.value);
      const aliasEl = $("entAliasInput");
      if (aliasEl) aliasEl.oninput = (e) => (this._entAliases = e.target.value);
      const respEl = $("entRespInput");
      if (respEl) respEl.oninput = (e) => (this._entResponse = e.target.value);

      const saveEnt = $("saveEntModalBtn");
      if (saveEnt) {
        saveEnt.onclick = () => {
          const eid = (this._entSelected || this._entSearch).trim().toLowerCase();
          const aliases = this._splitCsv(this._entAliases);
          if (!eid || !aliases.length) {
            this._statusMsg = this._t("ent.need_alias");
            this._render();
            return;
          }
          const dom = eid.split(".")[0] || "custom";
          const haMeta = this._getLiveEntities().find((x) => x.entity_id === eid);
          const existingIdx = ws.entities.findIndex((x) => x.entityId === eid);
          const existing = existingIdx >= 0 ? ws.entities[existingIdx] : null;
          const record = {
            id: existing ? existing.id : "ent-" + Date.now(),
            entityId: eid,
            domain: dom,
            mode: this._entMode,
            friendlyName: haMeta ? haMeta.friendly_name : (existing?.friendlyName || eid),
            spokenLabel: aliases[0],
            areaId: existing ? existing.areaId : null,
            forms: existing ? (existing.forms || []) : [],
            standaloneForms: aliases,
            ...(existing?.slotOptions ? { slotOptions: existing.slotOptions } : {}),
            ...(this._entMode === "passive"
              ? { passiveResponseTemplate: this._entResponse.trim() || aliases[0] + ": {state}" }
              : this._entMode === "direct"
                ? {
                    directService: (this._entDirectService || "").trim() || this._defaultDirectService(dom),
                    customResponse: this._entResponse.trim(),
                  }
                : {
                    customResponse: this._entResponse.trim(),
                    ...(existing?.actionResponses ? { actionResponses: existing.actionResponses } : {}),
                  }),
            createdAt: existing ? (existing.createdAt ?? Date.now()) : Date.now(),
            enabled: true,
          };
          if (existingIdx >= 0) ws.entities[existingIdx] = record;
          else ws.entities.unshift(record);
          this._markDirty("ent", record);
          this._selectedEntIdx = existingIdx >= 0 ? existingIdx : 0;
          this._modal = null;
          this._saveWorkspace();
        };
      }
    }
  }

  // ---------- copies, dirty tracking, duplicate checks ----------

  _markDirty(kind, rec) {
    if (rec && rec.id) this._dirty.add(kind + ":" + rec.id);
  }

  /** Deep copy of an entity / group / attribute record with a new id, marked as a copy. */
  _cloneRecord(src, kind) {
    const copy = JSON.parse(JSON.stringify(src, (k, v) => (k.startsWith("_") ? undefined : v)));
    const prefix = kind === "ent" ? "ent-" : kind === "grp" ? "grp-" : "attr-";
    copy.id = prefix + Date.now() + "-" + Math.random().toString(36).slice(2, 5);
    copy.createdAt = Date.now();
    delete copy.migratedFrom;
    copy._copyOf = src.id;
    this._markDirty(kind, copy);
    return copy;
  }

  _entityMatchesQuery(ent) {
    const q = foldText(this._entQuery);
    if (!q) return true;
    const hay = foldText(
      [ent.entityId, ent.friendlyName, ent.spokenLabel, ...(ent.standaloneForms || []), ...(ent.forms || [])].join(" | ")
    );
    return q.split(" ").every((part) => hay.includes(part));
  }

  /** Blocking errors (same entity twice) and duplicate phrase warnings for records edited since the last save. */
  _collectSaveIssues(ws) {
    const errors = [];
    const warnings = [];
    const entName = (e) => (e.friendlyName || e.entityId || "?") + (e._copyOf ? " (" + this._t("common.copy_badge") + ")" : "");

    const byId = new Map();
    (ws.entities || []).forEach((e) => {
      const id = String(e.entityId || "").trim().toLowerCase();
      if (!id) return;
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push(e);
    });
    byId.forEach((list, id) => {
      if (list.length > 1) errors.push(this._t("check.dup_entity", { id, names: list.map(entName).join(", ") }));
    });

    const seen = new Set();
    const warn = (phrase, a, b) => {
      const key = [foldText(phrase), ...[a, b].sort()].join("|");
      if (seen.has(key)) return;
      seen.add(key);
      warnings.push(this._t("check.dup_alias", { phrase, a, b }));
    };
    const dirty = (kind, rec) => this._dirty.has(kind + ":" + rec.id);

    // Entities: active aliases combine with verbs, direct/passive forms are whole phrases.
    const cat = (e) => (e.mode === "direct" || e.mode === "passive" ? "S" : "A");
    const forms = (e) => [...(e.standaloneForms || []), ...(e.forms || [])].filter((f) => String(f).trim());
    const ents = ws.entities || [];
    ents.forEach((e) => {
      if (!dirty("ent", e)) return;
      forms(e).forEach((f) => {
        const k = foldText(f);
        ents.forEach((o) => {
          if (o === e || cat(o) !== cat(e)) return;
          if (forms(o).some((x) => foldText(x) === k)) warn(f, entName(e), entName(o));
        });
        if (cat(e) === "S") {
          (ws.groupCommands || []).forEach((g) => {
            if ((g.phrases || []).some((x) => foldText(x) === k)) warn(f, entName(e), this._groupName(g));
          });
        }
      });
    });

    // Group commands: phrases against other groups and whole-phrase entities.
    const groups = ws.groupCommands || [];
    groups.forEach((g) => {
      if (!dirty("grp", g)) return;
      (g.phrases || []).forEach((p) => {
        const k = foldText(p);
        if (!k) return;
        groups.forEach((o) => {
          if (o !== g && (o.phrases || []).some((x) => foldText(x) === k)) warn(p, this._groupName(g), this._groupName(o));
        });
        ents.forEach((o) => {
          if (cat(o) === "S" && forms(o).some((x) => foldText(x) === k)) warn(p, this._groupName(g), entName(o));
        });
      });
    });

    // Attribute commands: same phrase on another entity, or on the same entity and attribute.
    const attrs = ws.attributeCommands || [];
    attrs.forEach((c) => {
      if (!dirty("attr", c)) return;
      (c.phrases || []).forEach((p) => {
        const k = foldText(p);
        if (!k) return;
        attrs.forEach((o) => {
          if (o === c) return;
          const clash = o.entityId !== c.entityId || o.attribute === c.attribute;
          if (clash && (o.phrases || []).some((x) => foldText(x) === k)) warn(p, this._attrName(c), this._attrName(o));
        });
      });
    });
    return { errors, warnings };
  }

  _groupName(g) {
    return (g.phrases && g.phrases[0]) || g.name || this._t("grp.untitled");
  }

  _renderSaveCheckModal() {
    const c = this._saveCheck || { errors: [], warnings: [] };
    const blocked = c.errors.length > 0;
    return `<div class="backdrop"><div class="modal" role="dialog" aria-modal="true" style="max-width:560px;">
      <h2 style="margin:0 0 8px;font-size:16px;">${this._escapeHtml(this._t(blocked ? "check.title_errors" : "check.title_warn"))}</h2>
      ${blocked ? `<ul class="warn-list" style="color:#dc2626;">${c.errors.map((x) => "<li>" + this._escapeHtml(x) + "</li>").join("")}</ul>` : ""}
      ${c.warnings.length ? `<div class="muted" style="margin-top:10px;">${this._escapeHtml(this._t("check.warn_intro"))}</div>
        <ul class="warn-list">${c.warnings.map((x) => "<li>" + this._escapeHtml(x) + "</li>").join("")}</ul>` : ""}
      <div class="row" style="justify-content:flex-end;margin-top:16px;">
        <button class="btn btn-sec" id="saveCheckFixBtn">${this._escapeHtml(this._t("check.edit"))}</button>
        ${blocked ? "" : `<button class="btn" id="saveAnywayBtn">${this._escapeHtml(this._t("check.save_anyway"))}</button>`}
      </div>
    </div></div>`;
  }

  // ---------- attribute commands (1.3.2) ----------

  _attrDef(key) {
    for (const [domain, list] of Object.entries(ATTR_DEFS)) {
      const def = list.find((d) => d.service === key);
      if (def) return { ...def, domain };
    }
    return null;
  }

  /** Built-in attributes the entity supports (all of its domain when HA does not report it). */
  _attrDefsForEntity(entityId) {
    const dom = String(entityId || "").split(".")[0];
    const defs = ATTR_DEFS[dom] || [];
    const st = this._hass && this._hass.states ? this._hass.states[entityId] : null;
    if (!st) return defs;
    const a = st.attributes || {};
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : null;
    return defs.filter((d) => {
      if (d.attr) return Array.isArray(a[d.attr]) && a[d.attr].length > 0;
      if (d.field === "color_name") return !modes || modes.some((m) => COLOR_MODES.includes(m));
      if (d.field === "brightness_pct") return !modes || modes.some((m) => m !== "onoff");
      return true;
    });
  }

  _attrName(cmd) {
    const def = this._attrDef(cmd.attribute);
    const what = def ? this._t(def.label) : cmd.name || cmd.callService || this._t("attr.custom");
    const meta = this._getLiveEntities().find((x) => x.entity_id === cmd.entityId);
    return what + " · " + (cmd.spokenLabel || (meta && meta.friendly_name) || cmd.entityId || "?");
  }

  _applyAttrDef(cmd, def) {
    // A reply still equal to a built-in default follows the new attribute ({number} vs {option}).
    const reply = String(cmd.responseTemplate || "").trim();
    if (reply && [this._ex("reply.set_number"), this._ex("reply.set_option")].includes(reply)) {
      cmd.responseTemplate = "";
    }
    cmd.attribute = def.service;
    cmd.name = this._t(def.label);
    cmd.callService = def.call || def.service;
    cmd.field = def.field;
    cmd.slot = def.slot;
    cmd.numberSuffixes = def.slot === "number" ? [...(def.suffixes || [])] : [];
    cmd.attr = def.attr || "";
    cmd.catalog = def.catalog || "";
    cmd.dataTemplate = JSON.stringify({ [def.field]: def.slot === "number" ? "{number}" : "{option}" });
    if (!String(cmd.responseTemplate || "").trim()) cmd.responseTemplate = this._ex(def.reply);
  }

  _attrIncomplete(cmd) {
    return (
      !cmd.entityId ||
      !cmd.callService ||
      !(cmd.phrases || []).length ||
      (cmd.slot !== "number" && !(cmd.values || []).some((v) => v.value && !v.disabled))
    );
  }

  _newAttrCommand(ws, entityId) {
    ws.attributeCommands = ws.attributeCommands || [];
    const meta = this._getLiveEntities().find((x) => x.entity_id === entityId);
    const ent = (ws.entities || []).find((e) => e.entityId === entityId);
    const cmd = {
      id: "attr-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5),
      entityId: entityId || "",
      attribute: "",
      name: "",
      callService: "",
      field: "",
      slot: "option",
      dataTemplate: "",
      numberSuffixes: [],
      attr: "",
      catalog: "",
      spokenLabel: (ent && ent.spokenLabel) || (meta && meta.friendly_name) || "",
      phrases: [],
      values: [],
      responseTemplate: "",
      enabled: true,
      createdAt: Date.now(),
    };
    const first = entityId ? this._attrDefsForEntity(entityId)[0] : null;
    if (first) this._applyAttrDef(cmd, first);
    ws.attributeCommands.unshift(cmd);
    this._markDirty("attr", cmd);
    this._selectedAttrIdx = 0;
    return cmd;
  }

  /** Short summary in the entity editor with a shortcut to the attribute section. */
  _renderEntityAttributeSummary(ws, ent) {
    const list = (ws.attributeCommands || [])
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => c.entityId === ent.entityId);
    const canAdd = (ATTR_DEFS[ent.domain] || []).length > 0 || list.length > 0;
    if (!canAdd) return "";
    return `<div class="slot-box">
      <div class="row" style="margin-bottom:6px;">
        <strong style="font-size:13px;">${this._escapeHtml(this._t("ent.attr_title"))}</strong>
        <button class="btn btn-sec btn-sm" id="addAttrForEntBtn">+ ${this._escapeHtml(this._t("ent.attr_add"))}</button>
      </div>
      ${list.length
        ? list.map(({ c, idx }) => `<button type="button" class="sugg-item" data-goto-attr="${idx}"><span><strong>${this._escapeHtml(this._attrName(c))}</strong><span class="muted"> — ${this._escapeHtml((c.phrases || []).slice(0, 2).join(", ") || "…")}</span></span><span class="muted">→</span></button>`).join("")
        : `<div class="muted">${this._escapeHtml(this._t("ent.attr_none"))}</div>`}
    </div>`;
  }

  _renderAttrValues(cmd, idx) {
    const k = (v) => this._escapeHtml(JSON.stringify(v));
    const rows = cmd.values || [];
    const live = this._getLiveOptions(cmd.entityId, cmd.attr);
    const used = new Set(rows.map((r) => r.value));
    return `<div class="slot-box">
      <div class="row" style="margin-bottom:6px;">
        <strong style="font-size:13px;">${this._escapeHtml(this._t("attr.values"))}<span class="badge mono">${this._escapeHtml(cmd.field || "{option}")}</span></strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${live.length ? `<button class="btn btn-sec btn-sm" data-aval-all="${idx}">⤓ ${this._escapeHtml(this._t("ent.opt_all_live", { count: live.length }))}</button>` : ""}
          ${cmd.catalog ? `<button class="btn btn-sec btn-sm" data-aval-db="${idx}">📚 ${this._escapeHtml(this._t("opt.from_db"))}</button>` : ""}
          <button class="btn btn-sec btn-sm" data-aval-add="${idx}">+ ${this._escapeHtml(this._t("opt.add_manual"))}</button>
        </div>
      </div>
      ${live.length ? `<div class="muted" style="margin-bottom:4px;">${this._escapeHtml(this._t("ent.opt_live", { attr: cmd.attr }))}</div>
        <div class="chip-list">${live.map((v) => `<button type="button" class="chip ${used.has(v) ? "used" : ""}" data-aval-pick="${k([idx, v])}">${used.has(v) ? "✓ " : "+ "}${this._escapeHtml(v)}</button>`).join("")}</div>` : cmd.attr ? `<div class="muted" style="margin-bottom:6px;">${this._escapeHtml(this._t("ent.opt_no_live", { attr: cmd.attr }))}</div>` : ""}
      ${rows.length ? `<div class="opt-row muted" style="margin-bottom:2px;"><span>${this._escapeHtml(this._t("opt.value"))}</span><span>${this._escapeHtml(this._t("opt.aliases"))}</span><span></span></div>` : ""}
      ${rows.map((r, i) => `<div class="opt-row ${r.disabled ? "off" : ""}">
          <input class="mono" value="${this._escapeHtml(r.value)}" data-aval-edit="${k([idx, i])}" data-field="value" placeholder="${this._escapeHtml(this._t("opt.value_ph"))}" />
          <input value="${this._escapeHtml((r.phrases || []).join(", "))}" data-aval-edit="${k([idx, i])}" data-field="phrases" placeholder="${this._escapeHtml(this._t("opt.aliases_ph", { value: r.value || "…" }))}" />
          <span style="display:flex;gap:6px;align-items:center;white-space:nowrap;">
            <input type="checkbox" style="width:auto;" title="${this._escapeHtml(this._t("opt.enabled"))}" ${r.disabled ? "" : "checked"} data-aval-edit="${k([idx, i])}" data-field="enabled" />
            <button class="chip-x" title="${this._escapeHtml(this._t("common.remove"))}" data-aval-del="${k([idx, i])}">×</button>
          </span>
        </div>`).join("")}
      ${!rows.length ? `<div class="muted">${this._escapeHtml(this._t("ent.opt_empty"))}</div>` : ""}
    </div>`;
  }

  /** A few sentences the command will understand, for orientation. */
  _attrExamples(cmd) {
    const phrases = (cmd.phrases || []).slice(0, 2);
    if (!phrases.length) return [];
    if (cmd.slot === "number") {
      return phrases.map((p) => (p.includes("{value}") ? p.replace("{value}", "50") : p + " 50"));
    }
    const vals = (cmd.values || []).filter((v) => v.value && !v.disabled).slice(0, 2);
    const out = [];
    phrases.forEach((p) =>
      vals.forEach((v) => {
        const said = (v.phrases && v.phrases[0]) || String(v.value).replace(/_/g, " ");
        out.push(p.includes("{value}") ? p.replace("{value}", said) : p + " " + said);
      })
    );
    return out.slice(0, 4);
  }

  _renderAttributesTab(ws) {
    const cmds = ws.attributeCommands || [];
    const active = cmds[this._selectedAttrIdx] || cmds[0] || null;
    const activeIdx = active ? cmds.indexOf(active) : -1;
    if (activeIdx >= 0) this._selectedAttrIdx = activeIdx;
    const k = (v) => this._escapeHtml(JSON.stringify(v));
    let editor = '<div class="muted">' + this._escapeHtml(this._t("attr.pick_hint")) + "</div>";
    if (active) {
      const supported = active.entityId ? this._attrDefsForEntity(active.entityId) : [];
      const curDef = this._attrDef(active.attribute);
      const offered = curDef && !supported.some((d) => d.service === curDef.service) ? [curDef, ...supported] : supported;
      const isCustom = !curDef && Boolean(active.attribute || active.callService);
      const examples = this._attrExamples(active);
      editor = `
        <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
          <div>
            <div style="font-size:16px;font-weight:700;">${this._escapeHtml(this._attrName(active))}</div>
            <div class="mono muted">${this._escapeHtml(active.callService || "—")}${active.field ? " · " + this._escapeHtml(active.field) : ""}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-sec" id="dupSelectedAttrBtn">${this._escapeHtml(this._t("common.duplicate"))}</button>
            <button class="btn btn-danger" id="delSelectedAttrBtn">${this._escapeHtml(this._t("common.remove"))}</button>
          </div>
        </div>
        ${active._copyOf ? '<div class="slot-box" style="margin:0 0 14px;border-color:#d97706;">' + this._escapeHtml(this._t("attr.copy_hint")) + "</div>" : ""}
        <div class="grid2" style="margin-bottom:12px;">
          <div><label>${this._escapeHtml(this._t("attr.entity"))}</label><input class="mono" list="haEntList" value="${this._escapeHtml(active.entityId)}" data-attr-edit="${activeIdx}" data-field="entityId" placeholder="${this._escapeHtml(this._t("attr.entity_ph"))}" /></div>
          <div>
            <label>${this._escapeHtml(this._t("attr.attribute"))}</label>
            <select data-attr-edit="${activeIdx}" data-field="attribute">
              ${!curDef && !isCustom ? `<option value="" selected>—</option>` : ""}
              ${offered.map((d) => `<option value="${this._escapeHtml(d.service)}" ${curDef && curDef.service === d.service ? "selected" : ""}>${this._escapeHtml(this._t(d.label))}</option>`).join("")}
              <option value="custom" ${isCustom ? "selected" : ""}>${this._escapeHtml(this._t("attr.custom"))}</option>
            </select>
            ${active.entityId && !supported.length ? `<div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t("attr.no_attr"))}</div>` : ""}
          </div>
          ${isCustom ? `
            <div><label>${this._escapeHtml(this._t("cmd.custom_service"))}</label><input class="mono" value="${this._escapeHtml(active.callService)}" data-attr-edit="${activeIdx}" data-field="callService" placeholder="light.turn_on" /></div>
            <div><label>${this._escapeHtml(this._t("attr.custom_field"))}</label><input class="mono" value="${this._escapeHtml(active.field)}" data-attr-edit="${activeIdx}" data-field="field" placeholder="effect" /></div>
            <div>
              <label>${this._escapeHtml(this._t("attr.custom_slot"))}</label>
              <select data-attr-edit="${activeIdx}" data-field="slot">
                <option value="option" ${active.slot !== "number" ? "selected" : ""}>${this._escapeHtml(this._t("cmd.slot_option"))}</option>
                <option value="number" ${active.slot === "number" ? "selected" : ""}>${this._escapeHtml(this._t("cmd.slot_number"))}</option>
              </select>
            </div>
            ${active.slot !== "number" ? `<div><label>${this._escapeHtml(this._t("cmd.custom_attr"))}</label><input class="mono" value="${this._escapeHtml(active.attr)}" data-attr-edit="${activeIdx}" data-field="attr" placeholder="effect_list" /></div>` : "<div></div>"}
          ` : ""}
          <div><label>${this._escapeHtml(this._t("ent.spoken_name"))} ({spoken_label})</label><input value="${this._escapeHtml(active.spokenLabel || "")}" data-attr-edit="${activeIdx}" data-field="spokenLabel" placeholder="${this._escapeHtml(this._eg("ex.spoken_name"))}" /></div>
          <div><label>&nbsp;</label><label style="display:flex;align-items:center;gap:6px;margin:8px 0 0;"><input type="checkbox" style="width:auto;" ${active.enabled !== false ? "checked" : ""} data-attr-edit="${activeIdx}" data-field="enabled" /> ${this._escapeHtml(this._t("opt.enabled"))}</label></div>
        </div>
        <div style="margin-bottom:12px;">
          <label>${this._escapeHtml(this._t("attr.phrases"))}</label>
          <input value="${this._escapeHtml((active.phrases || []).join(", "))}" data-attr-edit="${activeIdx}" data-field="phrases" placeholder="${this._escapeHtml(this._eg(active.slot === "number" ? "ex.attr_phrases_number" : "ex.attr_phrases_option"))}" />
          <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t(active.slot === "number" ? "attr.phrases_hint_number" : "attr.phrases_hint_option"))}</div>
        </div>
        ${active.slot === "number" ? "" : this._renderAttrValues(active, activeIdx)}
        <div style="margin-top:12px;">
          <label>${this._escapeHtml(this._t("attr.reply"))}</label>
          <input value="${this._escapeHtml(active.responseTemplate || "")}" data-attr-edit="${activeIdx}" data-field="responseTemplate" placeholder="${this._escapeHtml(this._t("cmd.reply_ph"))}" />
          <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t(active.slot === "number" ? "attr.reply_hint_number" : "attr.reply_hint_option"))}</div>
        </div>
        ${examples.length ? `<div class="slot-box"><div class="muted" style="margin-bottom:4px;">${this._escapeHtml(this._t("attr.examples"))}</div>${examples.map((x) => "<div>„" + this._escapeHtml(x) + "“</div>").join("")}</div>` : ""}
      `;
    }
    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="muted" style="flex:1;min-width:240px;">${this._escapeHtml(this._t("attr.intro"))}</div>
        <button class="btn" id="newAttrBtn">+ ${this._escapeHtml(this._t("attr.new"))}</button>
      </div>
      <div class="split">
        <div class="card" style="padding:0;overflow:hidden;">
          ${cmds.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("attr.empty_list")) + "</div>" : cmds.map((c, idx) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-attr="${idx}">
              <div style="font-weight:600;font-size:13px;">${this._escapeHtml(this._attrName(c))}${c._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}${this._attrIncomplete(c) ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("attr.incomplete")) + "</span>" : ""}${c.enabled === false ? '<span class="badge">' + this._escapeHtml(this._t("attr.disabled")) + "</span>" : ""}</div>
              <div class="mono muted">${this._escapeHtml(c.entityId || "—")}</div>
              <div class="muted" style="margin-top:3px;">${this._escapeHtml((c.phrases || []).slice(0, 3).join(", "))}</div>
            </button>`).join("")}
        </div>
        <div class="card">${editor}</div>
      </div>
    `;
  }

  _bindAttributeEvents(ws) {
    if (this._tab !== "attributes") return;
    const $ = (id) => this.shadowRoot.getElementById(id);
    const $$ = (sel) => this.shadowRoot.querySelectorAll(sel);
    const cmds = ws.attributeCommands || (ws.attributeCommands = []);
    const newBtn = $("newAttrBtn");
    if (newBtn) newBtn.onclick = () => { this._newAttrCommand(ws, ""); this._render(); };
    $$("[data-select-attr]").forEach((b) => {
      b.onclick = () => { this._selectedAttrIdx = Number(b.getAttribute("data-select-attr")); this._render(); };
    });
    const dup = $("dupSelectedAttrBtn");
    if (dup) {
      dup.onclick = () => {
        const src = cmds[this._selectedAttrIdx];
        if (!src) return;
        cmds.unshift(this._cloneRecord(src, "attr"));
        this._selectedAttrIdx = 0;
        this._statusMsg = this._t("status.copied");
        this._render();
      };
    }
    const del = $("delSelectedAttrBtn");
    if (del) {
      del.onclick = () => {
        cmds.splice(this._selectedAttrIdx, 1);
        this._selectedAttrIdx = Math.max(0, this._selectedAttrIdx - 1);
        this._render();
      };
    }
    $$("[data-attr-edit]").forEach((el) => {
      const cmd = cmds[Number(el.getAttribute("data-attr-edit"))];
      const field = el.getAttribute("data-field");
      el.onchange = (e) => {
        if (!cmd) return;
        this._markDirty("attr", cmd);
        const val = e.target.value;
        if (field === "phrases") {
          cmd.phrases = this._splitCsv(val);
        } else if (field === "enabled") {
          cmd.enabled = e.target.checked;
        } else if (field === "entityId") {
          const eid = val.trim().toLowerCase();
          const prevDom = String(cmd.entityId || "").split(".")[0];
          cmd.entityId = eid;
          const meta = this._getLiveEntities().find((x) => x.entity_id === eid);
          const ent = (ws.entities || []).find((x) => x.entityId === eid);
          if (!cmd.spokenLabel || cmd._copyOf || prevDom !== eid.split(".")[0]) {
            cmd.spokenLabel = (ent && ent.spokenLabel) || (meta && meta.friendly_name) || cmd.spokenLabel;
          }
          const supported = this._attrDefsForEntity(eid);
          const curDef = this._attrDef(cmd.attribute);
          if (supported.length && (!cmd.attribute || (curDef && curDef.domain !== eid.split(".")[0]))) {
            this._applyAttrDef(cmd, supported[0]);
          }
        } else if (field === "attribute") {
          if (val === "custom") {
            cmd.attribute = "custom";
            if (this._attrDef(cmd.callService) || !cmd.callService) cmd.callService = (cmd.entityId.split(".")[0] || "light") + ".turn_on";
          } else {
            const def = this._attrDef(val);
            if (def) {
              if (cmd.attribute !== def.service) cmd.values = [];
              this._applyAttrDef(cmd, def);
            }
          }
        } else if (field === "field" || field === "slot") {
          cmd[field] = val.trim();
          cmd.dataTemplate = cmd.field ? JSON.stringify({ [cmd.field]: cmd.slot === "number" ? "{number}" : "{option}" }) : "";
          cmd.numberSuffixes = cmd.slot === "number" ? [...TEMP_SUFFIXES, ...PCT_SUFFIXES] : [];
        } else {
          cmd[field] = field === "callService" || field === "attr" ? val.trim() : val;
        }
        this._render();
      };
    });
    const active = cmds[this._selectedAttrIdx];
    if (!active) return;
    const rowsOf = () => (active.values = active.values || []);
    const addValue = (value) => {
      if (rowsOf().some((r) => r.value === value)) return;
      rowsOf().push({ value, phrases: active.catalog ? getCatalogPhrases(active.catalog, this._voiceLang, value) : [] });
    };
    const touch = () => this._markDirty("attr", active);
    $$("[data-aval-edit]").forEach((el) => {
      const [, rowIdx] = JSON.parse(el.getAttribute("data-aval-edit"));
      const field = el.getAttribute("data-field");
      const handler = (e) => {
        const row = rowsOf()[rowIdx];
        if (!row) return;
        touch();
        if (field === "phrases") row.phrases = this._splitCsv(e.target.value);
        else if (field === "value") row.value = e.target.value.trim();
        else if (field === "enabled") {
          if (e.target.checked) delete row.disabled;
          else row.disabled = true;
          el.closest(".opt-row")?.classList.toggle("off", !e.target.checked);
        }
      };
      el.oninput = handler;
      el.onchange = handler;
    });
    $$("[data-aval-del]").forEach((b) => {
      b.onclick = () => { touch(); rowsOf().splice(JSON.parse(b.getAttribute("data-aval-del"))[1], 1); this._render(); };
    });
    $$("[data-aval-add]").forEach((b) => {
      b.onclick = () => { touch(); rowsOf().push({ value: "", phrases: [] }); this._render(); };
    });
    $$("[data-aval-pick]").forEach((b) => {
      b.onclick = () => { touch(); addValue(JSON.parse(b.getAttribute("data-aval-pick"))[1]); this._render(); };
    });
    $$("[data-aval-all]").forEach((b) => {
      b.onclick = () => { touch(); this._getLiveOptions(active.entityId, active.attr).forEach(addValue); this._render(); };
    });
    $$("[data-aval-db]").forEach((b) => {
      b.onclick = () => {
        touch();
        getCatalogOptions(active.catalog, this._voiceLang).forEach((opt) => {
          if (!rowsOf().some((r) => r.value === opt.value)) rowsOf().push(opt);
        });
        this._render();
      };
    });
  }

  _renderEntitiesTab(ws) {
    const allEntities = ws.entities || [];
    const total = allEntities.length;
    const list = allEntities
      .map((ent, idx) => ({ ent, idx }))
      .filter(({ ent }) => this._entFilter === "all" || (ent.mode || "active") === this._entFilter)
      .filter(({ ent }) => this._entityMatchesQuery(ent));
    const query = this._entQuery.trim();

    list.sort((a, b) => {
      if (this._entSort === "newest") {
        return (
          this._getEntityTimestamp(b.ent, b.idx, total) -
          this._getEntityTimestamp(a.ent, a.idx, total)
        );
      }
      if (this._entSort === "oldest") {
        return (
          this._getEntityTimestamp(a.ent, a.idx, total) -
          this._getEntityTimestamp(b.ent, b.idx, total)
        );
      }
      if (this._entSort === "name_asc") {
        return (a.ent.friendlyName || a.ent.entityId || "").localeCompare(
          b.ent.friendlyName || b.ent.entityId || "",
          undefined,
          { sensitivity: "base" }
        );
      }
      if (this._entSort === "name_desc") {
        return (b.ent.friendlyName || b.ent.entityId || "").localeCompare(
          a.ent.friendlyName || a.ent.entityId || "",
          undefined,
          { sensitivity: "base" }
        );
      }
      if (this._entSort === "domain_asc") {
        const dCmp = String(a.ent.domain || "").localeCompare(String(b.ent.domain || ""));
        if (dCmp !== 0) return dCmp;
        return (a.ent.friendlyName || a.ent.entityId || "").localeCompare(
          b.ent.friendlyName || b.ent.entityId || "",
          undefined,
          { sensitivity: "base" }
        );
      }
      return String(a.ent.entityId || "").localeCompare(String(b.ent.entityId || ""), undefined, {
        sensitivity: "base",
      });
    });

    const selectedVisible = list.some(({ idx }) => idx === this._selectedEntIdx);
    const active = (selectedVisible ? allEntities[this._selectedEntIdx] : list[0]?.ent) || null;
    const activeIdx = active ? allEntities.indexOf(active) : -1;
    if (activeIdx >= 0) this._selectedEntIdx = activeIdx;

    const domainActions = active
      ? (ws.actions || []).filter((a) => a.intentType === "service" && (a.domains || []).includes(active.domain))
      : [];
    const modeName = (m) =>
      m === "passive" ? this._t("mode.passive_short") : m === "direct" ? this._t("mode.direct_short") : this._t("mode.active_short");

    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="seg">
          <button class="${this._entFilter === "all" ? "active" : ""}" data-ent-filter="all">${this._escapeHtml(this._t("filter.all"))} (${query ? this._escapeHtml(this._t("filter.count", { shown: list.length, total: allEntities.length })) : allEntities.length})</button>
          <button class="${this._entFilter === "active" ? "active" : ""}" data-ent-filter="active">${this._escapeHtml(this._t("filter.active"))}</button>
          <button class="${this._entFilter === "direct" ? "active" : ""}" data-ent-filter="direct">${this._escapeHtml(this._t("filter.direct"))}</button>
          <button class="${this._entFilter === "passive" ? "active" : ""}" data-ent-filter="passive">${this._escapeHtml(this._t("filter.passive"))}</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <input id="entSearch" type="search" value="${this._escapeHtml(this._entQuery)}" placeholder="🔍 ${this._escapeHtml(this._t("ent.search_ph"))}" aria-label="${this._escapeHtml(this._t("ent.search_ph"))}" style="width:220px;padding:6px 10px;font-size:12px;" />
          <label for="entSortSel" style="margin:0;white-space:nowrap;">${this._escapeHtml(this._t("sort.label"))}</label>
          <select id="entSortSel" style="width:auto;min-width:170px;padding:6px 10px;font-size:12px;">
            <option value="newest" ${this._entSort === "newest" ? "selected" : ""}>${this._escapeHtml(this._t("sort.newest"))}</option>
            <option value="oldest" ${this._entSort === "oldest" ? "selected" : ""}>${this._escapeHtml(this._t("sort.oldest"))}</option>
            <option value="name_asc" ${this._entSort === "name_asc" ? "selected" : ""}>${this._escapeHtml(this._t("sort.name_asc"))}</option>
            <option value="name_desc" ${this._entSort === "name_desc" ? "selected" : ""}>${this._escapeHtml(this._t("sort.name_desc"))}</option>
            <option value="entity_asc" ${this._entSort === "entity_asc" ? "selected" : ""}>${this._escapeHtml(this._t("sort.entity_asc"))}</option>
            <option value="domain_asc" ${this._entSort === "domain_asc" ? "selected" : ""}>${this._escapeHtml(this._t("sort.domain_asc"))}</option>
          </select>
        </div>
      </div>

      <div class="split">
        <div class="card" style="padding:0;overflow:hidden;">
          ${list.length === 0 ? (query && allEntities.length
            ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("ent.search_none", { q: query })) + '<div style="margin-top:10px;"><button class="btn btn-sec btn-sm" id="entSearchClear">' + this._escapeHtml(this._t("ent.search_clear")) + "</button></div></div>"
            : '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("ent.empty_list")) + "</div>") : list.map(({ ent, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-ent="${idx}">
              <div style="font-weight:600;font-size:13px;">${this._escapeHtml(ent.friendlyName || ent.entityId)}${ent._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}</div>
              <div class="mono muted">${this._escapeHtml(ent.entityId)}</div>
              <div class="muted" style="margin-top:3px;">${this._escapeHtml(modeName(ent.mode))} · ${this._escapeHtml((ent.standaloneForms || []).join(", "))}</div>
            </button>`).join("")}
        </div>

        <div class="card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">${this._escapeHtml(active.friendlyName || active.entityId)}</div>
                <div class="mono muted">${this._escapeHtml(active.entityId)}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sec" id="dupSelectedEntBtn">${this._escapeHtml(this._t("common.duplicate"))}</button>
                <button class="btn btn-danger" id="delSelectedEntBtn">${this._escapeHtml(this._t("common.remove"))}</button>
              </div>
            </div>
            ${active._copyOf ? '<div class="slot-box" style="margin:0 0 14px;border-color:#d97706;">' + this._escapeHtml(this._t("ent.copy_hint")) + "</div>" : ""}
            <div class="grid2" style="margin-bottom:14px;">
              <div><label>Entity ID</label><input class="mono" list="haEntList" value="${this._escapeHtml(active.entityId)}" data-ent-edit="${activeIdx}" data-field="entityId" placeholder="${this._escapeHtml(this._t("attr.entity_ph"))}" /></div>
              <div>
                <label>${this._escapeHtml(this._t("ent.mode"))}</label>
                <select data-ent-edit="${activeIdx}" data-field="mode">
                  <option value="active" ${active.mode !== "passive" && active.mode !== "direct" ? "selected" : ""}>${this._escapeHtml(this._t("mode.active"))}</option>
                  <option value="direct" ${active.mode === "direct" ? "selected" : ""}>${this._escapeHtml(this._t("mode.direct"))}</option>
                  <option value="passive" ${active.mode === "passive" ? "selected" : ""}>${this._escapeHtml(this._t("mode.passive"))}</option>
                </select>
              </div>
              <div><label>${this._escapeHtml(this._t("ent.spoken_name"))} ({spoken_label})</label><input value="${this._escapeHtml(active.spokenLabel || "")}" data-ent-edit="${activeIdx}" data-field="spokenLabel" placeholder="${this._escapeHtml(this._eg("ex.spoken_name"))}" /></div>
              <div>
                <label>${this._escapeHtml(this._aliasLabelFor(active.mode))}</label>
                <input value="${this._escapeHtml((active.standaloneForms || []).join(", "))}" data-ent-edit="${activeIdx}" data-field="standaloneForms" placeholder="${this._escapeHtml(this._aliasPlaceholderFor(active.mode))}" />
              </div>
            </div>
            ${active.mode === "passive" ? `
              <div>
                <label>${this._escapeHtml(this._t("ent.resp_passive"))}</label>
                <input value="${this._escapeHtml(active.passiveResponseTemplate || "")}" data-ent-edit="${activeIdx}" data-field="passiveResponseTemplate" placeholder="${this._escapeHtml(this._eg("ex.passive_reply"))}" />
              </div>
            ` : active.mode === "direct" ? `
              <div class="grid2" style="margin-top:12px;">
                <div>
                  <label>${this._escapeHtml(this._t("ent.direct_service"))}</label>
                  <input class="mono" value="${this._escapeHtml(active.directService || this._defaultDirectService((active.entityId || "").split(".")[0] || active.domain))}" data-ent-edit="${activeIdx}" data-field="directService" placeholder="script.turn_on" />
                </div>
                <div>
                  <label>${this._escapeHtml(this._t("ent.resp_optional"))}</label>
                  <input value="${this._escapeHtml(active.customResponse || "")}" data-ent-edit="${activeIdx}" data-field="customResponse" placeholder="${this._escapeHtml(this._respPlaceholderFor("direct"))}" />
                </div>
              </div>
            ` : `
              <div style="margin-top:12px;">
                <label style="margin-bottom:8px;">${this._escapeHtml(this._t("ent.per_action"))}</label>
                ${domainActions.map((act) => `
                  <div class="grid2" style="margin-bottom:8px;align-items:center;">
                    <div><div style="font-size:12px;">${this._escapeHtml(this._actionLabel(act, active.domain))}</div><div class="mono muted">${this._escapeHtml(this._shownService(act))}</div></div>
                    <input value="${this._escapeHtml((active.actionResponses && active.actionResponses[act.service]) || "")}" data-ent-edit="${activeIdx}" data-field="resp:${this._escapeHtml(act.service)}" placeholder="${this._escapeHtml(act.responseTemplate || this._t("common.silent"))}" />
                  </div>
                `).join("") || '<div class="muted">' + this._escapeHtml(this._t("ent.no_commands", { domain: active.domain })) + "</div>"}
              </div>
              <div style="margin-top:14px;">
                ${this._renderEntityAttributeSummary(ws, active)}
              </div>
            `}
          ` : '<div class="muted">' + this._escapeHtml(this._t("ent.pick_hint")) + "</div>"}
        </div>
      </div>
    `;
  }

  _renderGroupsTab(ws) {
    const groups = ws.groupCommands || [];
    const active = groups[this._selectedGrpIdx] || groups[0] || null;
    const activeIdx = active ? groups.indexOf(active) : -1;
    const targetDomain = active && String(active.service || "light.turn_off").startsWith("switch.")
      ? "switch"
      : "light";

    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="muted">${this._escapeHtml(this._t("grp.intro"))}</div>
        <button class="btn" id="newGrpBtn">+ ${this._escapeHtml(this._t("grp.new"))}</button>
      </div>

      <div class="split">
        <div class="card" style="padding:0;overflow:hidden;">
          ${groups.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("grp.empty_list")) + "</div>" : groups.map((grp, idx) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-grp="${idx}">
              <div style="font-weight:600;font-size:13px;"><span data-grp-title="${idx}">${this._escapeHtml((grp.phrases && grp.phrases[0]) || grp.name || this._t("grp.untitled"))}</span>${grp._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}</div>
              <div class="mono muted" style="margin-top:2px;">${this._escapeHtml(grp.service || "light.turn_off")} · <span data-grp-count="${idx}">${this._escapeHtml(this._t("grp.entity_count", { count: (grp.entityIds || []).length }))}</span></div>
            </button>`).join("")}
        </div>

        <div class="card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">${this._escapeHtml(this._t("grp.editor"))}</div>
                <div class="muted">${this._escapeHtml(this._t("grp.save_hint"))}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sec" id="dupSelectedGrpBtn">${this._escapeHtml(this._t("common.duplicate"))}</button>
                <button class="btn btn-danger" id="delSelectedGrpBtn">${this._escapeHtml(this._t("common.remove"))}</button>
              </div>
            </div>

            <div style="margin-bottom:14px;">
              <label>${this._escapeHtml(this._t("grp.phrases"))}</label>
              <input value="${this._escapeHtml((active.phrases || []).join(", "))}" data-grp-edit="${activeIdx}" data-field="phrases" placeholder="${this._escapeHtml(this._eg("ex.group_phrases"))}" />
            </div>

            <div class="grid2" style="margin-bottom:14px;">
              <div>
                <label>${this._escapeHtml(this._t("grp.action"))}</label>
                <select data-grp-edit="${activeIdx}" data-field="service">
                  ${GROUP_COMMAND_SERVICES.map((item) => '<option value="' + item.service + '"' + (active.service === item.service ? " selected" : "") + ">" + this._escapeHtml(item.service + " — " + this._t(item.label)) + "</option>").join("")}
                </select>
              </div>
              <div>
                <label>${this._escapeHtml(this._t("ent.resp_optional"))}</label>
                <input value="${this._escapeHtml(active.responseTemplate || "")}" data-grp-edit="${activeIdx}" data-field="responseTemplate" placeholder="${this._escapeHtml(this._respPlaceholderFor("active"))}" />
              </div>
            </div>

            <div>
              <label>${this._escapeHtml(this._t(targetDomain === "switch" ? "grp.targets_switch" : "grp.targets_light"))} (<span id="grpSelectedCount">${(active.entityIds || []).length}</span>)</label>
              <div class="chip-list" id="grpSelectedChips"></div>
              <input id="grpEntitySearch" value="${this._escapeHtml(this._grpEntitySearch)}" placeholder="${this._escapeHtml(this._t("grp.filter_ph", { domain: targetDomain + ".*" }))}" />
              <div class="sugg" id="grpEntityPickerBox" style="max-height:240px;"></div>
            </div>
          ` : '<div class="muted">' + this._escapeHtml(this._t("grp.pick_hint")) + "</div>"}
        </div>
      </div>
    `;
  }

  _renderCommandsTab(ws) {
    const configured = new Set();
    (ws.actions || []).forEach((a) => (a.domains || []).forEach((d) => configured.add(d)));
    const builtInDomains = this._commandBuiltInDomains();
    const domains = [
      ...builtInDomains,
      ...[...configured].filter((d) => !builtInDomains.includes(d)).sort(),
    ];
    const settings = ws.settings || {};
    return `
      <div class="domain-grid" style="margin-bottom:20px;">
        ${domains.map((dom) => {
          const acts = (ws.actions || []).filter((a) => (a.domains || []).includes(dom));
          return `<button class="domain-card" data-open-domain="${this._escapeHtml(dom)}">
            <div class="row" style="margin-bottom:8px;"><strong>${this._escapeHtml(dom)}</strong><span class="muted">${this._escapeHtml(this._t("cmd.edit_aliases"))}</span></div>
            ${acts.length ? acts.map((a) => '<div style="font-size:12px;margin-bottom:4px;"><span class="mono" style="color:var(--primary-color,#0369a1);">' + this._escapeHtml(this._shownService(a)) + "</span>" + (a.slotType === "option" ? '<span class="badge">{option}</span>' : a.requiresNumber ? '<span class="badge">{number}</span>' : "") + " → " + this._escapeHtml((a.phrases || []).join(", ")) + "</div>").join("") : '<div class="muted">' + this._escapeHtml(this._t("cmd.click_assign")) + "</div>"}
          </button>`;
        }).join("")}
        <button class="domain-card" data-open-domain="${this._escapeHtml(this._commandDomains().find((d) => !domains.includes(d)) || "light")}">
          <div class="row" style="margin-bottom:8px;"><strong>+ ${this._escapeHtml(this._t("cmd.other_domain"))}</strong></div>
          <div class="muted">${this._escapeHtml(this._t("cmd.other_domain_hint"))}</div>
        </button>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">${this._escapeHtml(this._t("set.lang_title"))}</div>
        <div class="muted" style="margin-bottom:12px;">
          ${this._escapeHtml(this._t("set.detected"))} <strong>${this._escapeHtml(this._detectedLanguage.raw_code || "?")}</strong>
          ${this._detectedLanguage.source ? " (" + this._escapeHtml(this._detectedLanguage.source) + ")" : ""}.
          ${this._escapeHtml(this._t("set.lang_hint"))}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <select id="langPackSel" style="flex:1;min-width:220px;">
            ${(this._availableLanguages || []).map((lang) => '<option value="' + this._escapeHtml(lang.code) + '"' + (this._selectedLangPack === lang.code ? " selected" : "") + ">" + this._escapeHtml(lang.label) + "</option>").join("")}
          </select>
          <button class="btn btn-sec" id="applyLangPackBtn" ${this._saving ? "disabled" : ""}>${this._escapeHtml(this._t("set.load_pack"))}</button>
        </div>

        <div style="font-weight:700;margin-bottom:12px;padding-top:12px;border-top:1px solid var(--divider-color,#e2e8f0);">${this._escapeHtml(this._t("set.engine_title"))}</div>
        <div class="grid2">
          <div>
            <label>${this._escapeHtml(this._t("set.fallback"))}</label>
            <select data-setting="fallbackAgentId">
              <option value="">${this._escapeHtml(this._t("set.fallback_none"))}</option>
              ${this._conversationAgents.map((id) => '<option value="' + this._escapeHtml(id) + '"' + (settings.fallbackAgentId === id ? " selected" : "") + ">" + this._escapeHtml(id) + "</option>").join("")}
            </select>
          </div>
          <div>
            <label>${this._escapeHtml(this._t("set.fillers"))}</label>
            <input value="${this._escapeHtml((settings.fillerWords || []).join(", "))}" data-setting="fillerWords" placeholder="${this._escapeHtml(this._eg("ex.fillers"))}" />
          </div>
          <div>
            <label>${this._escapeHtml(this._t("set.unknown"))}</label>
            <input value="${this._escapeHtml(settings.unknownResponse || "")}" data-setting="unknownResponse" placeholder="${this._escapeHtml(this._ex("ex.unknown_reply"))}" />
          </div>
          <div>
            <label>${this._escapeHtml(this._t("set.unavailable"))}</label>
            <input value="${this._escapeHtml(settings.unavailableResponse || "")}" data-setting="unavailableResponse" placeholder="${this._escapeHtml(this._ex("ex.unavailable_reply"))}" />
          </div>
          <div>
            <label><input type="checkbox" style="width:auto;margin-right:6px;" ${settings.foldDiacritics !== false ? "checked" : ""} data-setting="foldDiacritics" /> ${this._escapeHtml(this._t("set.fold"))}</label>
          </div>
          <div>
            <label><input type="checkbox" style="width:auto;margin-right:6px;" ${settings.enableFuzzyFallback !== false ? "checked" : ""} data-setting="enableFuzzyFallback" /> ${this._escapeHtml(this._t("set.fuzzy"))}</label>
          </div>
        </div>
      </div>
    `;
  }

  _renderCombinationsTab() {
    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="seg">
          <button class="${this._comboSubtab === "phrases" ? "active" : ""}" data-combo-tab="phrases">${this._escapeHtml(this._t("combo.phrases"))} (${this._combinations.total})</button>
          <button class="${this._comboSubtab === "yaml" ? "active" : ""}" data-combo-tab="yaml">${this._escapeHtml(this._t("combo.yaml"))}</button>
        </div>
        ${this._comboSubtab === "yaml" ? '<button class="btn btn-sec" id="copyYamlBtn">' + this._escapeHtml(this._t("combo.copy")) + "</button>" : ""}
      </div>

      ${this._comboSubtab === "phrases" ? `
        <div class="card" style="padding:0;overflow:auto;">
          <table>
            <thead><tr><th>${this._escapeHtml(this._t("combo.col_phrase"))}</th><th>${this._escapeHtml(this._t("combo.col_entity"))}</th><th>${this._escapeHtml(this._t("combo.col_action"))}</th><th>${this._escapeHtml(this._t("combo.col_reply"))}</th></tr></thead>
            <tbody>
              ${(this._combinations.phrases || []).map((p) => `<tr>
                <td><strong>${this._escapeHtml(p.phrase)}</strong></td>
                <td class="mono">${this._escapeHtml(p.entity_id)}</td>
                <td class="mono">${this._escapeHtml(p.service)}${p.option ? " = " + this._escapeHtml(p.option) : ""}</td>
                <td>${p.response ? this._escapeHtml(p.response) : '<span class="muted">' + this._escapeHtml(this._t("common.silent")) + "</span>"}</td>
              </tr>`).join("") || '<tr><td colspan="4" class="muted">' + this._escapeHtml(this._t("combo.none")) + "</td></tr>"}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="card">
          <div class="muted" style="margin-bottom:8px;">${this._escapeHtml(this._t("combo.synced"))} <code>/config/lexi_assist_automations.yaml</code></div>
          <pre>${this._escapeHtml(this._combinations.automations_yaml || "")}</pre>
        </div>
      `}
    `;
  }

  _renderTesterTab() {
    const r = this._testResult;
    return `
      <div class="card">
        <label>${this._escapeHtml(this._t("test.label"))}</label>
        <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
          <input id="testInput" style="flex:1;min-width:240px;" placeholder="${this._escapeHtml(this._eg("ex.test_phrase"))}" value="${this._escapeHtml(this._testText)}" />
          <button class="btn btn-sec" id="runDryTestBtn">${this._escapeHtml(this._t("test.dry"))}</button>
          <button class="btn" id="runRealTestBtn">${this._escapeHtml(this._t("test.real"))}</button>
        </div>
        ${r ? `
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--divider-color,#e2e8f0);">
            <div class="row" style="margin-bottom:8px;">
              <strong>${r.matched ? this._escapeHtml(this._t("test.matched", { type: r.match_type })) : this._escapeHtml(this._t("test.no_match"))}</strong>
              <span class="mono">${r.latency_ms} ms</span>
            </div>
            ${r.matched ? (r.rendered_speech ? '<div style="font-size:15px;margin-bottom:10px;">' + this._escapeHtml(this._t("test.reply")) + ' <strong>"' + this._escapeHtml(r.rendered_speech) + '"</strong></div>' : '<div style="font-size:14px;margin-bottom:10px;" class="muted">' + this._escapeHtml(this._t("test.reply")) + " <strong>" + this._escapeHtml(this._t("common.silent")) + "</strong></div>") : ""}
            <pre>${this._escapeHtml(JSON.stringify(r, null, 2))}</pre>
          </div>
        ` : ""}
      </div>
    `;
  }

  /** Option (value list) editor used in the command modal — global values for all entities. */
  _renderDraftOptions(item, itemIdx, catalog, attr) {
    const k = (v) => this._escapeHtml(JSON.stringify(v));
    const rows = item.options || [];
    return `<div class="slot-box">
      <div class="row" style="margin-bottom:6px;">
        <span style="font-size:12px;font-weight:600;">${this._escapeHtml(this._t("cmd.global_values"))}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${catalog ? `<button class="btn btn-sec btn-sm" data-cmd-opt-db="${k([itemIdx, catalog])}">📚 ${this._escapeHtml(this._t("opt.from_db"))}</button>` : ""}
          <button class="btn btn-sec btn-sm" data-cmd-opt-add="${itemIdx}">+ ${this._escapeHtml(this._t("opt.add_manual"))}</button>
        </div>
      </div>
      ${attr ? `<div class="muted" style="margin-bottom:6px;">${this._escapeHtml(this._t("cmd.per_entity_hint", { attr }))}</div>` : ""}
      ${rows.map((r, i) => `<div class="opt-row">
          <input class="mono" value="${this._escapeHtml(r.value)}" data-cmd-opt="${k([itemIdx, i, "value"])}" placeholder="${this._escapeHtml(this._t("opt.value_ph"))}" />
          <input value="${this._escapeHtml((r.phrases || []).join(", "))}" data-cmd-opt="${k([itemIdx, i, "phrases"])}" placeholder="${this._escapeHtml(this._t("opt.aliases_ph", { value: r.value || "…" }))}" />
          <button class="chip-x" title="${this._escapeHtml(this._t("common.remove"))}" data-cmd-opt-del="${k([itemIdx, i])}">×</button>
        </div>`).join("")}
    </div>`;
  }

  _renderCommandModal(ws) {
    if (!this._cmdDraft || this._cmdDraft.domain !== this._cmdDomain) this._initCmdDraft(ws);
    const domains = this._commandDomains();
    const items = this._cmdDraft.items;
    const k = (v) => this._escapeHtml(JSON.stringify(v));
    return `<div class="backdrop"><div class="modal">
      <div class="row" style="margin-bottom:14px;"><h2 style="margin:0;font-size:16px;">${this._escapeHtml(this._t("cmd.title"))}</h2><button class="btn btn-sec" id="closeModalBtn">${this._escapeHtml(this._t("common.close"))}</button></div>
      <div style="margin-bottom:14px;">
        <label>${this._escapeHtml(this._t("cmd.domain"))}</label>
        <select id="cmdDomainSel">${domains.map((d) => '<option value="' + this._escapeHtml(d) + '"' + (d === this._cmdDomain ? " selected" : "") + ">" + this._escapeHtml(d) + "</option>").join("")}</select>
        <div class="muted" style="margin-top:6px;">${this._escapeHtml(this._t("cmd.attr_hint"))}</div>
      </div>
      ${items.map((item, idx) => {
        if (item.builtIn) {
          const def = item.def;
          return `<div class="card" style="padding:12px;">
            <div style="font-weight:600;font-size:13px;margin-bottom:8px;">${this._escapeHtml(this._t(def.label))} <span class="mono muted">${this._escapeHtml(def.call || def.service)}${def.field ? " · " + this._escapeHtml(def.field) : ""}</span>${def.slot ? '<span class="badge">{' + def.slot + "}</span>" : ""}</div>
            <div style="margin-bottom:8px;"><label>${this._escapeHtml(this._t(def.slot === "option" ? "cmd.verbs_option" : def.slot === "number" ? "cmd.verbs_number" : "cmd.verbs"))}</label><input data-cmd-field="${k([idx, "phrases"])}" value="${this._escapeHtml(item.phrases)}" placeholder="${this._escapeHtml(this._eg(def.slot === "option" ? "ex.verbs_set_option" : def.slot === "number" ? "ex.verbs_set_number" : "ex.verbs"))}" /></div>
            <div><label>${this._escapeHtml(this._t("cmd.reply"))}${def.slot ? " — " + this._escapeHtml(this._t("cmd.reply_slot", { slot: "{" + def.slot + "}" })) : ""}</label><input data-cmd-field="${k([idx, "reply"])}" value="${this._escapeHtml(item.reply)}" placeholder="${this._escapeHtml(this._t("cmd.reply_ph"))}" /></div>
            ${def.slot === "option" ? this._renderDraftOptions(item, idx, def.catalog, def.attr) : ""}
          </div>`;
        }
        return `<div class="card" style="padding:12px;border-style:dashed;">
          <div class="row" style="margin-bottom:8px;">
            <div style="font-weight:600;font-size:13px;">${this._escapeHtml(this._t("cmd.custom"))}</div>
            <button class="btn btn-danger btn-sm" data-cmd-del="${idx}">${this._escapeHtml(this._t("common.remove"))}</button>
          </div>
          <div class="grid2" style="margin-bottom:8px;">
            <div><label>${this._escapeHtml(this._t("cmd.custom_name"))}</label><input data-cmd-field="${k([idx, "name"])}" value="${this._escapeHtml(item.name)}" placeholder="${this._escapeHtml(this._t("cmd.custom_name_ph"))}" /></div>
            <div><label>${this._escapeHtml(this._t("cmd.custom_service"))}</label><input class="mono" data-cmd-field="${k([idx, "callService"])}" value="${this._escapeHtml(item.callService)}" placeholder="${this._escapeHtml(this._cmdDomain)}.set_xxx" /></div>
            <div style="grid-column:1/-1;"><label>${this._escapeHtml(this._t("cmd.custom_data"))}</label><input class="mono" data-cmd-field="${k([idx, "dataTemplate"])}" value="${this._escapeHtml(item.dataTemplate)}" placeholder='{"brightness_pct": 30}' /></div>
          </div>
          <div style="margin-bottom:8px;"><label>${this._escapeHtml(this._t("cmd.verbs"))}</label><input data-cmd-field="${k([idx, "phrases"])}" value="${this._escapeHtml(item.phrases)}" placeholder="${this._escapeHtml(this._eg("ex.verbs"))}" /></div>
          <div><label>${this._escapeHtml(this._t("cmd.reply"))}</label><input data-cmd-field="${k([idx, "reply"])}" value="${this._escapeHtml(item.reply)}" placeholder="${this._escapeHtml(this._t("cmd.reply_ph"))}" /></div>
        </div>`;
      }).join("")}
      <div class="row" style="margin-top:12px;">
        <button class="btn btn-sec" id="addCustomCmdBtn">+ ${this._escapeHtml(this._t("cmd.add_custom"))}</button>
        <button class="btn" id="saveCmdModalBtn">${this._escapeHtml(this._t("cmd.save"))}</button>
      </div>
    </div></div>`;
  }

  _renderEntityModal(totalHaCount) {
    return `<div class="backdrop"><div class="modal">
      <div class="row" style="margin-bottom:14px;"><h2 style="margin:0;font-size:16px;">${this._escapeHtml(this._t("entm.title"))}</h2><button class="btn btn-sec" id="closeModalBtn">${this._escapeHtml(this._t("common.close"))}</button></div>
      <div style="margin-bottom:12px;">
        <label>${this._escapeHtml(this._t("entm.search", { count: totalHaCount }))}</label>
        <input id="entSearchInput" value="${this._escapeHtml(this._entSearch)}" placeholder="${this._escapeHtml(this._t("entm.search_ph"))}" />
        <div class="sugg" id="entSuggestionsBox"></div>
      </div>
      <div style="margin-bottom:12px;">
        <label>${this._escapeHtml(this._t("ent.mode"))}</label>
        <select id="entModeSel">
          <option value="active" ${this._entMode === "active" ? "selected" : ""}>${this._escapeHtml(this._t("mode.active"))}</option>
          <option value="direct" ${this._entMode === "direct" ? "selected" : ""}>${this._escapeHtml(this._t("mode.direct"))}</option>
          <option value="passive" ${this._entMode === "passive" ? "selected" : ""}>${this._escapeHtml(this._t("mode.passive"))}</option>
        </select>
      </div>
      <div id="entDirectSvcWrap" style="margin-bottom:12px;display:${this._entMode === "direct" ? "block" : "none"};">
        <label>${this._escapeHtml(this._t("ent.direct_service"))}</label>
        <input id="entDirectSvcInput" class="mono" value="${this._escapeHtml(this._entDirectService)}" placeholder="script.turn_on" />
      </div>
      <div style="margin-bottom:12px;">
        <label id="entAliasLabel">${this._escapeHtml(this._aliasLabelFor(this._entMode))}</label>
        <input id="entAliasInput" value="${this._escapeHtml(this._entAliases)}" placeholder="${this._escapeHtml(this._aliasPlaceholderFor(this._entMode))}" />
      </div>
      <div style="margin-bottom:14px;">
        <label id="entRespLabel">${this._escapeHtml(this._entMode === "passive" ? this._t("ent.resp_passive") : this._t("ent.resp_optional"))}</label>
        <input id="entRespInput" value="${this._escapeHtml(this._entResponse)}" placeholder="${this._escapeHtml(this._respPlaceholderFor(this._entMode))}" />
      </div>
      <div class="muted" style="margin-bottom:12px;">${this._escapeHtml(this._t("entm.options_hint"))}</div>
      <div style="text-align:right;"><button class="btn" id="saveEntModalBtn">${this._escapeHtml(this._t("entm.save"))}</button></div>
    </div></div>`;
  }
}

customElements.define("lexi-assist-panel", LexiAssistPanel);
