/**
 * LexiAssist Native Home Assistant Sidebar Panel (<lexi-assist-panel>)
 * Pulls live entities directly from this Home Assistant instance (WebSocket + hass.states fallback).
 * Zero build step required — adapts automatically to Home Assistant Light & Dark themes.
 */
const DOMAIN_SERVICES = {
  light: [
    { service: "light.turn_on", label: "Turn On Light", defaultReply: "Turning on {spoken_label}." },
    { service: "light.turn_off", label: "Turn Off Light", defaultReply: "Turning off {spoken_label}." },
    { service: "light.toggle", label: "Toggle Light", defaultReply: "Toggling {spoken_label}." },
  ],
  switch: [
    { service: "switch.turn_on", label: "Turn On Switch", defaultReply: "Turning on {spoken_label}." },
    { service: "switch.turn_off", label: "Turn Off Switch", defaultReply: "Turning off {spoken_label}." },
    { service: "switch.toggle", label: "Toggle Switch", defaultReply: "Toggling {spoken_label}." },
  ],
  lock: [
    { service: "lock.lock", label: "Lock", defaultReply: "Locking {spoken_label}." },
    { service: "lock.unlock", label: "Unlock", defaultReply: "Unlocking {spoken_label}." },
  ],
  cover: [
    { service: "cover.open_cover", label: "Open Cover", defaultReply: "Opening {spoken_label}." },
    { service: "cover.close_cover", label: "Close Cover", defaultReply: "Closing {spoken_label}." },
    { service: "cover.stop_cover", label: "Stop Cover", defaultReply: "Stopping {spoken_label}." },
  ],
  climate: [
    { service: "climate.turn_on", label: "Turn On Climate", defaultReply: "Turning on {spoken_label}." },
    { service: "climate.turn_off", label: "Turn Off Climate", defaultReply: "Turning off {spoken_label}." },
    { service: "climate.set_temperature", label: "Set Temperature", defaultReply: "Setting {spoken_label} to {number}." },
  ],
  fan: [
    { service: "fan.turn_on", label: "Turn On Fan", defaultReply: "Turning on {spoken_label}." },
    { service: "fan.turn_off", label: "Turn Off Fan", defaultReply: "Turning off {spoken_label}." },
  ],
  media_player: [
    { service: "media_player.turn_on", label: "Turn On Media", defaultReply: "Turning on {spoken_label}." },
    { service: "media_player.turn_off", label: "Turn Off Media", defaultReply: "Turning off {spoken_label}." },
    { service: "media_player.media_pause", label: "Pause Media", defaultReply: "Pausing {spoken_label}." },
  ],
  script: [{ service: "script.turn_on", label: "Run Script", defaultReply: "Running {spoken_label}." }],
  scene: [{ service: "scene.turn_on", label: "Activate Scene", defaultReply: "Activating {spoken_label}." }],
  vacuum: [
    { service: "vacuum.start", label: "Start Vacuum", defaultReply: "Starting {spoken_label}." },
    { service: "vacuum.return_to_base", label: "Return to Base", defaultReply: "Returning {spoken_label} to dock." },
  ],
  sensor: [{ service: "sensor.read", label: "Optional Query Prefix", defaultReply: "{spoken_label}: {state}." }],
  binary_sensor: [{ service: "binary_sensor.read", label: "Optional Query Prefix", defaultReply: "{spoken_label}: {state}." }],
};

