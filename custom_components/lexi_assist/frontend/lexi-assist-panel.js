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
const _depsReady = Promise.all([
  import("./lexi-option-catalog.js" + _q),
  import("./lexi-i18n.js" + _q),
  import("./lexi-learn.js" + _q),
]).then(([catalog, i18n, learn]) => {
  ({ getCatalogOptions, getCatalogPhrases } = catalog);
  ({ translate, resolveUiLanguage, UI_LANGUAGES, hasLanguage } = i18n);
  // 1.4.0b5: "✨ Learned" tab (learning mode + queue of sentences to learn)
  learn.installLearn(LexiAssistPanel.prototype, { foldText, searchWords, tokenScore, groupAction });
});

const TEMP_SUFFIXES = ["°c", "°f", "°", "degrees", "degree", "stupňov", "stupne", "stupeň", "stupňů", "stupně", "stopni", "stopnie", "grad", "grade", "fok", "fokra", "stupnjeva", "stupnja", "градусов", "градуса", "градусів", "градуси", "graden", "degrés", "degré", "gradi", "grado"];
const PCT_SUFFIXES = ["%", "percent", "percento", "percenta", "prozent", "procent", "procenta", "procentu", "posto", "százalék", "százalékra", "процентов", "процента", "відсотків", "відсотки", "pour cent", "per cento"];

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
  remote: [
    { service: "remote.turn_on", label: "svc.turn_on", reply: "reply.on" },
    { service: "remote.turn_off", label: "svc.turn_off", reply: "reply.off" },
    { service: "remote.send_command", label: "svc.remote_command", reply: "", slot: "option", field: "command", catalog: "remote_key", silent: true },
  ],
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

/** Words of a text for search: folded, split on spaces and entity_id separators. */
function searchWords(text) {
  return foldText(text).split(/[\s._:/,()-]+/).filter(Boolean);
}

/** 3 = word starts with the token, 2 = same stem (4+ shared letters: natasi ~ natasha), 1 = inside a word. */
function tokenScore(token, words) {
  let best = 0;
  for (const w of words) {
    if (w.startsWith(token)) return 3;
    if (token.length >= 4 && w.length >= 4) {
      let n = 0;
      while (n < token.length && n < w.length && token[n] === w[n]) n++;
      if (n >= 4 && n >= token.length - 2) best = Math.max(best, 2);
    }
    if (!best && w.includes(token)) best = 1;
  }
  return best;
}

/**
 * Score of a record for a search query: every query word must be found in some field
 * (any order); fields are [text, weight]. 0 = no match; an empty query matches everything.
 */
function smartScore(query, fields) {
  const tokens = searchWords(query);
  if (!tokens.length) return 1;
  const prepared = fields.map(([text, weight]) => [searchWords(text), weight]);
  let total = 0;
  for (const t of tokens) {
    let best = 0;
    for (const [words, weight] of prepared) best = Math.max(best, tokenScore(t, words) * weight);
    if (!best) return 0;
    total += best;
  }
  return total;
}

/** Group commands switch entities of any of these domains; each gets the service of its own domain. */
const GROUP_ACTIONS = ["turn_on", "turn_off", "toggle"];
const GROUP_DOMAINS = {
  light: GROUP_ACTIONS, switch: GROUP_ACTIONS, fan: GROUP_ACTIONS, input_boolean: GROUP_ACTIONS,
  media_player: GROUP_ACTIONS, climate: GROUP_ACTIONS, humidifier: GROUP_ACTIONS,
  water_heater: ["turn_on", "turn_off"], remote: GROUP_ACTIONS, siren: GROUP_ACTIONS,
  camera: ["turn_on", "turn_off"], automation: GROUP_ACTIONS, script: GROUP_ACTIONS,
};

/** turn_on / turn_off / toggle of a group command (up to 1.3.3 stored as light.turn_off etc.). */
function groupAction(grp) {
  if (GROUP_ACTIONS.includes(grp.action)) return grp.action;
  const act = String(grp.service || "light.turn_off").split(".").pop();
  return GROUP_ACTIONS.includes(act) ? act : "turn_off";
}