const GROUP_COMMAND_SERVICES = [
  { service: "light.turn_on", domain: "light", label: "light.turn_on — Turn On Lights" },
  { service: "light.turn_off", domain: "light", label: "light.turn_off — Turn Off Lights" },
  { service: "switch.turn_on", domain: "switch", label: "switch.turn_on — Turn On Switches" },
  { service: "switch.turn_off", domain: "switch", label: "switch.turn_off — Turn Off Switches" },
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

    this._tab = "entities";
    this._entFilter = "all";
    try {
      this._entSort = window.localStorage.getItem("lexi_assist_ent_sort") || "newest";
    } catch {
      this._entSort = "newest";
    }
    this._selectedEntIdx = 0;
    this._selectedGrpIdx = 0;
    this._grpEntitySearch = "";
    this._comboSubtab = "phrases";

    this._modal = null; // null | "command" | "entity"
    this._cmdDomain = "light";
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

  _getEntityTimestamp(ent, originalIdx, total) {
    if (typeof ent.createdAt === "number" && Number.isFinite(ent.createdAt)) {
      return ent.createdAt;
    }
    const m = String(ent.id || "").match(/^ent-(\d{10,})/);
    if (m) return Number(m[1]);
    return total - originalIdx;
  }

  async _loadWorkspace() {
    if (!this._hass) return;
    try {
      const res = await this._hass.callWS({ type: "lexi_assist/get_workspace" });
      this._workspace = res.workspace;
      if (this._workspace && !Array.isArray(this._workspace.groupCommands)) {
        this._workspace.groupCommands = [];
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
      this._statusMsg = "Load error: " + (err.message || err);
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
      this._statusMsg =
        "Loaded starter language pack (" +
        languageCode +
        ") · " +
        res.stats.phrase_count +
        " combinations rebuilt";
    } catch (err) {
      this._statusMsg = "Language switch failed: " + (err.message || err);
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
      this._statusMsg = "Could not load combinations: " + (err.message || err);
      this._render();
    }
  }

  async _saveWorkspace() {
    if (!this._hass || !this._workspace) return;
    this._saving = true;
    this._render();
    try {
      const res = await this._hass.callWS({
        type: "lexi_assist/save_workspace",
        workspace: this._workspace,
      });
      this._stats = res.stats;
      this._statusMsg =
        "Saved " + res.stats.phrase_count + " combinations in " + res.stats.build_time_ms + " ms";
      if (this._tab === "combinations") {
        await this._loadCombinations();
      }
    } catch (err) {
      this._statusMsg = "Save failed: " + (err.message || err);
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
      this._statusMsg = "Test error: " + (err.message || err);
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

  _syncEntityModalFields() {
    const modeSel = this.shadowRoot.getElementById("entModeSel");
    if (modeSel) modeSel.value = this._entMode;

    const svcWrap = this.shadowRoot.getElementById("entDirectSvcWrap");
    if (svcWrap) svcWrap.style.display = this._entMode === "direct" ? "block" : "none";

    const svcInp = this.shadowRoot.getElementById("entDirectSvcInput");
    if (svcInp && this._entDirectService) svcInp.value = this._entDirectService;

    const aliasLabel = this.shadowRoot.getElementById("entAliasLabel");
    if (aliasLabel) {
      aliasLabel.textContent =
        this._entMode === "direct"
          ? "Full Spoken Command Phrases (comma-separated, exact sentence)"
          : this._entMode === "passive"
            ? "Passive Trigger Phrases (comma-separated, no verb needed)"
            : "Inflected Spoken Aliases (comma-separated)";
    }

    const aliasInp = this.shadowRoot.getElementById("entAliasInput");
    if (aliasInp) {
      aliasInp.placeholder =
        this._entMode === "direct"
          ? "e.g. vacuum kitchen, Küche saugen, uprac kuchyňu"
          : this._entMode === "passive"
            ? "e.g. bedroom temperature, Temperatur im Schlafzimmer, teplota v spálni"
            : "e.g. bedroom lamp, Schlafzimmerlampe, spálňovú lampu";
    }

    const respLabel = this.shadowRoot.getElementById("entRespLabel");
    if (respLabel) {
      respLabel.textContent =
        this._entMode === "passive"
          ? "Voice Assist Response (use {state} for live HA sensor value)"
          : "Optional Voice Reply (leave empty for silent execution)";
    }

    const respInp = this.shadowRoot.getElementById("entRespInput");
    if (respInp) {
      respInp.placeholder =
        this._entMode === "passive"
          ? "e.g. Bedroom temperature is {state}°C / Teplota je {state}°C"
          : "Leave empty for silent — or e.g. Done / Erledigt / Hotovo";
    }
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
        '<div style="padding:10px;font-size:12px;color:var(--secondary-text-color,#64748b)">No matching HA entities found. You can still type a custom entity_id above.</div>';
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
          '<div style="padding:8px 10px;font-size:12px;color:var(--primary-color,#0369a1)">Selected: <strong>' +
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
      listCountEl.textContent =
        selectedIds.length + (selectedIds.length === 1 ? " entity" : " entities");
    }
    if (!chipsBox) return;

    if (!selectedIds.length) {
      chipsBox.innerHTML =
        '<div class="muted" style="font-size:12px;">No entities selected yet — click entities below to attach them to this command.</div>';
      return;
    }

    chipsBox.innerHTML = selectedIds
      .map(
        (eid) =>
          '<span class="chip"><span class="mono">' +
          this._escapeHtml(eid) +
          '</span><button type="button" class="chip-x" data-remove-grp-ent="' +
          this._escapeHtml(eid) +
          '" title="Remove">×</button></span>'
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
        '<div style="padding:10px;font-size:12px;color:var(--secondary-text-color,#64748b)">No matching <code>' +
        this._escapeHtml(targetDomain) +
        ".*</code> entities found in Home Assistant.</div>";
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
          (isSel ? "✓ Selected" : "+ Add") +
          "</span></button>"
        );
      })
      .join("");

    box.querySelectorAll("[data-toggle-grp-ent]").forEach((btn) => {
      btn.onclick = () => {
        const eid = btn.getAttribute("data-toggle-grp-ent");
        grp.entityIds = grp.entityIds || [];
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

  _render() {
    const ws = this._workspace;
    if (!ws) {
      this.shadowRoot.innerHTML =
        '<div style="padding:24px;font-family:var(--paper-font-body1_-_font-family,sans-serif)">Loading LexiAssist...</div>';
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
        input, select {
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
          width: 100%; max-width: 700px; max-height: 88vh; overflow: auto;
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
        .chip-x {
          background: none; border: none; color: inherit; cursor: pointer;
          font-size: 14px; line-height: 1; padding: 0 2px; font-weight: 700;
        }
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
            <div class="meta">Connected to Home Assistant · ${liveEntities.length} live entities discovered</div>
          </div>
        </div>
        <div class="actions">
          ${this._statusMsg ? '<span style="font-size:12px;color:var(--primary-color,#0369a1);">' + this._escapeHtml(this._statusMsg) + "</span>" : ""}
          <button class="btn btn-sec" id="openCmdModal">+ Add Command</button>
          <button class="btn btn-sec" id="openEntModal">+ Add Entity</button>
          <button class="btn" id="saveBtn">${this._saving ? "Saving..." : "Save & Rebuild"}</button>
        </div>
      </div>

      <div class="tabs">
        <button class="tab ${this._tab === "entities" ? "active" : ""}" data-tab="entities">Entities & Responses (${(ws.entities || []).length})</button>
        <button class="tab ${this._tab === "groups" ? "active" : ""}" data-tab="groups">Group Commands (${(ws.groupCommands || []).length})</button>
        <button class="tab ${this._tab === "commands" ? "active" : ""}" data-tab="commands">Commands & Grammar (${(ws.actions || []).length})</button>
        <button class="tab ${this._tab === "combinations" ? "active" : ""}" data-tab="combinations">Combinations & YAML (${this._stats.phrase_count})</button>
        <button class="tab ${this._tab === "tester" ? "active" : ""}" data-tab="tester">Live Voice Tester</button>
      </div>

      <div class="content">
        <div class="stats">
          <div><div class="stat-label">Generated Combinations</div><div class="stat-val">${this._stats.phrase_count}</div><div class="muted">Compiled in ${this._stats.build_time_ms} ms</div></div>
          <div><div class="stat-label">Configured Entities</div><div class="stat-val">${(ws.entities || []).length}</div><div class="muted">${activeCount} active · ${directCount} direct · ${passiveCount} passive</div></div>
          <div><div class="stat-label">Group Commands</div><div class="stat-val">${(ws.groupCommands || []).length}</div><div class="muted">Multi-entity commands (no HA groups needed)</div></div>
          <div><div class="stat-label">Index Collisions</div><div class="stat-val">${this._stats.collision_count}</div><div class="muted">${this._stats.collision_count === 0 ? "Clean O(1) index" : "Review in Combinations"}</div></div>
        </div>

        ${this._tab === "entities" ? this._renderEntitiesTab(ws) : ""}
        ${this._tab === "groups" ? this._renderGroupsTab(ws) : ""}
        ${this._tab === "commands" ? this._renderCommandsTab(ws) : ""}
        ${this._tab === "combinations" ? this._renderCombinationsTab() : ""}
        ${this._tab === "tester" ? this._renderTesterTab() : ""}
      </div>

      ${this._modal === "command" ? this._renderCommandModal(ws) : ""}
      ${this._modal === "entity" ? this._renderEntityModal(liveEntities.length) : ""}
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
    const menuBtn = this.shadowRoot.getElementById("haMenuBtn");
    if (menuBtn) {
      menuBtn.onclick = () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    }
    this.shadowRoot.getElementById("saveBtn").onclick = () => this._saveWorkspace();
    this.shadowRoot.getElementById("openCmdModal").onclick = () => {
      this._modal = "command";
      this._render();
    };
    this.shadowRoot.getElementById("openEntModal").onclick = () => {
      this._modal = "entity";
      this._entSearch = "";
      this._entSelected = "";
      this._entAliases = "";
      this._entResponse = "";
      this._entMode = "active";
      this._entDirectService = "script.turn_on";
      this._render();
    };

    this.shadowRoot.querySelectorAll("[data-tab]").forEach((btn) => {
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
    this.shadowRoot.querySelectorAll("[data-ent-filter]").forEach((b) => {
      b.onclick = () => { this._entFilter = b.getAttribute("data-ent-filter"); this._render(); };
    });
    const entSortSel = this.shadowRoot.getElementById("entSortSel");
    if (entSortSel) {
      entSortSel.onchange = (e) => {
        this._entSort = e.target.value;
        try {
          window.localStorage.setItem("lexi_assist_ent_sort", this._entSort);
        } catch {}
        this._render();
      };
    }
    this.shadowRoot.querySelectorAll("[data-select-ent]").forEach((b) => {
      b.onclick = () => { this._selectedEntIdx = Number(b.getAttribute("data-select-ent")); this._render(); };
    });
    this.shadowRoot.querySelectorAll("[data-ent-edit]").forEach((el) => {
      el.onchange = (e) => {
        const idx = Number(el.getAttribute("data-ent-edit"));
        const field = el.getAttribute("data-field");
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
    const delEntBtn = this.shadowRoot.getElementById("delSelectedEntBtn");
    if (delEntBtn) {
      delEntBtn.onclick = () => {
        ws.entities.splice(this._selectedEntIdx, 1);
        this._selectedEntIdx = Math.max(0, this._selectedEntIdx - 1);
        this._render();
      };
    }

    // Group Commands tab
    const newGrpBtn = this.shadowRoot.getElementById("newGrpBtn");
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
        this._selectedGrpIdx = 0;
        this._grpEntitySearch = "";
        this._render();
      };
    }
    this.shadowRoot.querySelectorAll("[data-select-grp]").forEach((b) => {
      b.onclick = () => {
        this._selectedGrpIdx = Number(b.getAttribute("data-select-grp"));
        this._grpEntitySearch = "";
        this._render();
      };
    });
    this.shadowRoot.querySelectorAll("[data-grp-edit]").forEach((el) => {
      const idx = Number(el.getAttribute("data-grp-edit"));
      const field = el.getAttribute("data-field");
      const handleUpdate = (e) => {
        const grp = (ws.groupCommands || [])[idx];
        if (!grp) return;
        if (field === "phrases") {
          grp.phrases = this._splitCsv(e.target.value);
          grp.name = grp.phrases[0] || "";
          const titleEl = this.shadowRoot.querySelector('[data-grp-title="' + idx + '"]');
          if (titleEl) titleEl.textContent = grp.phrases[0] || "Untitled Command";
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
    const grpSearchEl = this.shadowRoot.getElementById("grpEntitySearch");
    if (grpSearchEl) {
      grpSearchEl.oninput = (e) => {
        this._grpEntitySearch = e.target.value;
        this._updateGroupEntityPickerDom(ws);
      };
    }
    const delGrpBtn = this.shadowRoot.getElementById("delSelectedGrpBtn");
    if (delGrpBtn) {
      delGrpBtn.onclick = () => {
        if (!ws.groupCommands) return;
        ws.groupCommands.splice(this._selectedGrpIdx, 1);
        this._selectedGrpIdx = Math.max(0, this._selectedGrpIdx - 1);
        this._render();
      };
    }

    // Commands tab
    this.shadowRoot.querySelectorAll("[data-open-domain]").forEach((b) => {
      b.onclick = () => {
        this._cmdDomain = b.getAttribute("data-open-domain");
        this._modal = "command";
        this._render();
      };
    });
    const langSel = this.shadowRoot.getElementById("langPackSel");
    if (langSel) {
      langSel.onchange = (e) => (this._selectedLangPack = e.target.value);
    }
    const applyLangBtn = this.shadowRoot.getElementById("applyLangPackBtn");
    if (applyLangBtn) {
      applyLangBtn.onclick = () => this._applyLanguagePack(this._selectedLangPack);
    }
    this.shadowRoot.querySelectorAll("[data-setting]").forEach((el) => {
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
    this.shadowRoot.querySelectorAll("[data-combo-tab]").forEach((b) => {
      b.onclick = () => { this._comboSubtab = b.getAttribute("data-combo-tab"); this._render(); };
    });
    const copyYamlBtn = this.shadowRoot.getElementById("copyYamlBtn");
    if (copyYamlBtn) {
      copyYamlBtn.onclick = () => {
        navigator.clipboard?.writeText(this._combinations.automations_yaml || "");
        this._statusMsg = "Copied lexi_assist_automations.yaml to clipboard";
        this._render();
      };
    }

    // Tester tab
    const testInp = this.shadowRoot.getElementById("testInput");
    if (testInp) testInp.oninput = (e) => (this._testText = e.target.value);
    const dryRunBtn = this.shadowRoot.getElementById("runDryTestBtn");
    if (dryRunBtn) dryRunBtn.onclick = () => this._runTest(false);
    const realRunBtn = this.shadowRoot.getElementById("runRealTestBtn");
    if (realRunBtn) realRunBtn.onclick = () => this._runTest(true);

    // Modals
    const closeBtn = this.shadowRoot.getElementById("closeModalBtn");
    if (closeBtn) closeBtn.onclick = () => { this._modal = null; this._render(); };

    if (this._modal === "command") {
      const domSel = this.shadowRoot.getElementById("cmdDomainSel");
      if (domSel) domSel.onchange = (e) => { this._cmdDomain = e.target.value; this._render(); };
      const saveCmd = this.shadowRoot.getElementById("saveCmdModalBtn");
      if (saveCmd) {
        saveCmd.onclick = () => {
          const services = DOMAIN_SERVICES[this._cmdDomain] || [];
          services.forEach((item) => {
            const aliasEl = this.shadowRoot.querySelector('[data-cmd-svc="' + item.service + '"]');
            const replyEl = this.shadowRoot.querySelector('[data-cmd-reply="' + item.service + '"]');
            if (!aliasEl) return;
            const phrases = this._splitCsv(aliasEl.value);
            const reply = replyEl ? replyEl.value.trim() : "";
            const idx = ws.actions.findIndex((a) => a.service === item.service && (a.domains || []).includes(this._cmdDomain));
            if (idx >= 0) {
              if (phrases.length) {
                ws.actions[idx].phrases = phrases;
                ws.actions[idx].responseTemplate = reply;
              } else {
                ws.actions.splice(idx, 1);
              }
            } else if (phrases.length) {
              ws.actions.push({
                id: "act-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5),
                name: item.label,
                intentType: this._cmdDomain === "sensor" || this._cmdDomain === "binary_sensor" ? "query" : "service",
                service: item.service,
                serviceDataTemplate: item.service === "climate.set_temperature" ? '{"temperature": "{number}"}' : "{}",
                domains: [this._cmdDomain],
                phrases,
                requiresNumber: item.service === "climate.set_temperature",
                numberSuffixes: item.service === "climate.set_temperature" ? ["°c", "°f", "degrees", "stupňov", "stupne", "stupňů", "stopni", "grad", "fok", "stupnjeva"] : [],
                responseTemplate: reply,
                enabled: true,
              });
            }
          });
          this._modal = null;
          this._saveWorkspace();
        };
      }
    }

    if (this._modal === "entity") {
      const searchEl = this.shadowRoot.getElementById("entSearchInput");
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
      const modeSel = this.shadowRoot.getElementById("entModeSel");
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
      const svcEl = this.shadowRoot.getElementById("entDirectSvcInput");
      if (svcEl) svcEl.oninput = (e) => (this._entDirectService = e.target.value);
      const aliasEl = this.shadowRoot.getElementById("entAliasInput");
      if (aliasEl) aliasEl.oninput = (e) => (this._entAliases = e.target.value);
      const respEl = this.shadowRoot.getElementById("entRespInput");
      if (respEl) respEl.oninput = (e) => (this._entResponse = e.target.value);

      const saveEnt = this.shadowRoot.getElementById("saveEntModalBtn");
      if (saveEnt) {
        saveEnt.onclick = () => {
          const eid = (this._entSelected || this._entSearch).trim().toLowerCase();
          const aliases = this._splitCsv(this._entAliases);
          if (!eid || !aliases.length) {
            this._statusMsg = "Please select an entity and enter at least one spoken phrase or alias.";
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
          this._selectedEntIdx = existingIdx >= 0 ? existingIdx : 0;
          this._modal = null;
          this._saveWorkspace();
        };
      }
    }
  }

  _renderEntitiesTab(ws) {
    const allEntities = ws.entities || [];
    const total = allEntities.length;
    const list = allEntities
      .map((ent, idx) => ({ ent, idx }))
      .filter(({ ent }) => this._entFilter === "all" || (ent.mode || "active") === this._entFilter);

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

    const active = allEntities[this._selectedEntIdx] || list[0]?.ent || null;
    const activeIdx = active ? allEntities.indexOf(active) : -1;

    const domainActions = active
      ? (ws.actions || []).filter((a) => a.intentType === "service" && (a.domains || []).includes(active.domain))
      : [];

    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="seg">
          <button class="${this._entFilter === "all" ? "active" : ""}" data-ent-filter="all">All (${allEntities.length})</button>
          <button class="${this._entFilter === "active" ? "active" : ""}" data-ent-filter="active">Active</button>
          <button class="${this._entFilter === "direct" ? "active" : ""}" data-ent-filter="direct">Direct / Scripts</button>
          <button class="${this._entFilter === "passive" ? "active" : ""}" data-ent-filter="passive">Passive Sensors</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <label for="entSortSel" style="margin:0;white-space:nowrap;">Sort by</label>
          <select id="entSortSel" style="width:auto;min-width:170px;padding:6px 10px;font-size:12px;">
            <option value="newest" ${this._entSort === "newest" ? "selected" : ""}>Recently added</option>
            <option value="oldest" ${this._entSort === "oldest" ? "selected" : ""}>Oldest first</option>
            <option value="name_asc" ${this._entSort === "name_asc" ? "selected" : ""}>Name (A → Z)</option>
            <option value="name_desc" ${this._entSort === "name_desc" ? "selected" : ""}>Name (Z → A)</option>
            <option value="entity_asc" ${this._entSort === "entity_asc" ? "selected" : ""}>Entity ID (A → Z)</option>
            <option value="domain_asc" ${this._entSort === "domain_asc" ? "selected" : ""}>Domain (A → Z)</option>
          </select>
        </div>
      </div>

      <div class="split">
        <div class="card" style="padding:0;overflow:hidden;">
          ${list.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">No entities yet. Click "+ Add Entity" to pick one from your Home Assistant.</div>' : list.map(({ ent, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-ent="${idx}">
              <div style="font-weight:600;font-size:13px;">${this._escapeHtml(ent.friendlyName || ent.entityId)}</div>
              <div class="mono muted">${this._escapeHtml(ent.entityId)}</div>
              <div class="muted" style="margin-top:3px;">${ent.mode === "passive" ? "Passive Sensor" : ent.mode === "direct" ? "Direct Phrase" : "Active Control"} · ${this._escapeHtml((ent.standaloneForms || []).join(", "))}</div>
            </button>`).join("")}
        </div>

        <div class="card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">${this._escapeHtml(active.friendlyName || active.entityId)}</div>
                <div class="mono muted">${this._escapeHtml(active.entityId)}</div>
              </div>
              <button class="btn btn-danger" id="delSelectedEntBtn">Remove</button>
            </div>
            <div class="grid2" style="margin-bottom:14px;">
              <div><label>Entity ID</label><input class="mono" value="${this._escapeHtml(active.entityId)}" data-ent-edit="${activeIdx}" data-field="entityId" /></div>
              <div>
                <label>Behavior Mode</label>
                <select data-ent-edit="${activeIdx}" data-field="mode">
                  <option value="active" ${active.mode !== "passive" && active.mode !== "direct" ? "selected" : ""}>Active Control (Verb + Entity)</option>
                  <option value="direct" ${active.mode === "direct" ? "selected" : ""}>Direct Full Phrase (Script / Sequence)</option>
                  <option value="passive" ${active.mode === "passive" ? "selected" : ""}>Passive Sensor (Direct reply with {state})</option>
                </select>
              </div>
              <div><label>Spoken Name ({spoken_label})</label><input value="${this._escapeHtml(active.spokenLabel || "")}" data-ent-edit="${activeIdx}" data-field="spokenLabel" /></div>
              <div>
                <label>${active.mode === "direct" ? "Full Spoken Command Phrases (comma-separated)" : "Inflected Aliases (comma-separated)"}</label>
                <input value="${this._escapeHtml((active.standaloneForms || []).join(", "))}" data-ent-edit="${activeIdx}" data-field="standaloneForms" placeholder="${active.mode === "direct" ? "e.g. vacuum kitchen, Küche saugen, uprac kuchyňu" : active.mode === "passive" ? "e.g. bedroom temperature, Temperatur im Schlafzimmer, teplota v spálni" : "e.g. bedroom lamp, Schlafzimmerlampe, spálňovú lampu"}" />
              </div>
            </div>
            ${active.mode === "passive" ? `
              <div>
                <label>Voice Assist Sensor Response (use {state} for real HA value)</label>
                <input value="${this._escapeHtml(active.passiveResponseTemplate || "")}" data-ent-edit="${activeIdx}" data-field="passiveResponseTemplate" placeholder="e.g. Bedroom temperature is {state}°C / Teplota je {state}°C" />
              </div>
            ` : active.mode === "direct" ? `
              <div class="grid2" style="margin-top:12px;">
                <div>
                  <label>Home Assistant Service to Call</label>
                  <input class="mono" value="${this._escapeHtml(active.directService || this._defaultDirectService((active.entityId || "").split(".")[0] || active.domain))}" data-ent-edit="${activeIdx}" data-field="directService" placeholder="script.turn_on" />
                </div>
                <div>
                  <label>Optional Voice Reply (leave empty for silent)</label>
                  <input value="${this._escapeHtml(active.customResponse || "")}" data-ent-edit="${activeIdx}" data-field="customResponse" placeholder="Leave empty for silent — or e.g. Done / Erledigt / Hotovo" />
                </div>
              </div>
            ` : `
              <div style="margin-top:12px;">
                <label style="margin-bottom:8px;">Custom Voice Assist Responses per Action (optional)</label>
                ${domainActions.map((act) => `
                  <div class="grid2" style="margin-bottom:8px;align-items:center;">
                    <div class="mono muted">${this._escapeHtml(act.service)}</div>
                    <input value="${this._escapeHtml((active.actionResponses && active.actionResponses[act.service]) || "")}" data-ent-edit="${activeIdx}" data-field="resp:${this._escapeHtml(act.service)}" placeholder="${this._escapeHtml(act.responseTemplate || "(Silent — no default reply)")}" />
                  </div>
                `).join("") || '<div class="muted">No commands configured for domain ' + this._escapeHtml(active.domain) + '. Click "+ Add Command".</div>'}
              </div>
            `}
          ` : '<div class="muted">Select an entity on the left or click "+ Add Entity".</div>'}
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
        <div class="muted">Create a spoken command first, choose <code>light</code> or <code>switch</code> turn on/off, and pick all target entities — no HA Groups needed.</div>
        <button class="btn" id="newGrpBtn">+ New Group Command</button>
      </div>

      <div class="split">
        <div class="card" style="padding:0;overflow:hidden;">
          ${groups.length === 0 ? '<div style="padding:24px;text-align:center;" class="muted">No group commands yet. Click "+ New Group Command" to control multiple lights or switches with one phrase.</div>' : groups.map((grp, idx) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-grp="${idx}">
              <div style="font-weight:600;font-size:13px;" data-grp-title="${idx}">${this._escapeHtml((grp.phrases && grp.phrases[0]) || grp.name || "Untitled Command")}</div>
              <div class="mono muted" style="margin-top:2px;">${this._escapeHtml(grp.service || "light.turn_off")} · <span data-grp-count="${idx}">${(grp.entityIds || []).length} ${(grp.entityIds || []).length === 1 ? "entity" : "entities"}</span></div>
            </button>`).join("")}
        </div>

        <div class="card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">Group Command Editor</div>
                <div class="muted">Remember to click "Save & Rebuild" in the top bar after editing.</div>
              </div>
              <button class="btn btn-danger" id="delSelectedGrpBtn">Remove</button>
            </div>

            <div style="margin-bottom:14px;">
              <label>Command Phrases (comma-separated spoken sentences)</label>
              <input value="${this._escapeHtml((active.phrases || []).join(", "))}" data-grp-edit="${activeIdx}" data-field="phrases" placeholder="e.g. turn off downstairs lights, Erdgeschoss aus, zhasni prízemie" />
            </div>

            <div class="grid2" style="margin-bottom:14px;">
              <div>
                <label>Action (Light / Switch)</label>
                <select data-grp-edit="${activeIdx}" data-field="service">
                  ${GROUP_COMMAND_SERVICES.map((item) => '<option value="' + item.service + '"' + (active.service === item.service ? " selected" : "") + ">" + this._escapeHtml(item.label) + "</option>").join("")}
                </select>
              </div>
              <div>
                <label>Optional Voice Reply (leave empty for silent)</label>
                <input value="${this._escapeHtml(active.responseTemplate || "")}" data-grp-edit="${activeIdx}" data-field="responseTemplate" placeholder="Leave empty for silent — or e.g. Done / Erledigt / Hotovo" />
              </div>
            </div>

            <div>
              <label>Target ${targetDomain === "switch" ? "Switch" : "Light"} Entities (<span id="grpSelectedCount">${(active.entityIds || []).length}</span> selected)</label>
              <div class="chip-list" id="grpSelectedChips"></div>
              <input id="grpEntitySearch" value="${this._escapeHtml(this._grpEntitySearch)}" placeholder="Filter live ${targetDomain}.* entities by name, entity_id, or area..." />
              <div class="sugg" id="grpEntityPickerBox" style="max-height:240px;"></div>
            </div>
          ` : '<div class="muted">Click "+ New Group Command" to create a command that controls multiple lights or switches at once.</div>'}
        </div>
      </div>
    `;
  }

  _renderCommandsTab(ws) {
    const domains = Object.keys(DOMAIN_SERVICES);
    const settings = ws.settings || {};
    return `
      <div class="domain-grid" style="margin-bottom:20px;">
        ${domains.map((dom) => {
          const acts = (ws.actions || []).filter((a) => (a.domains || []).includes(dom));
          return `<button class="domain-card" data-open-domain="${dom}">
            <div class="row" style="margin-bottom:8px;"><strong>${dom}</strong><span class="muted">Edit aliases</span></div>
            ${acts.length ? acts.map((a) => '<div style="font-size:12px;margin-bottom:4px;"><span class="mono" style="color:var(--primary-color,#0369a1);">' + this._escapeHtml(a.service) + '</span> → ' + this._escapeHtml((a.phrases || []).join(", ")) + "</div>").join("") : '<div class="muted">Click to assign command aliases</div>'}
          </button>`;
        }).join("")}
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">Starter Language Pack & System Replies</div>
        <div class="muted" style="margin-bottom:12px;">
          Detected Home Assistant Assist language: <strong>${this._escapeHtml(this._detectedLanguage.raw_code || "unknown")}</strong>
          ${this._detectedLanguage.source ? " (" + this._escapeHtml(this._detectedLanguage.source) + ")" : ""}.
          Loading a starter pack updates commands, filler words & system replies while keeping all your configured entities intact.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <select id="langPackSel" style="flex:1;min-width:220px;">
            ${(this._availableLanguages || []).map((lang) => '<option value="' + this._escapeHtml(lang.code) + '"' + (this._selectedLangPack === lang.code ? " selected" : "") + ">" + this._escapeHtml(lang.label) + "</option>").join("")}
          </select>
          <button class="btn btn-sec" id="applyLangPackBtn" ${this._saving ? "disabled" : ""}>Load Starter Language Pack</button>
        </div>

        <div style="font-weight:700;margin-bottom:12px;padding-top:12px;border-top:1px solid var(--divider-color,#e2e8f0);">Engine & Fallback Settings</div>
        <div class="grid2">
          <div>
            <label>Optional Fallback AI Conversation Agent (when unmatched locally)</label>
            <select data-setting="fallbackAgentId">
              <option value="">None (100% local only)</option>
              ${this._conversationAgents.map((id) => '<option value="' + this._escapeHtml(id) + '"' + (settings.fallbackAgentId === id ? " selected" : "") + ">" + this._escapeHtml(id) + "</option>").join("")}
            </select>
          </div>
          <div>
            <label>Ignored Polite / Filler Words (comma-separated)</label>
            <input value="${this._escapeHtml((settings.fillerWords || []).join(", "))}" data-setting="fillerWords" />
          </div>
          <div>
            <label>Unmatched Command Reply (spoken when no match & no AI fallback)</label>
            <input value="${this._escapeHtml(settings.unknownResponse || "")}" data-setting="unknownResponse" placeholder="Sorry, this command is not in my lexicon." />
          </div>
          <div>
            <label>Unavailable Sensor Reply (use {spoken_label})</label>
            <input value="${this._escapeHtml(settings.unavailableResponse || "")}" data-setting="unavailableResponse" placeholder="{spoken_label} is unavailable." />
          </div>
          <div>
            <label><input type="checkbox" style="width:auto;margin-right:6px;" ${settings.foldDiacritics !== false ? "checked" : ""} data-setting="foldDiacritics" /> Fold diacritics (accents/mäkčene)</label>
          </div>
          <div>
            <label><input type="checkbox" style="width:auto;margin-right:6px;" ${settings.enableFuzzyFallback !== false ? "checked" : ""} data-setting="enableFuzzyFallback" /> Enable local fuzzy matching for minor Whisper typos</label>
          </div>
        </div>
      </div>
    `;
  }

  _renderCombinationsTab() {
    return `
      <div class="row" style="margin-bottom:14px;">
        <div class="seg">
          <button class="${this._comboSubtab === "phrases" ? "active" : ""}" data-combo-tab="phrases">Generated Phrases (${this._combinations.total})</button>
          <button class="${this._comboSubtab === "yaml" ? "active" : ""}" data-combo-tab="yaml">Conversation Automations YAML</button>
        </div>
        ${this._comboSubtab === "yaml" ? '<button class="btn btn-sec" id="copyYamlBtn">Copy YAML</button>' : ""}
      </div>

      ${this._comboSubtab === "phrases" ? `
        <div class="card" style="padding:0;overflow:auto;">
          <table>
            <thead><tr><th>Spoken Phrase</th><th>Entity</th><th>Action</th><th>Voice Reply</th></tr></thead>
            <tbody>
              ${(this._combinations.phrases || []).map((p) => `<tr>
                <td><strong>${this._escapeHtml(p.phrase)}</strong></td>
                <td class="mono">${this._escapeHtml(p.entity_id)}</td>
                <td class="mono">${this._escapeHtml(p.service)}</td>
                <td>${p.response ? this._escapeHtml(p.response) : '<span class="muted">(silent — no reply)</span>'}</td>
              </tr>`).join("") || '<tr><td colspan="4" class="muted">No combinations generated yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="card">
          <div class="muted" style="margin-bottom:8px;">Automatically synced to <code>/config/lexi_assist_automations.yaml</code> on every Save.</div>
          <pre>${this._escapeHtml(this._combinations.automations_yaml || "")}</pre>
        </div>
      `}
    `;
  }

  _renderTesterTab() {
    const r = this._testResult;
    return `
      <div class="card">
        <label>Test any spoken command against your LIVE Home Assistant engine</label>
        <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
          <input id="testInput" style="flex:1;min-width:240px;" placeholder="e.g. turn on bedroom lamp / Licht an / zažni spálňovú lampu" value="${this._escapeHtml(this._testText)}" />
          <button class="btn btn-sec" id="runDryTestBtn">Dry-Run Match</button>
          <button class="btn" id="runRealTestBtn">Run on Real HA</button>
        </div>
        ${r ? `
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--divider-color,#e2e8f0);">
            <div class="row" style="margin-bottom:8px;">
              <strong>${r.matched ? "Matched (" + this._escapeHtml(r.match_type) + ")" : "No Local Match"}</strong>
              <span class="mono">${r.latency_ms} ms</span>
            </div>
            ${r.matched ? (r.rendered_speech ? '<div style="font-size:15px;margin-bottom:10px;">Piper Reply: <strong>"' + this._escapeHtml(r.rendered_speech) + '"</strong></div>' : '<div style="font-size:14px;margin-bottom:10px;" class="muted">Piper Reply: <strong>(Silent — no spoken reply)</strong></div>') : ""}
            <pre>${this._escapeHtml(JSON.stringify(r, null, 2))}</pre>
          </div>
        ` : ""}
      </div>
    `;
  }

  _renderCommandModal(ws) {
    const domains = Object.keys(DOMAIN_SERVICES);
    const services = DOMAIN_SERVICES[this._cmdDomain] || [];
    return `<div class="backdrop"><div class="modal">
      <div class="row" style="margin-bottom:14px;"><h2 style="margin:0;font-size:16px;">Add Command Aliases</h2><button class="btn btn-sec" id="closeModalBtn">Close</button></div>
      <div style="margin-bottom:14px;">
        <label>Entity Domain</label>
        <select id="cmdDomainSel">${domains.map((d) => '<option value="' + d + '"' + (d === this._cmdDomain ? " selected" : "") + ">" + d + "</option>").join("")}</select>
      </div>
      ${services.map((item) => {
        const existing = (ws.actions || []).find((a) => a.service === item.service && (a.domains || []).includes(this._cmdDomain));
        const replyVal = existing ? (existing.responseTemplate ?? "") : item.defaultReply;
        return `<div class="card" style="padding:12px;">
          <div style="font-weight:600;font-size:13px;margin-bottom:8px;">${item.label} <span class="mono muted">${item.service}</span></div>
          <div style="margin-bottom:8px;"><label>Spoken Aliases (comma-separated)</label><input data-cmd-svc="${item.service}" value="${this._escapeHtml((existing?.phrases || []).join(", "))}" placeholder="e.g. turn on, switch on, einschalten, zažni, zapni" /></div>
          <div><label>Default Voice Reply (leave empty for silent execution)</label><input data-cmd-reply="${item.service}" value="${this._escapeHtml(replyVal)}" placeholder="Leave empty for no spoken reply (silent)" /></div>
        </div>`;
      }).join("")}
      <div style="text-align:right;margin-top:12px;"><button class="btn" id="saveCmdModalBtn">Save Commands & Rebuild</button></div>
    </div></div>`;
  }

  _renderEntityModal(totalHaCount) {
    return `<div class="backdrop"><div class="modal">
      <div class="row" style="margin-bottom:14px;"><h2 style="margin:0;font-size:16px;">Add Home Assistant Entity</h2><button class="btn btn-sec" id="closeModalBtn">Close</button></div>
      <div style="margin-bottom:12px;">
        <label>Search your ${totalHaCount} live Home Assistant entities</label>
        <input id="entSearchInput" value="${this._escapeHtml(this._entSearch)}" placeholder="Start typing e.g. light.pc_lamp, script.vacuum_kitchen, sensor.bedroom..." />
        <div class="sugg" id="entSuggestionsBox"></div>
      </div>
      <div style="margin-bottom:12px;">
        <label>Mode</label>
        <select id="entModeSel">
          <option value="active" ${this._entMode === "active" ? "selected" : ""}>Active Control (Domain Verb + Entity Alias)</option>
          <option value="direct" ${this._entMode === "direct" ? "selected" : ""}>Direct Full Phrase (Script / Scene / Custom Command)</option>
          <option value="passive" ${this._entMode === "passive" ? "selected" : ""}>Passive Sensor (Direct spoken reply with {state})</option>
        </select>
      </div>
      <div id="entDirectSvcWrap" style="margin-bottom:12px;display:${this._entMode === "direct" ? "block" : "none"};">
        <label>Home Assistant Service to Call</label>
        <input id="entDirectSvcInput" class="mono" value="${this._escapeHtml(this._entDirectService)}" placeholder="script.turn_on" />
      </div>
      <div style="margin-bottom:12px;">
        <label id="entAliasLabel">${this._entMode === "direct" ? "Full Spoken Command Phrases (comma-separated, exact sentence)" : this._entMode === "passive" ? "Passive Trigger Phrases (comma-separated, no verb needed)" : "Inflected Spoken Aliases (comma-separated)"}</label>
        <input id="entAliasInput" value="${this._escapeHtml(this._entAliases)}" placeholder="${this._entMode === "direct" ? "e.g. vacuum kitchen, Küche saugen, uprac kuchyňu" : this._entMode === "passive" ? "e.g. bedroom temperature, Temperatur im Schlafzimmer, teplota v spálni" : "e.g. bedroom lamp, Schlafzimmerlampe, spálňovú lampu"}" />
      </div>
      <div style="margin-bottom:14px;">
        <label id="entRespLabel">${this._entMode === "passive" ? "Voice Assist Response (use {state} for live HA sensor value)" : "Optional Voice Reply (leave empty for silent execution)"}</label>
        <input id="entRespInput" value="${this._escapeHtml(this._entResponse)}" placeholder="${this._entMode === "passive" ? "e.g. Bedroom temperature is {state}°C / Teplota je {state}°C" : "Leave empty for silent — or e.g. Done / Erledigt / Hotovo"}" />
      </div>
      <div style="text-align:right;"><button class="btn" id="saveEntModalBtn">Save Entity & Rebuild</button></div>
    </div></div>`;
  }
}

customElements.define("lexi-assist-panel", LexiAssistPanel);