const SCROLL_KEEP = [".content", ".list-card", ".table-wrap", ".modal"];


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
    this._entNotice = null; // {id, kind, eid, otherId} warning shown in the entity editor
    this._entityIssues = { ready: false, missing: [], renamed: [] }; // entities gone from / renamed in HA (1.4.0b3)
    this._renameSeq = null;
    this._fixPick = {};
    this._listQ = { grp: "", attr: "", cmd: "" };
    this._listSort = { grp: "newest", attr: "newest", cmd: "default" };
    try {
      Object.assign(this._listSort, JSON.parse(window.localStorage.getItem("lexi_assist_list_sort") || "{}"));
    } catch {}
    this._scrollMem = {};
    this._renderedTab = null;
    this._scrollToActive = false;
    this._dirty = new Set(); // "ent:<id>" | "grp:<id>" | "attr:<id>" edited since the last save
    this._saveCheck = null;
    this._comboSubtab = "phrases";

    this._modal = null; // null | "savecheck" | "dicts"
    this._dicts = []; // named dictionaries (1.4): one active per language
    this._editingId = "";
    this._langWarning = null;
    this._dictForm = { name: "", language: "", mode: "pack" };
    this._testDictId = "";
    this._cmdDomain = "light"; // selected domain in Commands, or "@settings"
    this._cmdDraft = null;
    this._cmdErrors = [];
    this._grpDomFilter = "all";
    this._combo = { query: "", sort: "phrase_asc", source: "all", collisions: false, blocked: false };
    this._savedSnapshot = "";

    this._testText = "";
    this._testResult = null;
    this._saving = false;
    this._statusMsg = "";

    // Unsaved-changes marker on the Save button follows every edit in the panel.
    const refresh = () => {
      if (this._dirtyRaf) return;
      this._dirtyRaf = requestAnimationFrame(() => {
        this._dirtyRaf = 0;
        this._refreshSaveBtn();
      });
    };
    ["input", "change", "click"].forEach((ev) => this.shadowRoot.addEventListener(ev, refresh));
    this._onBeforeUnload = (e) => {
      if (this._hasUnsaved()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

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

  connectedCallback() {
    window.addEventListener("beforeunload", this._onBeforeUnload);
    if (this._workspace && this._learnStartPolling) this._learnStartPolling();
  }

  disconnectedCallback() {
    window.removeEventListener("beforeunload", this._onBeforeUnload);
    if (this._learnTimer) { clearInterval(this._learnTimer); this._learnTimer = null; }
  }

  /** Workspace as it would be saved (panel-only "_" keys left out). */
  _snapshot() {
    return this._workspace
      ? JSON.stringify(this._workspace, (k, v) => (k.startsWith("_") ? undefined : v))
      : "";
  }

  _hasUnsaved() {
    return Boolean(this._workspace) && this._snapshot() !== this._savedSnapshot;
  }

  _refreshSaveBtn() {
    const btn = this.shadowRoot.getElementById("saveBtn");
    if (!btn || this._saving) return;
    const dirty = this._hasUnsaved();
    btn.classList.toggle("btn-dirty", dirty);
    btn.textContent = this._t("top.save") + (dirty ? " •" : "");
    btn.title = dirty ? this._t("top.unsaved") : "";
  }

  set narrow(value) {
    this._narrow = Boolean(value);
  }

  set hass(hass) {
    const firstLoad = !this._hass;
    this._hass = hass;
    if (firstLoad) {
      this._loadWorkspace();
    } else if (!this._entityCheckTimer) {
      // Entities added, renamed or removed in Home Assistant: refresh the warnings (1.4.0b3).
      this._entityCheckTimer = setTimeout(() => {
        this._entityCheckTimer = null;
        const sig = Object.keys((this._hass && this._hass.states) || {}).sort().join(",");
        if (this._entitySig !== undefined && sig !== this._entitySig) this._checkEntityIssues();
        this._entitySig = sig;
      }, 2000);
    }
  }

  async _checkEntityIssues() {
    if (!this._hass || !this._workspace) return;
    try {
      const before = JSON.stringify(this._entityIssues);
      const res = await this._hass.callWS({ type: "lexi_assist/entity_fix", action: "check" });
      this._applyDicts(res);
      if (typeof res.rename_seq === "number" && typeof this._renameSeq === "number" && res.rename_seq > this._renameSeq && !this._hasUnsaved() && !this._saving) {
        await this._loadWorkspace(); // the opened dictionary now has the new entity ids
        return;
      }
      if (JSON.stringify(this._entityIssues) !== before) this._render();
    } catch (err) {
      /* the next change tries again */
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
    const m = String(ent.id || "").match(/^[a-z]+-(\d{10,})/);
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
      this._applyDicts(res);
      if (typeof res.rename_seq === "number") this._renameSeq = res.rename_seq;
      this._entitySig = Object.keys((this._hass && this._hass.states) || {}).sort().join(",");
      if (this._workspace && !Array.isArray(this._workspace.groupCommands)) {
        this._workspace.groupCommands = [];
      }
      if (this._workspace && !Array.isArray(this._workspace.attributeCommands)) {
        this._workspace.attributeCommands = [];
      }
      (this._workspace.groupCommands || []).forEach((g) => (g.action = groupAction(g)));
      this._savedSnapshot = this._snapshot();
      this._stats = res.stats;
      this._haEntities = res.ha_entities || [];
      this._conversationAgents = res.conversation_agents || [];
      this._detectedLanguage = res.detected_language || {};
      // The Assist language goes first, the rest stays in the server's (alphabetical) order.
      const detectedCode = this._detectedLanguage.preset_code;
      this._availableLanguages = (res.available_languages || []).slice().sort(
        (a, b) => (b.code === detectedCode && detectedCode !== "custom") - (a.code === detectedCode && detectedCode !== "custom")
      );
      this._selectedLangPack =
        (res.workspace && res.workspace.settings && res.workspace.settings.languageCode) ||
        this._detectedLanguage.preset_code ||
        "custom";
      this._render();
      if (this._learnStartPolling) this._learnStartPolling();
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
      this._applyDicts(res);
      this._savedSnapshot = this._snapshot();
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
      const c = this._combo;
      this._combinations = await this._hass.callWS({
        type: "lexi_assist/get_combinations",
        limit: 500,
        query: c.query,
        sort: c.sort,
        source: c.source,
        only_collisions: c.collisions,
        only_blocked: Boolean(c.blocked),
      });
      this._render();
      if (c.refocus) {
        const inp = this.shadowRoot.getElementById("comboSearch");
        if (inp) {
          inp.focus();
          try { inp.setSelectionRange(c.refocus, c.refocus); } catch {}
        }
        c.refocus = 0;
      }
    } catch (err) {
      this._statusMsg = this._t("status.combo_error") + " " + (err.message || err);
      this._render();
    }
  }

  async _saveWorkspace(force = false) {
    if (!this._hass || !this._workspace) return;
    // A spoken name with no aliases is used as the first alias (instead of failing the check).
    (this._workspace.entities || []).forEach((e) => {
      const label = String(e.spokenLabel || "").trim();
      if (label && !(e.standaloneForms || []).length) e.standaloneForms = [label];
    });
    const issues = this._collectSaveIssues(this._workspace);
    if (issues.errors.length || (!force && issues.warnings.length)) {
      this._saveCheck = issues;
      this._modal = "savecheck";
      this._render();
      return;
    }
    // Spoken name defaults to the first alias (as the old "Add entity" dialog did).
    (this._workspace.entities || []).forEach((e) => {
      if (!String(e.spokenLabel || "").trim() && (e.standaloneForms || []).length) e.spokenLabel = e.standaloneForms[0];
    });
    this._saving = true;
    this._render();
    try {
      const res = await this._hass.callWS({
        type: "lexi_assist/save_workspace",
        dictionary_id: this._editingId || undefined,
        rename_seq: typeof this._renameSeq === "number" ? this._renameSeq : undefined,
        // keys starting with "_" (copy markers) are panel-only
        workspace: JSON.parse(JSON.stringify(this._workspace, (k, v) => (k.startsWith("_") ? undefined : v))),
      });
      this._dirty.clear();
      this._applyDicts(res);
      if (res.workspace) this._workspace = res.workspace; // entities renamed in HA meanwhile: the saved copy has the new ids
      if (typeof res.rename_seq === "number") this._renameSeq = res.rename_seq;
      ["entities", "groupCommands", "attributeCommands"].forEach((key) =>
        (this._workspace[key] || []).forEach((rec) => {
          delete rec._copyOf;
          delete rec._isNew;
        })
      );
      this._savedSnapshot = this._snapshot();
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

  // ---------- named dictionaries (1.4) ----------

  _applyDicts(res) {
    if (!res || !Array.isArray(res.dictionaries)) return;
    this._dicts = res.dictionaries;
    this._editingId = res.editing_id || "";
    this._langWarning = res.language_warning || null;
    if (res.entity_issues) this._entityIssues = res.entity_issues;
    if (this._testDictId && !this._dicts.some((d) => d.id === this._testDictId)) this._testDictId = "";
  }

  _dictInfo(id) {
    return this._dicts.find((d) => d.id === (id || this._editingId)) || null;
  }

  _langLabel(code) {
    const pack = (this._availableLanguages || []).find((l) => l.code === code);
    return pack ? pack.label : String(code || "").toUpperCase();
  }

  /** Runs a dictionaries action; reloads the opened dictionary when it changed. */
  async _dictAction(action, extra = {}) {
    if (!this._hass) return null;
    const before = this._editingId;
    try {
      const res = await this._hass.callWS({ type: "lexi_assist/dictionaries", action, ...extra });
      this._applyDicts(res);
      if (this._editingId !== before) {
        this._dirty.clear();
        this._combinations = null;
        this._testResult = null;
        this._entNotice = null;
        this._scrollMem = {}; // another dictionary: lists start at the top
        await this._loadWorkspace();
        if (this._tab === "combinations") await this._loadCombinations();
      } else {
        this._render();
      }
      return res;
    } catch (err) {
      this._statusMsg = this._t("dict.error") + " " + (err.message || err);
      this._render();
      return null;
    }
  }

  /** Leaving the opened dictionary with unsaved changes asks first. */
  async _confirmLeave() {
    if (!this._hasUnsaved()) return true;
    return this._ask({ message: this._t("dict.discard_confirm"), ok: this._t("dlg.discard"), danger: true });
  }

  /**
   * In-panel replacement for the browser's confirm / prompt windows.
   * Resolves to true/false, or with `input` to the entered text / null.
   */
  _ask(opts) {
    if (this._dialog) this._dialog.resolve(this._dialog.value !== undefined ? null : false);
    return new Promise((resolve) => {
      this._dialog = { ...opts, value: opts.input !== undefined ? String(opts.input) : undefined, resolve: (v) => { this._dialog = null; resolve(v); } };
      this._render();
    });
  }

  _renderDialog() {
    const d = this._dialog;
    if (!d) return "";
    return `<div class="backdrop dlg-backdrop"><div class="modal dlg" role="alertdialog" aria-modal="true">
      ${d.title ? `<h2 style="margin:0 0 10px;font-size:16px;">${this._escapeHtml(d.title)}</h2>` : ""}
      <div class="dlg-msg">${this._escapeHtml(d.message || "")}</div>
      ${d.value !== undefined ? `<input id="dlgInput" style="margin-top:10px;" value="${this._escapeHtml(d.value)}" />` : ""}
      <div class="dlg-actions">
        <button class="btn btn-sec btn-sm" id="dlgCancel">${this._escapeHtml(this._t("dlg.cancel"))}</button>
        <button class="btn btn-sm ${d.danger ? "btn-danger-solid" : ""}" id="dlgOk">${this._escapeHtml(d.ok || this._t("dlg.ok"))}</button>
      </div>
    </div></div>`;
  }

  _bindDialog() {
    const d = this._dialog;
    if (!d) return;
    const root = this.shadowRoot;
    const inp = root.getElementById("dlgInput");
    const answer = (yes) => {
      d.resolve(d.value !== undefined ? (yes ? d.value : null) : Boolean(yes));
      this._render();
    };
    if (inp) inp.oninput = () => (d.value = inp.value);
    root.getElementById("dlgOk").onclick = () => answer(true);
    root.getElementById("dlgCancel").onclick = () => answer(false);
    root.querySelector(".dlg").onkeydown = (e) => {
      if (e.key === "Escape") { e.preventDefault(); answer(false); }
      else if (e.key === "Enter" && e.target === inp) { e.preventDefault(); answer(true); }
    };
    if (inp) { inp.focus(); inp.select(); } else root.getElementById(d.danger ? "dlgCancel" : "dlgOk").focus();
  }

  async _openDict(id) {
    if (!id || id === this._editingId) return;
    if (!(await this._confirmLeave())) { this._render(); return; }
    this._savedSnapshot = this._snapshot(); // discard: the server copy is loaded next
    await this._dictAction("open", { dictionary_id: id });
  }

  async _createDict(opts) {
    if (!(await this._confirmLeave())) return;
    this._savedSnapshot = this._snapshot();
    const res = await this._dictAction("create", opts);
    if (res) {
      this._modal = null;
      this._dictForm = { name: "", language: "", mode: "pack" };
      this._statusMsg = this._t("dict.created", { name: (this._dictInfo() || {}).name || "" });
      this._render();
    }
  }

  _exportDict(id) {
    this._dictAction("export", { dictionary_id: id }).then((res) => {
      if (!res || !res.export) return;
      const blob = new Blob([JSON.stringify(res.export, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "lexiassist-" + String(res.export.name || "dictionary").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() + ".json";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    });
  }

  _importDict(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try { data = JSON.parse(String(reader.result || "")); } catch { data = null; }
      const ws = data && (data.workspace || (data.settings && data.entities ? data : null));
      if (!ws) {
        this._statusMsg = this._t("dict.import_bad");
        this._render();
        return;
      }
      this._createDict({
        mode: "import",
        name: (data.name || file.name.replace(/\.json$/i, "")) + "",
        language: data.language || (ws.settings || {}).languageCode || "",
        workspace: ws,
      });
    };
    reader.readAsText(file);
  }

  _renderDictBar() {
    const cur = this._dictInfo();
    if (!cur) return "";
    return `<div class="dict-row">
      <span title="${this._escapeHtml(this._t("dict.opened"))}">📖</span>
      <select id="dictSel" style="width:auto;max-width:260px;padding:4px 8px;font-size:12px;">
        ${this._dicts.map((d) => `<option value="${this._escapeHtml(d.id)}" ${d.id === this._editingId ? "selected" : ""}>${this._escapeHtml(d.name)} · ${this._escapeHtml(String(d.language || "").toUpperCase())}${d.active ? " ●" : ""}</option>`).join("")}
      </select>
      <span class="badge ${cur.active ? "badge-on" : "badge-off"}" title="${this._escapeHtml(this._t(cur.active ? "dict.active_hint" : "dict.inactive_hint", { lang: String(cur.language || "").toUpperCase() }))}">${this._escapeHtml(this._t(cur.active ? "dict.active" : "dict.inactive"))}</span>
      ${cur.active ? "" : `<button class="btn btn-sec btn-xs" id="dictActivateBtn">${this._escapeHtml(this._t("dict.activate"))}</button>`}
      <button class="btn btn-sec btn-xs" id="dictMgrBtn">${this._escapeHtml(this._t("dict.manage"))}</button>
    </div>`;
  }

  // ---------- entities renamed or removed in Home Assistant (1.4.0b3) ----------

  _missingSet() {
    const iss = this._entityIssues || {};
    return new Set((iss.missing || []).filter((m) => !m.ignored).map((m) => m.entityId));
  }

  _renderEntityIssues() {
    const iss = this._entityIssues || {};
    const open = (iss.missing || []).filter((m) => !m.ignored);
    let out = "";
    if ((iss.renamed || []).length) {
      const list = iss.renamed.slice(-5).map((r) => this._t("watch.renamed_item", { old: r.old, new: r.new, dicts: (r.dictionaryNames || []).join(", ") }));
      out += `<div class="lang-warn watch-ok">
        <div><strong>✓ ${this._escapeHtml(this._t("watch.renamed_title", { count: iss.renamed.length }))}</strong>
        ${list.map((x) => '<div class="muted mono">' + this._escapeHtml(x) + "</div>").join("")}</div>
        <div class="actions"><button class="btn btn-sec btn-sm" id="watchRenamedOk">${this._escapeHtml(this._t("watch.ok"))}</button></div>
      </div>`;
    }
    if (open.length) {
      out += `<div class="lang-warn">
        <div><strong>⚠ ${this._escapeHtml(this._t("watch.missing_title", { count: open.length }))}</strong>
        <div class="muted">${this._escapeHtml(this._t("watch.missing_text", { list: open.slice(0, 4).map((m) => m.entityId).join(", ") + (open.length > 4 ? " …" : "") }))}</div></div>
        <div class="actions"><button class="btn btn-sm" id="watchFixBtn">${this._escapeHtml(this._t("watch.fix"))}</button></div>
      </div>`;
    }
    return out;
  }

  _refLabel(r) {
    const kind = this._t("watch.kind_" + r.kind);
    return (this._dicts.length > 1 ? r.dictionaryName + " · " : "") + kind + (r.name ? " „" + r.name + "“" : "");
  }

  _renderEntityFixModal() {
    const iss = this._entityIssues || {};
    const all = iss.missing || [];
    const open = all.filter((m) => !m.ignored);
    const ignored = all.filter((m) => m.ignored);
    const row = (m, i) => `<div class="card fix-row" style="padding:12px;">
        <div class="mono" style="font-weight:700;">${this._escapeHtml(m.entityId)}</div>
        <div class="muted" style="margin:4px 0 10px;">${this._escapeHtml(this._t("watch.used_in"))} ${m.refs.map((r) => this._escapeHtml(this._refLabel(r))).join(" · ")}</div>
        <div class="row" style="align-items:flex-end;">
          <div style="flex:1;min-width:220px;"><label>${this._escapeHtml(this._t("watch.replace_with"))}</label>${this._renderEntityPicker(`data-fix-new="${i}"`, this._fixPick[m.entityId] || "", this._t("ent.picker_ph"))}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm" data-fix-replace="${i}">${this._escapeHtml(this._t("watch.replace"))}</button>
            <button class="btn btn-danger btn-sm" data-fix-remove="${i}">${this._escapeHtml(this._t("watch.remove"))}</button>
            <button class="btn btn-sec btn-sm" data-fix-ignore="${i}">${this._escapeHtml(this._t("watch.ignore"))}</button>
          </div>
        </div>
      </div>`;
    return `<div class="backdrop"><div class="modal" role="dialog" aria-modal="true" style="max-width:760px;">
      <div class="row"><h2 style="margin:0;font-size:16px;">${this._escapeHtml(this._t("watch.modal_title"))}</h2><button class="btn btn-sec btn-sm" id="closeModalBtn">✕</button></div>
      <div class="muted" style="margin:6px 0 12px;">${this._escapeHtml(this._t("watch.modal_intro"))}</div>
      ${open.length ? open.map((m) => row(m, all.indexOf(m))).join("") : '<div class="muted" style="padding:12px 0;">' + this._escapeHtml(this._t("watch.none")) + "</div>"}
      ${ignored.length ? `<div style="margin-top:14px;font-weight:600;">${this._escapeHtml(this._t("watch.ignored_title"))}</div>
        ${ignored.map((m) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--divider-color,#e2e8f0);"><span class="mono">${this._escapeHtml(m.entityId)}</span><button class="btn btn-sec btn-xs" data-fix-unignore="${all.indexOf(m)}">${this._escapeHtml(this._t("watch.unignore"))}</button></div>`).join("")}` : ""}
    </div></div>`;
  }

  async _entityFix(action, extra = {}) {
    if (!this._hass) return;
    const edits = action === "replace" || action === "remove";
    if (edits && this._hasUnsaved() && !(await this._ask({ message: this._t("watch.unsaved_confirm"), ok: this._t("dlg.continue"), danger: true }))) return;
    try {
      const res = await this._hass.callWS({ type: "lexi_assist/entity_fix", action, ...extra });
      this._applyDicts(res);
      if (edits) {
        this._statusMsg = this._t("watch.done", { count: (res.changed || []).length });
        if ((res.changed || []).length) {
          this._dirty.clear();
          this._combinations = null;
          await this._loadWorkspace();
          return;
        }
      }
      this._render();
    } catch (err) {
      this._statusMsg = this._t("dict.error") + " " + (err.message || err);
      this._render();
    }
  }

  _bindEntityFixEvents($, $$) {
    const ok = $("watchRenamedOk");
    if (ok) ok.onclick = () => this._entityFix("dismiss_renamed");
    const fix = $("watchFixBtn");
    if (fix) fix.onclick = () => { this._modal = "entityfix"; this._render(); };
    if (this._modal !== "entityfix") return;
    const all = (this._entityIssues || {}).missing || [];
    const at = (b, attr) => all[Number(b.getAttribute(attr))];
    $$("[data-fix-new]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const m = at(inp, "data-fix-new");
        if (m) this._fixPick[m.entityId] = inp.value.trim().toLowerCase();
      });
    });
    $$("[data-fix-replace]").forEach((b) => (b.onclick = () => {
      const m = at(b, "data-fix-replace");
      const inp = this.shadowRoot.querySelector('[data-fix-new="' + b.getAttribute("data-fix-replace") + '"]');
      const target = String((inp && inp.value) || this._fixPick[m.entityId] || "").trim().toLowerCase();
      if (!target.includes(".")) {
        if (inp) inp.focus();
        return;
      }
      this._entityFix("replace", { entity_id: m.entityId, new_entity_id: target });
    }));
    $$("[data-fix-remove]").forEach((b) => (b.onclick = async () => {
      const m = at(b, "data-fix-remove");
      if (await this._ask({ message: this._t("watch.remove_confirm", { id: m.entityId, count: m.refs.length }), ok: this._t("common.remove"), danger: true })) this._entityFix("remove", { entity_id: m.entityId });
    }));
    $$("[data-fix-ignore]").forEach((b) => (b.onclick = () => this._entityFix("ignore", { entity_id: at(b, "data-fix-ignore").entityId })));
    $$("[data-fix-unignore]").forEach((b) => (b.onclick = () => this._entityFix("unignore", { entity_id: at(b, "data-fix-unignore").entityId })));
  }

  _renderLangWarning() {
    const w = this._langWarning;
    if (!w) return "";
    const lang = this._langLabel(w.language);
    const cand = (w.candidates || []).map((id) => this._dictInfo(id)).filter(Boolean);
    return `<div class="lang-warn">
      <div><strong>⚠ ${this._escapeHtml(this._t("dict.warn_title", { lang }))}</strong>
      <div class="muted">${this._escapeHtml(this._t("dict.warn_text", { lang, active: (w.activeLanguages || []).map((c) => c.toUpperCase()).join(", ") || "—" }))}</div></div>
      <div class="actions">
        ${cand.map((d) => `<button class="btn btn-sm" data-warn-activate="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.warn_activate", { name: d.name }))}</button>`).join("")}
        <button class="btn btn-sm ${cand.length ? "btn-sec" : ""}" id="warnDupBtn">${this._escapeHtml(this._t("dict.warn_duplicate", { lang }))}</button>
        <button class="btn btn-sec btn-sm" id="warnNewBtn">${this._escapeHtml(this._t("dict.warn_new", { lang }))}</button>
        <button class="btn btn-sec btn-sm" id="warnIgnoreBtn">${this._escapeHtml(this._t("dict.warn_ignore"))}</button>
      </div>
    </div>`;
  }

  _dictFormLang() {
    return this._dictForm.language || ((this._detectedLanguage || {}).base_code) || (this._dictInfo() || {}).language || "en";
  }

  /** Name offered in the New dictionary form until the user types their own. */
  _suggestDictName() {
    const f = this._dictForm;
    const cur = this._dictInfo() || {};
    const lang = this._dictFormLang();
    if (f.mode === "duplicate" && cur.name) {
      return lang !== cur.language ? cur.name + " (" + String(lang).toUpperCase() + ")" : this._t("dict.copy_name", { name: cur.name });
    }
    return this._t("dict.default_new");
  }

  _renderDictsModal() {
    const f = this._dictForm;
    const langs = (this._availableLanguages || []).filter((l) => l.code !== "custom");
    const formLang = this._dictFormLang();
    const knownLang = langs.some((l) => l.code === formLang);
    const cur = this._dictInfo() || {};
    return `<div class="backdrop"><div class="modal" role="dialog" aria-modal="true" style="max-width:820px;">
      <div class="row"><h2 style="margin:0;font-size:16px;">${this._escapeHtml(this._t("dict.title"))}</h2><button class="btn btn-sec btn-sm" id="closeModalBtn">✕</button></div>
      <div class="muted" style="margin:6px 0 12px;">${this._escapeHtml(this._t("dict.intro"))}</div>
      <div class="table-wrap"><table>
        <thead><tr><th>${this._escapeHtml(this._t("dict.col_name"))}</th><th>${this._escapeHtml(this._t("dict.col_lang"))}</th><th>${this._escapeHtml(this._t("dict.col_content"))}</th><th>${this._escapeHtml(this._t("dict.col_active"))}</th><th></th></tr></thead>
        <tbody>${this._dicts.map((d) => `<tr ${d.id === this._editingId ? 'class="dict-open"' : ""}>
          <td><strong>${this._escapeHtml(d.name)}</strong>${d.id === this._editingId ? ' <span class="badge">' + this._escapeHtml(this._t("dict.opened_badge")) + "</span>" : ""}</td>
          <td>${this._escapeHtml(String(d.language || "").toUpperCase())}</td>
          <td class="muted">${this._escapeHtml([this._t("dict.content_e", { count: d.entityCount }), this._t("dict.content_g", { count: d.groupCount }), this._t("dict.content_a", { count: d.attributeCount })].join(" · "))}</td>
          <td><label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:normal;"><input type="checkbox" style="width:auto;" data-dict-active="${this._escapeHtml(d.id)}" ${d.active ? "checked" : ""} /> ${this._escapeHtml(this._t(d.active ? "dict.active" : "dict.inactive"))}</label></td>
          <td style="white-space:nowrap;text-align:right;">
            ${d.id === this._editingId ? "" : `<button class="btn btn-xs" data-dict-open="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.open"))}</button>`}
            <button class="btn btn-sec btn-xs" data-dict-dup="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.duplicate"))}</button>
            <button class="btn btn-sec btn-xs" data-dict-rename="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.rename"))}</button>
            <button class="btn btn-sec btn-xs" data-dict-export="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.export"))}</button>
            ${this._dicts.length > 1 ? `<button class="btn btn-sec btn-xs btn-danger" data-dict-delete="${this._escapeHtml(d.id)}">${this._escapeHtml(this._t("dict.delete"))}</button>` : ""}
          </td></tr>`).join("")}</tbody>
      </table></div>

      <div class="card" style="margin-top:14px;">
        <h3 style="margin:0 0 10px;font-size:14px;">${this._escapeHtml(this._t("dict.new_title"))}</h3>
        <div class="grid2">
          <div><label>${this._escapeHtml(this._t("dict.new_name"))}</label><input id="dictNewName" value="${this._escapeHtml(f.nameTouched ? f.name : this._suggestDictName())}" placeholder="${this._escapeHtml(this._t("dict.new_name_ph"))}" /></div>
          <div><label>${this._escapeHtml(this._t("dict.new_lang"))}</label>
            <select id="dictNewLang">
              ${langs.map((l) => `<option value="${l.code}" ${l.code === formLang ? "selected" : ""}>${this._escapeHtml(l.label)}</option>`).join("")}
              ${knownLang ? "" : `<option value="${this._escapeHtml(formLang)}" selected>${this._escapeHtml(formLang.toUpperCase())} (${this._escapeHtml(this._t("dict.lang_custom"))})</option>`}
            </select>
            <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t("dict.new_lang_hint", { lang: String(((this._detectedLanguage || {}).base_code) || "?").toUpperCase() }))}</div>
          </div>
        </div>
        <label style="margin-top:10px;">${this._escapeHtml(this._t("dict.new_start"))}</label>
        <div style="display:flex;flex-direction:column;gap:4px;margin-top:4px;">
          ${[["pack", "dict.start_pack"], ["empty", "dict.start_empty"], ["duplicate", "dict.start_copy"]].map(([m, k]) => `<label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:normal;"><input type="radio" name="dictMode" value="${m}" style="width:auto;" ${f.mode === m ? "checked" : ""} /> ${this._escapeHtml(this._t(k, { name: cur.name || "" }))}</label>`).join("")}
        </div>
        <div class="row" style="margin-top:12px;">
          <label class="btn btn-sec btn-sm" style="margin:0;cursor:pointer;">${this._escapeHtml(this._t("dict.import"))}<input type="file" id="dictImportFile" accept="application/json,.json" style="display:none;" /></label>
          <button class="btn" id="dictCreateBtn">${this._escapeHtml(this._t("dict.create"))}</button>
        </div>
      </div>
    </div></div>`;
  }

  _bindDictEvents($, $$) {
    const sel = $("dictSel");
    if (sel) sel.onchange = (e) => this._openDict(e.target.value);
    const act = $("dictActivateBtn");
    if (act) act.onclick = () => this._dictAction("activate", { dictionary_id: this._editingId });
    const mgr = $("dictMgrBtn");
    if (mgr) mgr.onclick = () => { this._modal = "dicts"; this._render(); };
    $$("[data-warn-activate]").forEach((b) => (b.onclick = () => this._dictAction("activate", { dictionary_id: b.getAttribute("data-warn-activate") })));
    const w = this._langWarning;
    const dup = $("warnDupBtn");
    if (dup && w) dup.onclick = () => this._createDict({ mode: "duplicate", source_id: this._editingId, language: w.language, name: ((this._dictInfo() || {}).name || "") + " (" + w.language.toUpperCase() + ")" });
    const nw = $("warnNewBtn");
    if (nw && w) nw.onclick = () => { this._dictForm = { name: "", language: w.language, mode: "pack" }; this._modal = "dicts"; this._render(); };
    const ign = $("warnIgnoreBtn");
    if (ign && w) ign.onclick = () => this._dictAction("ignore_language", { language: w.language });
    if (this._modal !== "dicts") return;
    const f = this._dictForm;
    const nm = $("dictNewName");
    if (nm) nm.oninput = (e) => { f.name = e.target.value; f.nameTouched = Boolean(f.name.trim()); };
    const refreshName = () => { if (nm && !f.nameTouched) nm.value = this._suggestDictName(); };
    const lg = $("dictNewLang");
    if (lg) lg.onchange = (e) => { f.language = e.target.value; refreshName(); };
    $$('input[name="dictMode"]').forEach((r) => (r.onchange = () => { f.mode = r.value; refreshName(); }));
    const create = $("dictCreateBtn");
    if (create) create.onclick = () => {
      const language = f.language || (lg && lg.value) || "";
      this._createDict({ mode: f.mode, language, name: (nm ? nm.value : f.name).trim() || this._suggestDictName(), source_id: f.mode === "duplicate" ? this._editingId : undefined });
    };
    const imp = $("dictImportFile");
    if (imp) imp.onchange = (e) => { const file = e.target.files && e.target.files[0]; if (file) this._importDict(file); };
    $$("[data-dict-active]").forEach((c) => (c.onchange = () => this._dictAction(c.checked ? "activate" : "deactivate", { dictionary_id: c.getAttribute("data-dict-active") })));
    $$("[data-dict-open]").forEach((b) => (b.onclick = async () => { await this._openDict(b.getAttribute("data-dict-open")); }));
    $$("[data-dict-dup]").forEach((b) => (b.onclick = () => {
      const d = this._dictInfo(b.getAttribute("data-dict-dup"));
      if (d) this._createDict({ mode: "duplicate", source_id: d.id, language: d.language, name: this._t("dict.copy_name", { name: d.name }) });
    }));
    $$("[data-dict-rename]").forEach((b) => (b.onclick = async () => {
      const d = this._dictInfo(b.getAttribute("data-dict-rename"));
      const name = d && (await this._ask({ title: this._t("dict.rename"), message: this._t("dict.rename_prompt"), input: d.name, ok: this._t("dict.rename") }));
      if (name && name.trim() && name.trim() !== d.name) this._dictAction("rename", { dictionary_id: d.id, name: name.trim() });
    }));
    $$("[data-dict-export]").forEach((b) => (b.onclick = () => this._exportDict(b.getAttribute("data-dict-export"))));
    $$("[data-dict-delete]").forEach((b) => (b.onclick = async () => {
      const d = this._dictInfo(b.getAttribute("data-dict-delete"));
      if (!d || !(await this._ask({ message: this._t("dict.delete_confirm", { name: d.name }), ok: this._t("dict.delete"), danger: true }))) return;
      if (d.id === this._editingId) this._savedSnapshot = this._snapshot();
      this._dictAction("delete", { dictionary_id: d.id });
    }));
  }

  async _runTest(executeReal) {
    if (!this._hass || !this._testText.trim()) return;
    try {
      this._testResult = await this._hass.callWS({
        type: "lexi_assist/test_phrase",
        text: this._testText.trim(),
        execute: Boolean(executeReal),
        dictionary_id: this._testDictId || this._editingId || undefined,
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

  // ---------- entity search & pickers ----------

  /** Spoken names and aliases the lexicon already has for an HA entity (for search). */
  _lexiconAliases() {
    const map = new Map();
    ((this._workspace && this._workspace.entities) || []).forEach((e) =>
      map.set(e.entityId, [e.spokenLabel, ...(e.standaloneForms || []), ...(e.forms || [])].join(" "))
    );
    return map;
  }

  /** Live HA entities ranked by the smart search (name > alias > area > entity_id). */
  _liveEntityMatches(query, { domains = null, limit = 12 } = {}) {
    const aliases = this._lexiconAliases();
    return this._getLiveEntities()
      .filter((e) => !domains || domains.includes(e.domain))
      .map((e) => ({
        e,
        score: smartScore(query, [
          [e.friendly_name, 3],
          [(e.aliases || []).join(" "), 2.5],
          [aliases.get(e.entity_id) || "", 2],
          [e.area, 1.5],
          [e.entity_id, 1],
        ]),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || String(a.e.friendly_name).localeCompare(String(b.e.friendly_name)))
      .slice(0, limit)
      .map((x) => x.e);
  }

  /** Text input with a smart-search dropdown of live HA entities; picking fires "change". */
  _renderEntityPicker(attrs, value, placeholder) {
    return `<div class="picker"><input class="mono" ${attrs} data-picker value="${this._escapeHtml(value || "")}" placeholder="${this._escapeHtml(placeholder || "")}" autocomplete="off" spellcheck="false" /><div class="sugg picker-box" hidden></div></div>`;
  }

  _bindPickers() {
    this.shadowRoot.querySelectorAll("input[data-picker]").forEach((input) => {
      const box = input.nextElementSibling;
      const ents = (this._workspace && this._workspace.entities) || [];
      const own = input.hasAttribute("data-ent-edit") ? ents[Number(input.getAttribute("data-ent-edit"))] : null;
      const added = input.hasAttribute("data-ent-edit")
        ? new Set(ents.filter((x) => x !== own).map((x) => String(x.entityId || "").toLowerCase()))
        : null;
      let hits = [];
      let cursor = 0;
      const paint = () => {
        box.innerHTML = hits.length
          ? hits
              .map(
                (m, i) =>
                  `<button type="button" class="sugg-item ${i === cursor ? "sugg-selected" : ""}" data-pick="${this._escapeHtml(m.entity_id)}"><div><strong>${this._escapeHtml(m.friendly_name)}</strong>${m.area ? ' <span class="muted">· ' + this._escapeHtml(m.area) + "</span>" : ""}<div class="mono muted">${this._escapeHtml(m.entity_id)}</div></div><span class="mono muted">${added && added.has(m.entity_id) ? '<span class="sugg-added">✓ ' + this._escapeHtml(this._t("ent.picker_added")) + "</span> " : ""}${this._escapeHtml(m.state)}${m.unit ? " " + this._escapeHtml(m.unit) : ""}</span></button>`
              )
              .join("")
          : `<div class="muted" style="padding:10px;">${this._escapeHtml(this._t("ent.no_match"))}</div>`;
        box.hidden = false;
      };
      const show = () => {
        hits = this._liveEntityMatches(input.value);
        cursor = 0;
        paint();
      };
      const pick = (eid) => {
        box.hidden = true;
        if (!eid) return;
        input.value = eid;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      input.addEventListener("focus", show);
      input.addEventListener("input", show);
      input.addEventListener("blur", () => setTimeout(() => (box.hidden = true), 150));
      input.addEventListener("keydown", (e) => {
        if (box.hidden) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          cursor = Math.max(0, Math.min(hits.length - 1, cursor + (e.key === "ArrowDown" ? 1 : -1)));
          paint();
        } else if (e.key === "Enter") {
          e.preventDefault();
          pick(hits[cursor] && hits[cursor].entity_id);
        } else if (e.key === "Escape") {
          box.hidden = true;
        }
      });
      box.addEventListener("mousedown", (e) => e.preventDefault());
      box.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-pick]");
        if (btn) pick(btn.getAttribute("data-pick"));
      });
    });
  }

  _updateGroupSelectedChipsDom(ws) {
    const chipsBox = this.shadowRoot.getElementById("grpSelectedChips");
    const countEl = this.shadowRoot.getElementById("grpSelectedCount");
    const listCountEl = this.shadowRoot.querySelector('[data-grp-count="' + this._selectedGrpIdx + '"]');
    const grp = (ws.groupCommands || [])[this._selectedGrpIdx];
    if (!grp) return;
    const selectedIds = grp.entityIds || [];
    const action = groupAction(grp);
    if (countEl) countEl.textContent = String(selectedIds.length);
    if (listCountEl) listCountEl.textContent = this._t("grp.entity_count", { count: selectedIds.length });
    const warnEl = this.shadowRoot.getElementById("grpWarn");
    if (warnEl) {
      const notes = [];
      const skipped = selectedIds.filter((id) => !(GROUP_DOMAINS[id.split(".")[0]] || []).includes(action));
      if (skipped.length) notes.push(this._t("grp.skipped", { list: skipped.join(", ") }));
      if (action !== "turn_on" && selectedIds.some((id) => id.startsWith("automation."))) notes.push(this._t("grp.automation_warn"));
      warnEl.innerHTML = notes.map((n) => "<div>⚠ " + this._escapeHtml(n) + "</div>").join("");
      warnEl.hidden = !notes.length;
    }
    if (!chipsBox) return;
    if (!selectedIds.length) {
      chipsBox.innerHTML = '<div class="muted" style="font-size:12px;">' + this._escapeHtml(this._t("grp.none_selected")) + "</div>";
      return;
    }
    const names = new Map(this._getLiveEntities().map((e) => [e.entity_id, e.friendly_name]));
    chipsBox.innerHTML = selectedIds
      .map(
        (eid) =>
          '<span class="chip" title="' + this._escapeHtml(eid) + '">' +
          this._escapeHtml(names.get(eid) || eid) +
          ' <span class="mono" style="opacity:.7;">' + this._escapeHtml(eid.split(".")[0]) + "</span>" +
          '<button type="button" class="chip-x" data-remove-grp-ent="' + this._escapeHtml(eid) + '" title="' +
          this._escapeHtml(this._t("common.remove")) + '">×</button></span>'
      )
      .join("");
    chipsBox.querySelectorAll("[data-remove-grp-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-remove-grp-ent");
        grp.entityIds = (grp.entityIds || []).filter((x) => x !== eid);
        this._markDirty("grp", grp);
        this._updateGroupSelectedChipsDom(ws);
        this._updateGroupEntityPickerDom(ws);
      };
    });
  }

  _updateGroupEntityPickerDom(ws) {
    const box = this.shadowRoot.getElementById("grpEntityPickerBox");
    const grp = (ws.groupCommands || [])[this._selectedGrpIdx];
    if (!box || !grp) return;
    const action = groupAction(grp);
    const domains = this._grpDomFilter === "all" ? Object.keys(GROUP_DOMAINS) : [this._grpDomFilter];
    const selectedSet = new Set(grp.entityIds || []);
    const matches = this._liveEntityMatches(this._grpEntitySearch, { domains, limit: 80 });
    if (!matches.length) {
      box.innerHTML = '<div style="padding:10px;" class="muted">' + this._escapeHtml(this._t("grp.no_entities_any")) + "</div>";
      return;
    }
    box.innerHTML = matches
      .map((m) => {
        const isSel = selectedSet.has(m.entity_id);
        const supported = (GROUP_DOMAINS[m.domain] || []).includes(action);
        return (
          '<button type="button" class="sugg-item ' + (isSel ? "sugg-selected" : "") + '" data-toggle-grp-ent="' + this._escapeHtml(m.entity_id) + '"' + (supported || isSel ? "" : " disabled") + ">" +
          "<div><strong>" + this._escapeHtml(m.friendly_name) + "</strong>" +
          (m.area ? ' <span class="muted">· ' + this._escapeHtml(m.area) + "</span>" : "") +
          '<span class="badge">' + this._escapeHtml(m.domain) + "</span>" +
          '<div class="mono muted">' + this._escapeHtml(m.entity_id) + "</div></div>" +
          '<span style="font-weight:600;font-size:12px;color:' + (isSel ? "var(--primary-color,#0369a1)" : "var(--secondary-text-color,#64748b)") + '">' +
          this._escapeHtml(isSel ? "✓ " + this._t("grp.selected") : supported ? "+ " + this._t("common.add") : this._t("grp.no_toggle")) +
          "</span></button>"
        );
      })
      .join("");
    box.querySelectorAll("[data-toggle-grp-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-toggle-grp-ent");
        grp.entityIds = grp.entityIds || [];
        this._markDirty("grp", grp);
        if (grp.entityIds.includes(eid)) grp.entityIds = grp.entityIds.filter((x) => x !== eid);
        else grp.entityIds.push(eid);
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
    // a redraw can blur an input and fire its change handler, which redraws again: run that one afterwards
    if (this._inRender) {
      this._renderAgain = true;
      return;
    }
    this._inRender = true;
    try {
      this._renderNow();
    } finally {
      this._inRender = false;
    }
    if (this._renderAgain) {
      this._renderAgain = false;
      this._render();
    }
  }

  _renderNow() {
    const ws = this._workspace;
    if (!ws) {
      this.shadowRoot.innerHTML =
        '<div style="padding:24px;font-family:var(--paper-font-body1_-_font-family,sans-serif)">' +
        this._escapeHtml(this._t("common.loading")) +
        "</div>";
      return;
    }

    this._captureScroll();
    const liveEntities = this._getLiveEntities();
    const activeCount = (ws.entities || []).filter((e) => e.mode !== "passive" && e.mode !== "direct").length;
    const directCount = (ws.entities || []).filter((e) => e.mode === "direct").length;
    const passiveCount = (ws.entities || []).filter((e) => e.mode === "passive").length;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: flex; flex-direction: column;
          height: 100vh; height: 100dvh; overflow: hidden;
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
        .title .ver { font-size: 11px; font-weight: 500; margin-left: 8px; color: var(--secondary-text-color, #64748b); vertical-align: middle; }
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
        .head { flex-shrink: 0; }
        /* Header, tabs and section toolbar stay put; only the list (and a long editor) scroll. */
        .content { flex: 1; min-height: 0; overflow: auto; width: 100%; max-width: 1200px; margin: 0 auto; padding: 16px 24px; }
        .content.fixed { display: flex; flex-direction: column; overflow: hidden; }
        .content.fixed > * { flex-shrink: 0; }
        .content.fixed > .split { flex: 1; min-height: 0; align-items: stretch; }
        .content.fixed .split > .card { overflow: auto; min-height: 0; margin-bottom: 0; }
        .content.fixed > .table-wrap { flex: 1; min-height: 0; overflow: auto; margin-bottom: 0; }
        .toolbar { margin-bottom: 14px; }
        .list-card { padding: 0 !important; }
        thead th { position: sticky; top: 0; z-index: 1; background: var(--card-background-color, #ffffff); }
        @media (max-width: 860px) {
          :host { height: auto; min-height: 100vh; overflow: visible; }
          .head { position: sticky; top: 0; z-index: 10; }
          .content, .content.fixed { display: block; overflow: visible; }
          .content.fixed .split > .card, .content.fixed > .table-wrap { overflow: visible; }
        }
        .stats {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 12px; padding-bottom: 12px; margin-bottom: 14px;
          border-bottom: 1px solid var(--divider-color, #e2e8f0);
        }
        .stat-label { font-size: 12px; color: var(--secondary-text-color, #64748b); }
        .stat-val { font-size: 18px; font-weight: 700; font-family: monospace; margin-top: 2px; }
        .btn-dirty { box-shadow: 0 0 0 2px #f59e0b; }
        .picker { position: relative; }
        .picker-box {
          position: absolute; left: 0; right: 0; z-index: 20; margin-top: 2px; max-height: 280px;
          background: var(--card-background-color, #ffffff); box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
        }
        .sugg-item[disabled] { opacity: 0.5; cursor: not-allowed; }
        [hidden] { display: none !important; }
        .warn-box { border: 1px solid rgba(217,119,6,0.5); background: rgba(217,119,6,0.08); color: #b45309; border-radius: 8px; padding: 8px 10px; font-size: 12px; margin-bottom: 10px; }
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
        .btn-xs { padding: 3px 8px; font-size: 11px; }
        .dict-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; font-size: 12px; }
        .badge.badge-on { background: #dcfce7; color: #166534; }
        .badge.badge-off { background: #fee2e2; color: #991b1b; }
        tr.dict-open td { background: rgba(3, 105, 161, 0.06); }
        .lang-warn {
          display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px;
          padding: 10px 24px; background: #fef3c7; color: #78350f; border-bottom: 1px solid #fcd34d;
        }
        .lang-warn .muted { color: #92400e; }
        .lang-warn.watch-ok { background: #dcfce7; color: #14532d; border-bottom-color: #86efac; }
        .lang-warn.watch-ok .muted { color: #166534; }
        .fix-row { margin-bottom: 10px; }
        .badge.badge-missing { background: rgba(217,119,6,0.16); color: #b45309; }
        tr.combo-off td { opacity: .55; }
        tr.combo-off td strong { text-decoration: line-through; }
        tr.combo-off td:last-child { opacity: 1; }
        .muted { font-size: 12px; color: var(--secondary-text-color, #64748b); }
        .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
        .seg { display: inline-flex; gap: 4px; padding: 4px; background: var(--primary-background-color, #f1f5f9); border-radius: 8px; }
        .seg button { border: none; background: transparent; padding: 6px 12px; font-size: 12px; font-weight: 500; border-radius: 6px; cursor: pointer; color: var(--secondary-text-color, #64748b); }
        .seg button.active { background: var(--card-background-color, #fff); color: var(--primary-text-color, #0f172a); font-weight: 600; }
        .backdrop {
          position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55);
          display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 99;
        }
        .dlg-backdrop { z-index: 120; }
        .tab-count { display: inline-block; min-width: 18px; padding: 0 5px; margin-left: 4px; border-radius: 9px; background: var(--primary-color, #0369a1); color: #fff; font-size: 11px; line-height: 18px; text-align: center; }
        .learn-mode { padding: 14px 16px !important; }
        .learn-mode.on { border-color: #16a34a !important; background: rgba(22,163,74,0.08); }
        .learn-cands { display: flex; flex-direction: column; gap: 6px; }
        .learn-cand { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 8px 10px; border: 1px solid var(--divider-color, #e2e8f0); border-radius: 8px; cursor: pointer; font-weight: normal; }
        .learn-cand.sel { border-color: var(--primary-color, #0369a1); background: rgba(3,105,161,0.08); }
        .ha-hits { border-top: 1px solid var(--divider-color, #e2e8f0); padding: 10px 12px; }
        .ha-hit { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; font-size: 12px; }
        .modal.dlg { max-width: 440px; }
        .dlg-msg { font-size: 14px; line-height: 1.45; white-space: pre-wrap; }
        .dlg-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
        .btn.btn-danger-solid { background: #dc2626; border-color: #dc2626; color: #fff; }
        .modal {
          width: 100%; max-width: 760px; max-height: 88vh; overflow: auto;
          background: var(--card-background-color, #ffffff);
          border: 1px solid var(--divider-color, #e2e8f0);
          border-radius: 12px; padding: 20px;
        }
        .badge.badge-dup { background: rgba(220,38,38,0.14); color: #dc2626; }
        .notice-warn { border-color: #dc2626 !important; }
        .notice-ok { border-color: #16a34a !important; }
        .sugg-added { font-size: 11px; color: #16a34a; white-space: nowrap; margin-left: 6px; }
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

      <div class="head">
      <div class="topbar">
        <div class="brand-row">
          ${this._narrow ? '<button class="menu-btn" id="haMenuBtn">☰</button>' : ""}
          <img src="/lexi_assist_static/icon.png" alt="LexiAssist" style="width:32px;height:32px;border-radius:8px;flex-shrink:0;" onerror="this.style.display='none'" />
          <div>
            <h1 class="title">LexiAssist Voice Lexicon${_ver ? '<span class="ver">v' + this._escapeHtml(_ver) + "</span>" : ""}</h1>
            <div class="meta">${this._escapeHtml(this._t("top.connected", { count: liveEntities.length }))}</div>
            ${this._renderDictBar()}
          </div>
        </div>
        <div class="actions">
          ${this._statusMsg ? '<span style="font-size:12px;color:var(--primary-color,#0369a1);">' + this._escapeHtml(this._statusMsg) + "</span>" : ""}
          <select id="uiLangSel" title="${this._escapeHtml(this._t("top.ui_language"))}" style="width:auto;padding:6px 8px;font-size:12px;">
            <option value="auto" ${this._uiLangPref === "auto" ? "selected" : ""}>🌐 ${this._escapeHtml(this._t("top.ui_auto"))}</option>
            ${UI_LANGUAGES.map((l) => '<option value="' + l.code + '"' + (this._uiLangPref === l.code ? " selected" : "") + ">" + this._escapeHtml(l.label) + "</option>").join("")}
          </select>
          <button class="btn ${!this._saving && this._hasUnsaved() ? "btn-dirty" : ""}" id="saveBtn">${this._escapeHtml(this._saving ? this._t("top.saving") : this._t("top.save") + (this._hasUnsaved() ? " •" : ""))}</button>
        </div>
      </div>

      ${this._renderLangWarning()}
      ${this._renderEntityIssues()}
      <div class="tabs">
        <button class="tab ${this._tab === "entities" ? "active" : ""}" data-tab="entities">${this._escapeHtml(this._t("tab.entities"))} (${(ws.entities || []).length})</button>
        <button class="tab ${this._tab === "groups" ? "active" : ""}" data-tab="groups">${this._escapeHtml(this._t("tab.groups"))} (${(ws.groupCommands || []).length})</button>
        <button class="tab ${this._tab === "attributes" ? "active" : ""}" data-tab="attributes">${this._escapeHtml(this._t("tab.attributes"))} (${(ws.attributeCommands || []).length})</button>
        <button class="tab ${this._tab === "commands" ? "active" : ""}" data-tab="commands">${this._escapeHtml(this._t("tab.commands"))} (${(ws.actions || []).length})</button>
        <button class="tab ${this._tab === "combinations" ? "active" : ""}" data-tab="combinations">${this._escapeHtml(this._t("tab.combinations"))} (${this._stats.phrase_count})</button>
        <button class="tab ${this._tab === "tester" ? "active" : ""}" data-tab="tester">${this._escapeHtml(this._t("tab.tester"))}</button>
        <button class="tab ${this._tab === "learn" ? "active" : ""}" data-tab="learn">${this._escapeHtml(this._t("tab.learn"))}${this._learnOpenCount && this._learnOpenCount() ? ' <span class="tab-count">' + this._learnOpenCount() + "</span>" : ""}</button>
      </div>
      </div>

      <div class="content ${["entities", "groups", "attributes", "commands", "learn"].includes(this._tab) || (this._tab === "combinations" && this._comboSubtab === "phrases") ? "fixed" : ""}">
        <div class="stats" ${this._tab === "learn" ? 'style="display:none"' : ""}>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.combinations"))}</div><div class="stat-val">${this._stats.phrase_count}</div><div class="muted">${this._escapeHtml(this._t("stat.compiled", { ms: this._stats.build_time_ms }))}</div></div>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.entities"))}</div><div class="stat-val">${(ws.entities || []).length}</div><div class="muted">${this._escapeHtml(this._t("stat.entity_split", { active: activeCount, direct: directCount, passive: passiveCount }))}</div></div>
          <div><div class="stat-label">${this._escapeHtml(this._t("stat.groups"))}</div><div class="stat-val">${(ws.groupCommands || []).length}</div><div class="muted">${this._escapeHtml(this._t("stat.groups_hint"))}</div></div>
          <div ${this._stats.collision_count ? 'id="statCollisions" style="cursor:pointer;" title="' + this._escapeHtml(this._t("combo.only_collisions")) + '"' : ""}><div class="stat-label">${this._escapeHtml(this._t("stat.collisions"))}</div><div class="stat-val">${this._stats.collision_count}</div><div class="muted">${this._escapeHtml(this._stats.collision_count === 0 ? this._t("stat.clean") : this._t("stat.review"))}</div></div>
        </div>

        ${this._tab === "entities" ? this._renderEntitiesTab(ws) : ""}
        ${this._tab === "groups" ? this._renderGroupsTab(ws) : ""}
        ${this._tab === "attributes" ? this._renderAttributesTab(ws) : ""}
        ${this._tab === "commands" ? this._renderCommandsTab(ws) : ""}
        ${this._tab === "combinations" ? this._renderCombinationsTab() : ""}
        ${this._tab === "tester" ? this._renderTesterTab() : ""}
        ${this._tab === "learn" && this._renderLearnTab ? this._renderLearnTab() : ""}
      </div>

      ${this._modal === "savecheck" ? this._renderSaveCheckModal() : ""}
      ${this._modal === "dicts" ? this._renderDictsModal() : ""}
      ${this._modal === "entityfix" ? this._renderEntityFixModal() : ""}
      ${this._renderDialog()}
    `;

    this._bindEvents(ws);
    this._bindPickers();
    this._bindDialog();
    if (this._tab === "groups" && this.shadowRoot.getElementById("grpSelectedChips")) {
      this._updateGroupSelectedChipsDom(ws);
      this._updateGroupEntityPickerDom(ws);
    }
    this._restoreScroll();
  }

  /** Key of the record open in the editor, so the editor keeps its scroll only while the same record stays open. */
  _selectionKey() {
    if (this._tab === "entities") return "e" + this._selectedEntIdx;
    if (this._tab === "groups") return "g" + this._selectedGrpIdx;
    if (this._tab === "attributes") return "a" + this._selectedAttrIdx;
    if (this._tab === "commands") return "c" + this._cmdDomain;
    return "";
  }

  /** Remember where the lists were scrolled before the panel is redrawn. */
  _captureScroll() {
    const root = this.shadowRoot;
    if (!root || !this._renderedTab) return;
    const mem = (this._scrollMem[this._renderedTab] = this._scrollMem[this._renderedTab] || {});
    for (const sel of SCROLL_KEEP) {
      const el = root.querySelector(sel);
      if (el) mem[sel] = el.scrollTop;
    }
    const ed = root.querySelector(".editor-card");
    if (ed) mem.editor = { key: this._renderedSel, top: ed.scrollTop };
  }

  _restoreScroll() {
    const root = this.shadowRoot;
    const mem = this._scrollMem[this._tab] || {};
    for (const sel of SCROLL_KEEP) {
      const el = root.querySelector(sel);
      if (el && mem[sel]) el.scrollTop = mem[sel];
    }
    const key = this._selectionKey();
    const ed = root.querySelector(".editor-card");
    if (ed && mem.editor && mem.editor.key === key) ed.scrollTop = mem.editor.top;
    if (this._scrollToActive) {
      this._scrollToActive = false;
      const list = root.querySelector(".list-card");
      const btn = list && list.querySelector(".list-btn.active");
      if (btn) {
        const a = btn.getBoundingClientRect();
        const c = list.getBoundingClientRect();
        if (list.scrollHeight > list.clientHeight) list.scrollTop += a.top - c.top - (c.height - a.height) / 2;
        else if (btn.scrollIntoView) btn.scrollIntoView({ block: "center" });
      }
    }
    this._renderedTab = this._tab;
    this._renderedSel = key;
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
    $$("[data-ha-add]").forEach((b) => (b.onclick = () => {
      // Search hit from Home Assistant: a new item for it, ready for the spoken name.
      const eid = b.getAttribute("data-ha-add");
      const dom = eid.split(".")[0];
      const meta = this._getLiveEntities().find((x) => x.entity_id === eid);
      const mode = dom === "sensor" || dom === "binary_sensor" ? "passive" : this._isDirectDefaultDomain(dom) ? "direct" : "active";
      const rec = {
        id: "ent-" + Date.now(), entityId: eid, domain: dom, mode, friendlyName: meta ? meta.friendly_name : eid,
        spokenLabel: "", areaId: null, forms: [], standaloneForms: [], customResponse: "", createdAt: Date.now(), enabled: true, _isNew: true,
      };
      if (mode === "direct") rec.directService = this._defaultDirectService(dom);
      ws.entities.unshift(rec);
      this._markDirty("ent", rec);
      this._entNotice = null;
      this._selectedEntIdx = 0;
      this._entQuery = "";
      this._entFilter = "all";
      this._scrollToActive = true;
      this._render();
      const inp = this.shadowRoot.querySelector('input[data-ent-edit="0"][data-field="spokenLabel"]');
      if (inp) inp.focus();
    }));
    const newEntBtn = $("newEntBtn");
    if (newEntBtn) {
      newEntBtn.onclick = () => {
        const rec = {
          id: "ent-" + Date.now(),
          entityId: "",
          domain: "",
          mode: "active",
          friendlyName: "",
          spokenLabel: "",
          areaId: null,
          forms: [],
          standaloneForms: [],
          customResponse: "",
          createdAt: Date.now(),
          enabled: true,
          _isNew: true,
        };
        ws.entities.unshift(rec);
        this._markDirty("ent", rec);
        this._entNotice = null;
        this._selectedEntIdx = 0;
        this._entQuery = "";
        this._entFilter = "all";
        this._render();
        const inp = this.shadowRoot.querySelector('input[data-ent-edit="0"][data-field="entityId"]');
        if (inp) inp.focus();
      };
    }

    const statColl = $("#statCollisions");
    if (statColl) {
      statColl.onclick = () => {
        this._tab = "combinations";
        this._comboSubtab = "phrases";
        this._combo.collisions = true;
        this._combo.source = "all";
        this._combo.query = "";
        this._render();
        this._loadCombinations();
      };
    }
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
      b.onclick = () => {
        this._selectedEntIdx = Number(b.getAttribute("data-select-ent"));
        this._entNotice = null;
        this._render();
      };
    });
    $$("[data-goto-ent]").forEach((b) => {
      b.onclick = () => {
        const target = ws.entities.find((x) => x.id === b.getAttribute("data-goto-ent"));
        if (!target) return;
        this._selectedEntIdx = ws.entities.indexOf(target);
        this._entNotice = null;
        this._entQuery = "";
        this._entFilter = "all";
        this._scrollToActive = true;
        this._render();
      };
    });
    $$('[data-ent-edit][data-field="spokenLabel"]').forEach((el) => {
      const boundRec = ws.entities[Number(el.getAttribute("data-ent-edit"))];
      el.oninput = () => {
        // While the aliases are empty or just repeat the spoken name, keep them in step with it.
        const rec = boundRec;
        if (!rec || !ws.entities.includes(rec)) return;
        const prev = String(rec.spokenLabel || "").trim().toLowerCase();
        const value = el.value.trim();
        const forms = rec.standaloneForms || [];
        rec.spokenLabel = el.value;
        this._markDirty("ent", rec);
        if (!forms.length || (forms.length === 1 && String(forms[0]).trim().toLowerCase() === prev)) {
          rec.standaloneForms = value ? [value] : [];
          const aliasEl = this.shadowRoot.querySelector(`[data-ent-edit="${el.getAttribute("data-ent-edit")}"][data-field="standaloneForms"]`);
          if (aliasEl) aliasEl.value = rec.standaloneForms.join(", ");
        }
      };
    });
    $$("[data-ent-edit]").forEach((el) => {
      const boundRec = ws.entities[Number(el.getAttribute("data-ent-edit"))];
      el.onchange = (e) => {
        const idx = Number(el.getAttribute("data-ent-edit"));
        const field = el.getAttribute("data-field");
        const rec = ws.entities[idx];
        if (!rec || rec !== boundRec) return; // stale field of a record that moved or was removed
        this._markDirty("ent", rec);
        if (field === "entityId") {
          const eid = e.target.value.trim().toLowerCase();
          if (!eid.includes(".")) {
            e.target.value = rec.entityId || "";
            return;
          }
          const other = ws.entities.find((o) => o !== rec && String(o.entityId || "").trim().toLowerCase() === eid);
          if (other && eid !== String(rec.entityId || "").trim().toLowerCase()) {
            const blank = !String(rec.spokenLabel || "").trim() && !(rec.standaloneForms || []).length && !(rec.forms || []).length;
            if (rec._isNew && blank) {
              // picked an entity that is already in the lexicon: open the saved one instead of a second copy
              ws.entities.splice(idx, 1);
              this._dirty.delete("ent:" + rec.id);
              this._selectedEntIdx = ws.entities.indexOf(other);
              this._entNotice = { id: other.id, kind: "open", eid };
              this._entQuery = "";
              this._entFilter = "all";
              this._scrollToActive = true;
            } else {
              e.target.value = rec.entityId || "";
              this._entNotice = { id: rec.id, kind: "taken", eid, otherId: other.id };
            }
            this._render();
            return;
          }
          if (this._entNotice && this._entNotice.id === rec.id) this._entNotice = null;
          rec.entityId = eid;
          const dom = eid.split(".")[0];
          rec.domain = dom || rec.domain || "custom";
          const meta = this._getLiveEntities().find((x) => x.entity_id === eid);
          if (meta) rec.friendlyName = meta.friendly_name;
          if (rec._isNew) {
            // a new entity gets the usual mode for its domain (sensors read, scripts run as a whole phrase)
            rec.mode = dom === "sensor" || dom === "binary_sensor" ? "passive" : this._isDirectDefaultDomain(dom) ? "direct" : "active";
            if (rec.mode === "direct") rec.directService = this._defaultDirectService(dom);
          }
          this._render();
          return;
        }
        if (field === "queryPrefixes") {
          if (e.target.checked) delete ws.entities[idx].queryPrefixes;
          else ws.entities[idx].queryPrefixes = false;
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

    // search + sort in Groups, Attributes, Commands
    $$("[data-list-q]").forEach((inp) => {
      inp.oninput = (e) => {
        const kind = inp.getAttribute("data-list-q");
        this._listQ[kind] = e.target.value;
        const pos = e.target.selectionStart;
        this._render();
        const again = this.shadowRoot.querySelector('[data-list-q="' + kind + '"]');
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch {}
        }
      };
    });
    $$("[data-list-clear]").forEach((b) => {
      b.onclick = () => { this._listQ[b.getAttribute("data-list-clear")] = ""; this._render(); };
    });
    $$("[data-list-sort]").forEach((sel) => {
      sel.onchange = (e) => {
        this._listSort[sel.getAttribute("data-list-sort")] = e.target.value;
        try {
          window.localStorage.setItem("lexi_assist_list_sort", JSON.stringify(this._listSort));
        } catch {}
        this._render();
      };
    });

    // Group Commands tab
    const newGrpBtn = $("newGrpBtn");
    if (newGrpBtn) {
      newGrpBtn.onclick = () => {
        ws.groupCommands = ws.groupCommands || [];
        ws.groupCommands.unshift({
          id: "grp-" + Date.now(),
          name: "",
          phrases: [],
          action: "turn_off",
          entityIds: [],
          responseTemplate: "",
          enabled: true,
          createdAt: Date.now(),
        });
        this._markDirty("grp", ws.groupCommands[0]);
        this._listQ.grp = "";
        this._scrollToActive = true;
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
        } else if (field === "action") {
          grp.action = e.target.value;
          delete grp.service;
          this._render();
        } else {
          grp[field] = e.target.value;
        }
      };
      if (field === "action") {
        el.onchange = handleUpdate;
      } else {
        el.oninput = handleUpdate;
        el.onchange = handleUpdate;
      }
    });
    $$("[data-grp-dom]").forEach((b) => {
      b.onclick = () => {
        this._grpDomFilter = b.getAttribute("data-grp-dom");
        this._render();
      };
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
    const openDomain = (dom) => {
      this._cmdDomain = dom;
      this._cmdErrors = [];
      if (dom !== "@settings") this._initCmdDraft(ws);
      this._render();
    };
    $$("[data-cmd-dom]").forEach((b) => (b.onclick = () => openDomain(b.getAttribute("data-cmd-dom"))));
    const addDomSel = $("cmdAddDomain");
    if (addDomSel) addDomSel.onchange = (e) => e.target.value && openDomain(e.target.value);
    const addCustom = () => {
      if (this._cmdDomain === "@settings") {
        this._cmdDomain = this._commandListDomains(ws)[0] || "light";
        this._initCmdDraft(ws);
      }
      this._addCustomDraftItem();
      this._render();
      const names = this.shadowRoot.querySelectorAll('[data-cmd-field$=\',"name"]\']');
      const last = names[names.length - 1];
      if (last) {
        last.scrollIntoView({ block: "center" });
        last.focus();
      }
    };
    const newCmdBtn = $("newCmdBtn");
    if (newCmdBtn) newCmdBtn.onclick = addCustom;
    const addCustomBtn = $("addCustomCmdBtn");
    if (addCustomBtn) addCustomBtn.onclick = addCustom;
    if (this._tab === "commands" && this._cmdDraft && this._cmdDomain !== "@settings") {
      const draft = this._cmdDraft;
      const commit = () => {
        this._cmdErrors = this._commitCmdDraft(ws);
        const errBox = $("cmdErrors");
        if (errBox) {
          errBox.hidden = !this._cmdErrors.length;
          errBox.textContent = this._t("cmd.invalid", { list: this._cmdErrors.join(", ") });
        }
        const prev = this.shadowRoot.getElementById("cmd-prev-" + draft.domain);
        if (prev) prev.textContent = this._commandPreview(ws, draft.domain) || this._t("cmd.click_assign");
      };
      $$("[data-cmd-field]").forEach((el) => {
        const [itemIdx, field] = JSON.parse(el.getAttribute("data-cmd-field"));
        el.oninput = (e) => {
          const item = draft.items[itemIdx];
          if (!item) return;
          item[field] = e.target.value;
          commit();
        };
      });
      $$("[data-cmd-del]").forEach((b) => {
        b.onclick = () => {
          const item = draft.items[Number(b.getAttribute("data-cmd-del"))];
          if (!item || item.builtIn) return;
          if (item.service) {
            ws.actions = (ws.actions || []).filter(
              (a) => !(a.service === item.service && (a.domains || []).includes(draft.domain))
            );
          }
          draft.items.splice(draft.items.indexOf(item), 1);
          this._cmdErrors = this._commitCmdDraft(ws);
          this._render();
        };
      });
    }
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
    const comboSearch = $("comboSearch");
    if (comboSearch) {
      comboSearch.oninput = (e) => {
        this._combo.query = e.target.value;
        clearTimeout(this._comboTimer);
        this._comboTimer = setTimeout(() => {
          this._combo.refocus = (this.shadowRoot.getElementById("comboSearch") || {}).selectionStart || this._combo.query.length || 0;
          this._loadCombinations();
        }, 250);
      };
    }
    [["comboSort", "sort"], ["comboSource", "source"]].forEach(([id, key]) => {
      const el = $(id);
      if (el) el.onchange = (e) => { this._combo[key] = e.target.value; this._loadCombinations(); };
    });
    const comboColl = $("comboCollisions");
    if (comboColl) comboColl.onchange = (e) => { this._combo.collisions = e.target.checked; this._loadCombinations(); };
    const comboBlocked = $("comboBlocked");
    if (comboBlocked) comboBlocked.onchange = (e) => { this._combo.blocked = e.target.checked; this._loadCombinations(); };
    $$("[data-combo-block]").forEach((b) => {
      b.onclick = () => {
        const p = ((this._combinations || {}).phrases || [])[Number(b.getAttribute("data-combo-block"))];
        if (p) this._toggleBlocked(p);
      };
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
    const testDict = $("testDictSel");
    if (testDict) testDict.onchange = (e) => { this._testDictId = e.target.value === this._editingId ? "" : e.target.value; this._testResult = null; this._render(); };
    const dryRunBtn = $("runDryTestBtn");
    if (dryRunBtn) dryRunBtn.onclick = () => this._runTest(false);
    const realRunBtn = $("runRealTestBtn");
    if (realRunBtn) realRunBtn.onclick = () => this._runTest(true);

    this._bindDictEvents($, $$);
    if (this._tab === "learn" && this._bindLearnEvents) this._bindLearnEvents();
    this._bindEntityFixEvents($, $$);

    // Modals
    const closeBtn = $("closeModalBtn");
    if (closeBtn) closeBtn.onclick = () => { this._modal = null; this._render(); };

    if (this._modal === "savecheck") {
      const anyway = $("saveAnywayBtn");
      if (anyway) anyway.onclick = () => { this._modal = null; this._saveCheck = null; this._saveWorkspace(true); };
      const fix = $("saveCheckFixBtn");
      if (fix) fix.onclick = () => { this._modal = null; this._saveCheck = null; this._render(); };
    }
  }

  // ---------- copies, dirty tracking, duplicate checks ----------

  /** Query verbs of the Commands section for a domain ("aká je, koľko je"). */
  _queryVerbsFor(domain) {
    const verbs = [];
    ((this._workspace && this._workspace.actions) || []).forEach((a) => {
      if (a.enabled !== false && a.intentType === "query" && (a.domains || []).includes(domain)) verbs.push(...(a.phrases || []));
    });
    return [...new Set(verbs)].slice(0, 4).join(", ") || "—";
  }

  /** Phrases switched off in Combinations, as stored in the workspace. */
  _blockedList() {
    const ws = this._workspace;
    if (!ws) return [];
    if (!Array.isArray(ws.blockedPhrases)) ws.blockedPhrases = [];
    return ws.blockedPhrases;
  }

  _isBlocked(p) {
    return this._blockedList().some((b) => b.key === p.key && b.entityId === p.entity_id);
  }

  _toggleBlocked(p) {
    const list = this._blockedList();
    const i = list.findIndex((b) => b.key === p.key && b.entityId === p.entity_id);
    if (i >= 0) list.splice(i, 1);
    else list.push({ key: p.key, entityId: p.entity_id, phrase: p.phrase });
    this._render();
  }

  /** True when a row shown in Combinations differs from what the engine compiled (switched off or back on, not saved yet). */
  _blockPending(data) {
    return ((data && data.phrases) || []).some((p) => this._isBlocked(p) !== Boolean(p.blocked));
  }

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
    if (ent._isNew) return true;
    const live = this._getLiveEntities().find((x) => x.entity_id === ent.entityId);
    return (
      smartScore(this._entQuery, [
        [ent.friendlyName, 3],
        [[ent.spokenLabel, ...(ent.standaloneForms || []), ...(ent.forms || [])].join(" "), 2],
        [live ? live.area : "", 1.5],
        [ent.entityId, 1],
      ]) > 0
    );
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
    (ws.entities || []).forEach((e) => {
      if (!String(e.entityId || "").includes(".") || ![...(e.standaloneForms || []), ...(e.forms || [])].length) {
        errors.push(this._t("check.incomplete_entity", { name: e.friendlyName || e.entityId || this._t("ent.new") }));
      }
    });
    if (this._cmdErrors.length) errors.push(this._t("cmd.invalid", { list: this._cmdErrors.join(", ") }));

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

  /** Search box and sort select for the Groups, Attributes and Commands lists. */
  _renderListTools(kind, sorts) {
    const q = this._listQ[kind] || "";
    return `<input type="search" data-list-q="${kind}" value="${this._escapeHtml(q)}" placeholder="🔍 ${this._escapeHtml(this._t("list.search_ph"))}" aria-label="${this._escapeHtml(this._t("list.search_ph"))}" style="width:200px;padding:6px 10px;font-size:12px;" />
      <label style="margin:0;white-space:nowrap;">${this._escapeHtml(this._t("sort.label"))}</label>
      <select data-list-sort="${kind}" style="width:auto;min-width:150px;padding:6px 10px;font-size:12px;">
        ${sorts.map((v) => `<option value="${v}" ${this._listSort[kind] === v ? "selected" : ""}>${this._escapeHtml(this._t("sort." + v))}</option>`).join("")}
      </select>`;
  }

  _renderListNone(kind) {
    return `<div style="padding:24px;text-align:center;" class="muted">${this._escapeHtml(this._t("ent.search_none", { q: (this._listQ[kind] || "").trim() }))}<div style="margin-top:10px;"><button class="btn btn-sec btn-sm" data-list-clear="${kind}">${this._escapeHtml(this._t("ent.search_clear"))}</button></div></div>`;
  }

  /** Filter and sort records of one list; returns [{rec, idx}]. */
  _filterSortList(kind, records, fields, name) {
    const q = (this._listQ[kind] || "").trim();
    const total = records.length;
    const out = records
      .map((rec, idx) => ({ rec, idx }))
      .filter(({ rec }) => !q || rec._isNew || smartScore(q, fields(rec)) > 0);
    const byName = (a, b) => name(a.rec).localeCompare(name(b.rec), undefined, { sensitivity: "base" });
    const ts = (x) => this._getEntityTimestamp(x.rec, x.idx, total);
    const mode = this._listSort[kind];
    if (mode === "newest") out.sort((a, b) => ts(b) - ts(a));
    else if (mode === "oldest") out.sort((a, b) => ts(a) - ts(b));
    else if (mode === "name_asc") out.sort(byName);
    else if (mode === "name_desc") out.sort((a, b) => byName(b, a));
    else if (mode === "entity_asc") out.sort((a, b) => String(a.rec.entityId || "").localeCompare(String(b.rec.entityId || "")) || byName(a, b));
    else if (mode === "size_desc") out.sort((a, b) => (b.rec.entityIds || []).length - (a.rec.entityIds || []).length || byName(a, b));
    return out;
  }

  _liveName(entityId) {
    const live = this._getLiveEntities().find((x) => x.entity_id === entityId);
    return live ? live.friendly_name + " " + (live.area || "") : "";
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
    return what + " · " + ((meta && meta.friendly_name) || cmd.entityId || "?");
  }

  _applyAttrDef(cmd, def) {
    // A reply still equal to a built-in default follows the new attribute ({number} vs {option}).
    const reply = String(cmd.responseTemplate || "").trim();
    const defaults = ["reply.set_number", "reply.set_option", "reply.attr_number", "reply.attr_option"].map((k) => this._ex(k));
    if (reply && defaults.includes(reply)) {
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
    if (!String(cmd.responseTemplate || "").trim()) {
      // remote keys are pressed silently; other attributes get a short default reply
      cmd.responseTemplate = def.silent ? "" : this._ex(def.slot === "number" ? "reply.attr_number" : "reply.attr_option");
    }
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
    const shown = this._filterSortList(
      "attr",
      cmds,
      (c) => [
        [this._attrName(c), 3],
        [(c.phrases || []).join(" "), 2],
        [this._liveName(c.entityId), 1.5],
        [[c.entityId || "", c.callService || ""].join(" "), 1],
      ],
      (c) => this._attrName(c)
    );
    const selVisible = shown.some(({ idx }) => idx === this._selectedAttrIdx);
    const active = (selVisible ? cmds[this._selectedAttrIdx] : shown[0] && shown[0].rec) || null;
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
          <div><label>${this._escapeHtml(this._t("attr.entity"))}</label>${this._renderEntityPicker(`data-attr-edit="${activeIdx}" data-field="entityId"`, active.entityId, this._t("ent.picker_ph"))}</div>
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
      <div class="row toolbar">
        <div class="muted" style="flex:1;min-width:240px;">${this._escapeHtml(this._t("attr.intro"))}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${this._renderListTools("attr", ["newest", "oldest", "name_asc", "name_desc", "entity_asc"])}
          <button class="btn" id="newAttrBtn">+ ${this._escapeHtml(this._t("attr.new"))}</button>
        </div>
      </div>
      <div class="split">
        <div class="card list-card">
          ${cmds.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("attr.empty_list")) + "</div>" : !shown.length ? this._renderListNone("attr") : shown.map(({ rec: c, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-attr="${idx}">
              <div style="font-weight:600;font-size:13px;">${this._escapeHtml(this._attrName(c))}${c._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}${this._attrIncomplete(c) ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("attr.incomplete")) + "</span>" : ""}${c.enabled === false ? '<span class="badge">' + this._escapeHtml(this._t("attr.disabled")) + "</span>" : ""}</div>
              <div class="mono muted">${this._escapeHtml(c.entityId || "—")}</div>
              <div class="muted" style="margin-top:3px;">${this._escapeHtml((c.phrases || []).slice(0, 3).join(", "))}</div>
            </button>`).join("")}
        </div>
        <div class="card editor-card">${editor}</div>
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
          if (!eid.includes(".")) {
            e.target.value = cmd.entityId || "";
            return;
          }
          cmd.entityId = eid;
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

  /** Entities of Home Assistant that match the search but are not in this dictionary yet (1.4.0b5). */
  _renderHaHits(query, allEntities) {
    if (!query) return "";
    const have = new Set((allEntities || []).map((e) => String(e.entityId || "").toLowerCase()));
    const hits = this._liveEntityMatches(query, { limit: 30 }).filter((e) => !have.has(e.entity_id)).slice(0, 6);
    if (!hits.length) return "";
    return `<div class="ha-hits"><div class="muted" style="font-weight:600;">${this._escapeHtml(this._t("ent.ha_hits"))}</div>
      ${hits.map((e) => `<div class="ha-hit"><span><b>${this._escapeHtml(e.friendly_name || e.entity_id)}</b>${e.area ? ' <span class="muted">· ' + this._escapeHtml(e.area) + "</span>" : ""}<div class="mono muted">${this._escapeHtml(e.entity_id)}</div></span><button class="btn btn-sec btn-xs" data-ha-add="${this._escapeHtml(e.entity_id)}">+ ${this._escapeHtml(this._t("common.add"))}</button></div>`).join("")}
    </div>`;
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
    const idCount = new Map();
    allEntities.forEach((e) => {
      const id = String(e.entityId || "").trim().toLowerCase();
      if (id) idCount.set(id, (idCount.get(id) || 0) + 1);
    });
    const missing = this._missingSet();
    const isDup = (e) => (idCount.get(String(e.entityId || "").trim().toLowerCase()) || 0) > 1;
    const entLabel = (e) => (e.friendlyName || e.entityId) + ((e.standaloneForms || []).length ? " – " + e.standaloneForms.slice(0, 2).join(", ") : "");
    let notice = "";
    if (active) {
      const n = this._entNotice && this._entNotice.id === active.id ? this._entNotice : null;
      const others = isDup(active)
        ? allEntities.filter((o) => o !== active && String(o.entityId || "").trim().toLowerCase() === String(active.entityId || "").trim().toLowerCase())
        : [];
      const gotoBtn = (o) => `<button class="btn btn-sec btn-sm" data-goto-ent="${this._escapeHtml(o.id)}" style="margin:6px 6px 0 0;">${this._escapeHtml(this._t("ent.open_other", { name: entLabel(o) }))}</button>`;
      if (n && n.kind === "open") {
        notice = `<div class="slot-box notice-ok" style="margin:0 0 14px;">${this._escapeHtml(this._t("ent.already_open", { id: n.eid }))}</div>`;
      } else if (n && n.kind === "taken") {
        const o = allEntities.find((x) => x.id === n.otherId);
        notice = `<div class="slot-box notice-warn" style="margin:0 0 14px;">${this._escapeHtml(this._t("ent.already_taken", { id: n.eid, name: o ? entLabel(o) : n.eid }))}${o ? "<div>" + gotoBtn(o) + "</div>" : ""}</div>`;
      }
      if (others.length && !active._copyOf) {
        notice += `<div class="slot-box notice-warn" style="margin:0 0 14px;">${this._escapeHtml(this._t("ent.dup_here"))}<div>${others.map(gotoBtn).join("")}</div></div>`;
      }
    }
    const modeName = (m) =>
      m === "passive" ? this._t("mode.passive_short") : m === "direct" ? this._t("mode.direct_short") : this._t("mode.active_short");

    return `
      <div class="row toolbar">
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
          <button class="btn" id="newEntBtn">+ ${this._escapeHtml(this._t("ent.new"))}</button>
        </div>
      </div>

      <div class="split">
        <div class="card list-card">
          ${list.length === 0 ? (query && allEntities.length
            ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("ent.search_none", { q: query })) + '<div style="margin-top:10px;"><button class="btn btn-sec btn-sm" id="entSearchClear">' + this._escapeHtml(this._t("ent.search_clear")) + "</button></div></div>"
            : '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("ent.empty_list")) + "</div>") : list.map(({ ent, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-ent="${idx}">
              <div style="font-weight:600;font-size:13px;">${this._escapeHtml(ent.friendlyName || ent.entityId || this._t("ent.new"))}${ent._isNew ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.new_badge")) + "</span>" : ""}${ent._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}${missing.has(String(ent.entityId || "").toLowerCase()) ? '<span class="badge badge-missing" title="' + this._escapeHtml(this._t("watch.badge_hint")) + '">' + this._escapeHtml(this._t("watch.badge")) + "</span>" : ""}${isDup(ent) ? '<span class="badge badge-dup" title="' + this._escapeHtml(this._t("ent.dup_here")) + '">' + this._escapeHtml(this._t("ent.dup_badge")) + "</span>" : ""}</div>
              <div class="mono muted">${this._escapeHtml(ent.entityId)}</div>
              <div class="muted" style="margin-top:3px;">${this._escapeHtml(modeName(ent.mode))} · ${this._escapeHtml((ent.standaloneForms || []).join(", "))}</div>
            </button>`).join("")}
          ${this._renderHaHits(query, allEntities)}
        </div>

        <div class="card editor-card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">${this._escapeHtml(active.friendlyName || active.entityId || this._t("ent.new"))}</div>
                <div class="mono muted">${this._escapeHtml(active.entityId)}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sec" id="dupSelectedEntBtn">${this._escapeHtml(this._t("common.duplicate"))}</button>
                <button class="btn btn-danger" id="delSelectedEntBtn">${this._escapeHtml(this._t("common.remove"))}</button>
              </div>
            </div>
            ${active._copyOf ? '<div class="slot-box" style="margin:0 0 14px;border-color:#d97706;">' + this._escapeHtml(this._t("ent.copy_hint")) + "</div>" : ""}
            ${notice}
            ${active._isNew ? '<div class="slot-box" style="margin:0 0 14px;">' + this._escapeHtml(this._t("ent.new_hint")) + "</div>" : ""}
            <div class="grid2" style="margin-bottom:14px;">
              <div><label>Entity ID</label>${this._renderEntityPicker(`data-ent-edit="${activeIdx}" data-field="entityId"`, active.entityId, this._t("ent.picker_ph"))}</div>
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
                <label style="display:flex;align-items:center;gap:6px;margin:10px 0 0;font-weight:normal;"><input type="checkbox" style="width:auto;" ${active.queryPrefixes !== false ? "checked" : ""} data-ent-edit="${activeIdx}" data-field="queryPrefixes" /> ${this._escapeHtml(this._t("ent.query_prefixes", { verbs: this._queryVerbsFor(active.domain) }))}</label>
                <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t("ent.query_prefixes_hint"))}</div>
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
    const actionLabel = (act) => this._t("grp.act_" + act);
    const shown = this._filterSortList(
      "grp",
      groups,
      (g) => [
        [[...(g.phrases || []), g.name || ""].join(" "), 3],
        [actionLabel(groupAction(g)), 1.5],
        [(g.entityIds || []).map((id) => this._liveName(id)).join(" "), 1.5],
        [(g.entityIds || []).join(" "), 1],
      ],
      (g) => this._groupName(g)
    );
    const selVisible = shown.some(({ idx }) => idx === this._selectedGrpIdx);
    const active = (selVisible ? groups[this._selectedGrpIdx] : shown[0] && shown[0].rec) || null;
    const activeIdx = active ? groups.indexOf(active) : -1;
    if (activeIdx >= 0) this._selectedGrpIdx = activeIdx;
    const domainsOf = (g) => [...new Set((g.entityIds || []).map((id) => id.split(".")[0]))].join(", ");
    // domain filter: only domains that exist in this Home Assistant
    const counts = {};
    this._getLiveEntities().forEach((e) => {
      if (GROUP_DOMAINS[e.domain]) counts[e.domain] = (counts[e.domain] || 0) + 1;
    });
    const filterDomains = Object.keys(GROUP_DOMAINS).filter((d) => counts[d]);
    if (this._grpDomFilter !== "all" && !counts[this._grpDomFilter]) this._grpDomFilter = "all";

    return `
      <div class="row toolbar">
        <div class="muted" style="flex:1;min-width:240px;">${this._escapeHtml(this._t("grp.intro"))}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${this._renderListTools("grp", ["newest", "oldest", "name_asc", "name_desc", "size_desc"])}
          <button class="btn" id="newGrpBtn">+ ${this._escapeHtml(this._t("grp.new"))}</button>
        </div>
      </div>

      <div class="split">
        <div class="card list-card">
          ${groups.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">' + this._escapeHtml(this._t("grp.empty_list")) + "</div>" : !shown.length ? this._renderListNone("grp") : shown.map(({ rec: grp, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-grp="${idx}">
              <div style="font-weight:600;font-size:13px;"><span data-grp-title="${idx}">${this._escapeHtml((grp.phrases && grp.phrases[0]) || grp.name || this._t("grp.untitled"))}</span>${grp._copyOf ? '<span class="badge badge-copy">' + this._escapeHtml(this._t("common.copy_badge")) + "</span>" : ""}</div>
              <div class="muted" style="margin-top:2px;">${this._escapeHtml(actionLabel(groupAction(grp)))} · <span data-grp-count="${idx}">${this._escapeHtml(this._t("grp.entity_count", { count: (grp.entityIds || []).length }))}</span></div>
              <div class="mono muted" style="margin-top:2px;">${this._escapeHtml(domainsOf(grp))}</div>
            </button>`).join("")}
        </div>

        <div class="card editor-card">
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
                <select data-grp-edit="${activeIdx}" data-field="action">
                  ${GROUP_ACTIONS.map((act) => '<option value="' + act + '"' + (groupAction(active) === act ? " selected" : "") + ">" + this._escapeHtml(actionLabel(act)) + "</option>").join("")}
                </select>
              </div>
              <div>
                <label>${this._escapeHtml(this._t("ent.resp_optional"))}</label>
                <input value="${this._escapeHtml(active.responseTemplate || "")}" data-grp-edit="${activeIdx}" data-field="responseTemplate" placeholder="${this._escapeHtml(this._respPlaceholderFor("active"))}" />
              </div>
            </div>

            <div>
              <label>${this._escapeHtml(this._t("grp.targets"))} (<span id="grpSelectedCount">${(active.entityIds || []).length}</span>)</label>
              <div class="chip-list" id="grpSelectedChips"></div>
              <div class="warn-box" id="grpWarn" hidden></div>
              <div class="seg" style="flex-wrap:wrap;margin-bottom:8px;">
                <button class="${this._grpDomFilter === "all" ? "active" : ""}" data-grp-dom="all">${this._escapeHtml(this._t("filter.all"))}</button>
                ${filterDomains.map((d) => `<button class="${this._grpDomFilter === d ? "active" : ""}" data-grp-dom="${d}">${this._escapeHtml(d)} (${counts[d]})</button>`).join("")}
              </div>
              <input id="grpEntitySearch" value="${this._escapeHtml(this._grpEntitySearch)}" placeholder="🔍 ${this._escapeHtml(this._t("grp.filter_any_ph"))}" autocomplete="off" />
              <div class="sugg" id="grpEntityPickerBox" style="max-height:320px;"></div>
            </div>
          ` : '<div class="muted">' + this._escapeHtml(this._t("grp.pick_hint")) + "</div>"}
        </div>
      </div>
    `;
  }

  /** Domains listed in the Commands section: built-in ones, configured ones and the one being edited. */
  _commandListDomains(ws) {
    const builtIn = this._commandBuiltInDomains();
    const set = new Set(builtIn);
    (ws.actions || []).forEach((a) => (a.domains || []).forEach((d) => set.add(d)));
    if (this._cmdDomain && this._cmdDomain !== "@settings") set.add(this._cmdDomain);
    return [...builtIn, ...[...set].filter((d) => !builtIn.includes(d)).sort()];
  }

  _commandPreview(ws, dom) {
    const acts = (ws.actions || []).filter((a) => (a.domains || []).includes(dom));
    return acts.map((a) => (a.phrases || []).slice(0, 3).join(", ")).filter(Boolean).join(" · ");
  }

  _renderCommandsTab(ws) {
    const allDomains = this._commandListDomains(ws);
    const sel = this._cmdDomain;
    const cmdCount = (dom) => (ws.actions || []).filter((a) => (a.domains || []).includes(dom)).length;
    const q = (this._listQ.cmd || "").trim();
    let domains = allDomains.filter(
      (dom) =>
        !q ||
        smartScore(q, [
          [dom, 3],
          [(ws.actions || []).filter((a) => (a.domains || []).includes(dom)).map((a) => [...(a.phrases || []), a.name || "", a.service || ""].join(" ")).join(" "), 2],
        ]) > 0
    );
    const sortMode = this._listSort.cmd;
    if (sortMode === "domain_asc") domains = [...domains].sort((a, b) => a.localeCompare(b));
    else if (sortMode === "domain_desc") domains = [...domains].sort((a, b) => b.localeCompare(a));
    else if (sortMode === "count_desc") domains = [...domains].sort((a, b) => cmdCount(b) - cmdCount(a) || a.localeCompare(b));
    const others = this._commandDomains().filter((d) => !allDomains.includes(d));
    const listItem = (dom) => {
      const count = cmdCount(dom);
      return `<button class="list-btn ${dom === sel ? "active" : ""}" data-cmd-dom="${this._escapeHtml(dom)}">
        <div style="font-weight:600;font-size:13px;" class="mono">${this._escapeHtml(dom)}<span class="badge">${count}</span></div>
        <div class="muted" style="margin-top:3px;" id="cmd-prev-${this._escapeHtml(dom)}">${this._escapeHtml(this._commandPreview(ws, dom) || this._t("cmd.click_assign"))}</div>
      </button>`;
    };
    return `
      <div class="row toolbar">
        <div class="muted" style="flex:1;min-width:240px;">${this._escapeHtml(this._t("cmd.intro"))}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${this._renderListTools("cmd", ["default", "domain_asc", "domain_desc", "count_desc"])}
          <button class="btn" id="newCmdBtn">+ ${this._escapeHtml(this._t("cmd.new"))}</button>
        </div>
      </div>
      <div class="split">
        <div class="card list-card">
          <button class="list-btn ${sel === "@settings" ? "active" : ""}" data-cmd-dom="@settings">
            <div style="font-weight:600;font-size:13px;">⚙ ${this._escapeHtml(this._t("set.engine_title"))}</div>
            <div class="muted" style="margin-top:3px;">${this._escapeHtml(this._t("set.lang_title"))}</div>
          </button>
          ${domains.length ? domains.map(listItem).join("") : this._renderListNone("cmd")}
          <div style="padding:12px 14px;">
            <label>+ ${this._escapeHtml(this._t("cmd.other_domain"))}</label>
            <select id="cmdAddDomain"><option value="">—</option>${others.map((d) => '<option value="' + this._escapeHtml(d) + '">' + this._escapeHtml(d) + "</option>").join("")}</select>
            <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t("cmd.other_domain_hint"))}</div>
          </div>
        </div>
        <div class="card editor-card">${sel === "@settings" ? this._renderEngineSettings(ws) : this._renderCommandEditor(ws)}</div>
      </div>
    `;
  }

  _renderEngineSettings(ws) {
    const settings = ws.settings || {};
    return `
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
          `;
  }

  _renderCommandEditor(ws) {
    if (!this._cmdDraft || this._cmdDraft.domain !== this._cmdDomain) this._initCmdDraft(ws);
    const items = this._cmdDraft.items;
    const k = (v) => this._escapeHtml(JSON.stringify(v));
    return `
      <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
        <div>
          <div style="font-size:16px;font-weight:700;" class="mono">${this._escapeHtml(this._cmdDomain)}</div>
          <div class="muted">${this._escapeHtml(this._t("cmd.attr_hint"))}</div>
        </div>
      </div>
      <div class="slot-box" id="cmdErrors" style="border-color:#dc2626;color:#dc2626;margin:0 0 12px;" ${this._cmdErrors.length ? "" : "hidden"}>${this._escapeHtml(this._t("cmd.invalid", { list: this._cmdErrors.join(", ") }))}</div>
      ${items.map((item, idx) => {
        if (item.builtIn) {
          const def = item.def;
          return `<div class="card" style="padding:12px;">
            <div style="font-weight:600;font-size:13px;margin-bottom:8px;">${this._escapeHtml(this._t(def.label))} <span class="mono muted">${this._escapeHtml(def.call || def.service)}</span></div>
            <div style="margin-bottom:8px;"><label>${this._escapeHtml(this._t("cmd.verbs"))}</label><input data-cmd-field="${k([idx, "phrases"])}" value="${this._escapeHtml(item.phrases)}" placeholder="${this._escapeHtml(this._eg("ex.verbs"))}" /></div>
            <div><label>${this._escapeHtml(this._t("cmd.reply"))}</label><input data-cmd-field="${k([idx, "reply"])}" value="${this._escapeHtml(item.reply)}" placeholder="${this._escapeHtml(this._t("cmd.reply_ph"))}" /></div>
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
      <button class="btn btn-sec" id="addCustomCmdBtn">+ ${this._escapeHtml(this._t("cmd.add_custom"))}</button>
    `;
  }

  _renderCombinationsTab() {
    const c = this._combo;
    const data = this._combinations || {};
    const shown = (data.phrases || []).length;
    const matched = data.matched ?? data.total ?? 0;
    const sorts = ["phrase_asc", "phrase_desc", "entity", "action", "type", "newest", "oldest"];
    const sources = ["all", "entity", "group", "attribute"];
    const blockedN = this._blockedList().length;
    const typeLabel = { exact: "combo.type_exact", number: "combo.type_number", option: "combo.type_option", query: "combo.type_query" };
    const isPhrases = this._comboSubtab === "phrases";
    return `
      <div class="row toolbar">
        <div class="seg">
          <button class="${isPhrases ? "active" : ""}" data-combo-tab="phrases">${this._escapeHtml(this._t("combo.phrases"))} (${data.total || 0})</button>
          <button class="${!isPhrases ? "active" : ""}" data-combo-tab="yaml">${this._escapeHtml(this._t("combo.yaml"))}</button>
        </div>
        ${isPhrases ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <input id="comboSearch" type="search" value="${this._escapeHtml(c.query)}" placeholder="🔍 ${this._escapeHtml(this._t("combo.search_ph"))}" style="width:220px;padding:6px 10px;font-size:12px;" autocomplete="off" />
          <select id="comboSource" style="width:auto;padding:6px 10px;font-size:12px;">${sources.map((x) => `<option value="${x}" ${c.source === x ? "selected" : ""}>${this._escapeHtml(this._t("combo.src_" + x))}</option>`).join("")}</select>
          <label for="comboSort" style="margin:0;white-space:nowrap;">${this._escapeHtml(this._t("sort.label"))}</label>
          <select id="comboSort" style="width:auto;padding:6px 10px;font-size:12px;">${sorts.map((x) => `<option value="${x}" ${c.sort === x ? "selected" : ""}>${this._escapeHtml(this._t("combo.sort_" + x))}</option>`).join("")}</select>
          <label style="margin:0;display:flex;align-items:center;gap:4px;white-space:nowrap;"><input id="comboCollisions" type="checkbox" style="width:auto;" ${c.collisions ? "checked" : ""} /> ${this._escapeHtml(this._t("combo.only_collisions"))}</label>
          <label style="margin:0;display:flex;align-items:center;gap:4px;white-space:nowrap;" title="${this._escapeHtml(this._t("combo.blocked_hint"))}"><input id="comboBlocked" type="checkbox" style="width:auto;" ${c.blocked ? "checked" : ""} /> ${this._escapeHtml(this._t("combo.only_blocked"))} (${blockedN})</label>
        </div>` : '<button class="btn btn-sec" id="copyYamlBtn">' + this._escapeHtml(this._t("combo.copy")) + "</button>"}
      </div>

      ${isPhrases ? `
        <div class="muted toolbar" style="margin-top:-6px;">${this._escapeHtml(this._t(c.blocked ? "combo.count_blocked" : "combo.count", { shown, matched, total: data.total || 0 }))}${shown < matched ? " · " + this._escapeHtml(this._t("combo.limited", { shown })) : ""}${this._blockPending(data) ? ' · <span style="color:#d97706;">' + this._escapeHtml(this._t("combo.block_pending")) + "</span>" : ""}</div>
        <div class="card table-wrap" style="padding:0;">
          <table>
            <thead><tr><th>${this._escapeHtml(this._t("combo.col_phrase"))}</th><th>${this._escapeHtml(this._t("combo.col_entity"))}</th><th>${this._escapeHtml(this._t("combo.col_action"))}</th><th>${this._escapeHtml(this._t("combo.col_type"))}</th><th>${this._escapeHtml(this._t("combo.col_reply"))}</th><th></th></tr></thead>
            <tbody>
              ${(data.phrases || []).map((p, i) => { const off = this._isBlocked(p); return `<tr class="${off ? "combo-off" : ""}">
                <td><strong>${this._escapeHtml(p.phrase)}</strong>${p.type === "number" ? ' <span class="badge">{number}</span>' : ""}${p.collision ? ' <span class="badge badge-copy">' + this._escapeHtml(this._t("combo.collision")) + "</span>" : ""}</td>
                <td class="mono">${this._escapeHtml(p.entity_id)}</td>
                <td class="mono">${this._escapeHtml(p.service)}${p.option ? " = " + this._escapeHtml(p.option) : ""}</td>
                <td class="muted">${this._escapeHtml(this._t(typeLabel[p.type] || "combo.type_exact"))} · ${this._escapeHtml(this._t("combo.src_" + (p.source || "entity")))}</td>
                <td>${p.response ? this._escapeHtml(p.response) : '<span class="muted">' + this._escapeHtml(this._t("common.silent")) + "</span>"}</td>
                <td style="white-space:nowrap;text-align:right;"><button class="btn btn-sec btn-xs" data-combo-block="${i}" title="${this._escapeHtml(this._t(off ? "combo.restore_hint" : "combo.block_hint"))}">${this._escapeHtml(this._t(off ? "combo.restore" : "combo.block"))}</button></td>
              </tr>`; }).join("") || '<tr><td colspan="6" class="muted">' + this._escapeHtml(this._t(c.blocked ? "combo.none_blocked" : c.query || c.collisions || c.source !== "all" ? "combo.none_found" : "combo.none")) + "</td></tr>"}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="card">
          <div class="muted" style="margin-bottom:8px;">${this._escapeHtml(this._t("combo.synced"))} <code>/config/lexi_assist_automations.yaml</code></div>
          <pre>${this._escapeHtml(data.automations_yaml || "")}</pre>
        </div>
      `}
    `;
  }

  _renderTesterTab() {
    const r = this._testResult;
    return `
      <div class="card">
        ${this._dicts.length > 1 ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;"><label style="margin:0;">${this._escapeHtml(this._t("dict.test_in"))}</label>
          <select id="testDictSel" style="width:auto;padding:4px 8px;font-size:12px;">${this._dicts.map((d) => `<option value="${this._escapeHtml(d.id)}" ${(this._testDictId || this._editingId) === d.id ? "selected" : ""}>${this._escapeHtml(d.name)} · ${this._escapeHtml(String(d.language || "").toUpperCase())}${d.active ? "" : " (" + this._escapeHtml(this._t("dict.inactive")) + ")"}</option>`).join("")}</select>
          <span class="muted">${this._escapeHtml(this._t("dict.test_hint"))}</span></div>` : ""}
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
}

customElements.define("lexi-assist-panel", LexiAssistPanel);
