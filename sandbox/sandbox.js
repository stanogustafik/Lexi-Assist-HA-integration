// LexiAssist sandbox: simulated Home Assistant (hass object + services) around the REAL panel and
// the REAL Python engine (lexicon_engine.py / language_presets.py running in Pyodide).
{
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/";
const WS_KEY = "lexi-sandbox-library-v2"; // 1.4: {meta, workspaces}
const WS_KEY_V1 = "lexi-sandbox-workspace-v1"; // <= 1.3: one workspace, read once
const ST_KEY = "lexi-sandbox-states-v1";
const VOICE_KEY = "lexi-sandbox-voice-lang";
let VOICE_LANG = (() => { try { return localStorage.getItem(VOICE_KEY) || "sk"; } catch { return "sk"; } })();
const PANEL_VERSION = "1.4.0b5";

const AREAS = {
  "light.obyvacka_strop": "Obývačka", "light.vianocna_retaz": "Obývačka", "climate.klima_obyvacka": "Obývačka",
  "media_player.televizor": "Obývačka", "switch.vianocny_stromcek": "Obývačka", "scene.filmovy_vecer": "Obývačka",
  "light.spalnova_lampa": "Spálňa", "cover.zaluzie_spalna": "Spálňa", "sensor.teplota_spalna": "Spálňa",
  "humidifier.zvlhcovac": "Spálňa", "light.kuchynska_linka": "Kuchyňa", "switch.kavovar": "Kuchyňa",
  "binary_sensor.okno_kuchyna": "Kuchyňa", "script.uprac_kuchynu": "Kuchyňa", "sensor.vlhkost_kupelna": "Kúpeľňa",
  "fan.ventilator_pracovna": "Pracovňa", "lock.vchodove_dvere": "Chodba", "vacuum.robot": "Chodba",
  "select.rezim_bojlera": "Kúpeľňa", "remote.android_tv": "Obývačka", "light.big_natasha_light": "Detská izba",
  "input_boolean.rezim_hosti": "Chodba",
};

const DEFAULT_STATES = () => ({
  "light.obyvacka_strop": ["on", { friendly_name: "Strop obývačka", brightness: 180, supported_color_modes: ["brightness"] }],
  "light.spalnova_lampa": ["off", { friendly_name: "Spálňová lampa", supported_color_modes: ["hs"] }],
  "light.vianocna_retaz": ["off", { friendly_name: "Vianočná reťaz (Govee)", effect_list: ["Rainbow", "Snow", "Twinkle", "Christmas", "Fire", "Breathe"], supported_color_modes: ["hs"] }],
  "light.kuchynska_linka": ["off", { friendly_name: "Kuchynská linka" }],
  "switch.vianocny_stromcek": ["off", { friendly_name: "Vianočný stromček" }],
  "switch.kavovar": ["off", { friendly_name: "Kávovar" }],
  "light.big_natasha_light": ["off", { friendly_name: "Svetlo u Natasi", supported_color_modes: ["brightness"] }],
  "remote.android_tv": ["on", { friendly_name: "Android TV", activity_list: ["YouTube", "Netflix"] }],
  "input_boolean.rezim_hosti": ["off", { friendly_name: "Režim hostí" }],
  "climate.klima_obyvacka": ["off", { friendly_name: "Klíma obývačka", hvac_modes: ["off", "cool", "heat", "auto", "dry", "fan_only"], preset_modes: ["eco", "comfort", "boost", "sleep"], preset_mode: "comfort", fan_modes: ["auto", "low", "medium", "high"], fan_mode: "auto", temperature: 22, current_temperature: 23.4, unit_of_measurement: "°C" }],
  "cover.zaluzie_spalna": ["open", { friendly_name: "Žalúzie spálňa", current_position: 100 }],
  "lock.vchodove_dvere": ["locked", { friendly_name: "Vchodové dvere" }],
  "media_player.televizor": ["off", { friendly_name: "Televízor", source_list: ["HDMI 1", "HDMI 2", "Netflix", "YouTube", "TV"], source: "TV", volume_level: 0.2 }],
  "fan.ventilator_pracovna": ["off", { friendly_name: "Ventilátor pracovňa", percentage: 0, preset_modes: ["normal", "sleep", "turbo"] }],
  "vacuum.robot": ["docked", { friendly_name: "Robotický vysávač", fan_speed_list: ["quiet", "standard", "turbo", "max"], fan_speed: "standard" }],
  "select.rezim_bojlera": ["Eco", { friendly_name: "Režim bojlera", options: ["Eco", "Komfort", "Dovolenka"] }],
  "humidifier.zvlhcovac": ["off", { friendly_name: "Zvlhčovač", available_modes: ["normal", "eco", "sleep", "boost"], mode: "normal", humidity: 45 }],
  "sensor.teplota_spalna": ["21.3", { friendly_name: "Teplota spálňa", unit_of_measurement: "°C" }],
  "sensor.teplota_vonku": ["3.8", { friendly_name: "Vonkajšia teplota", unit_of_measurement: "°C" }],
  "sensor.vlhkost_kupelna": ["58", { friendly_name: "Vlhkosť kúpeľňa", unit_of_measurement: "%" }],
  "binary_sensor.okno_kuchyna": ["off", { friendly_name: "Okno kuchyňa" }],
  "script.uprac_kuchynu": ["off", { friendly_name: "Uprac kuchyňu" }],
  "scene.filmovy_vecer": ["unknown", { friendly_name: "Filmový večer" }],
  "button.restart_routera": ["unknown", { friendly_name: "Reštart routera" }],
  "conversation.home_assistant": ["unknown", { friendly_name: "Home Assistant" }],
  "conversation.openai_conversation": ["unknown", { friendly_name: "OpenAI Conversation (simulácia)" }],
});

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- simulated states ----------
let raw = null;
try { raw = JSON.parse(store.get(ST_KEY) || "null"); } catch { raw = null; }
let states = {};
function loadStates(src) {
  states = {};
  for (const [id, [state, attributes]] of Object.entries(src)) {
    states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  }
}
loadStates(raw || DEFAULT_STATES());
function saveStates() {
  const out = {};
  for (const [id, s] of Object.entries(states)) out[id] = [s.state, s.attributes];
  store.set(ST_KEY, JSON.stringify(out));
}
function setState(id, state, attrs) {
  const old = states[id];
  if (!old) return;
  states = { ...states, [id]: { ...old, state: String(state), attributes: { ...old.attributes, ...(attrs || {}) }, last_changed: new Date().toISOString() } };
}

// ---------- simulated services ----------
const log = [];
function callService(domain, service, data = {}, target = {}) {
  const ids = [].concat(target.entity_id || data.entity_id || []);
  const d = { ...data }; delete d.entity_id;
  const notes = [];
  for (const id of ids) {
    const s = states[id];
    if (!s) { notes.push(id + ": neexistuje"); continue; }
    const dom = id.split(".")[0];
    const on = () => setState(id, "on");
    const off = () => setState(id, "off");
    switch (service) {
      case "turn_on": {
        if (dom === "script") { notes.push("skript spustený"); break; }
        if (dom === "scene") { notes.push("scéna aktivovaná"); break; }
        if (dom === "climate") { setState(id, s.attributes.hvac_modes?.includes("auto") ? "auto" : "heat"); break; }
        if (dom === "media_player") { setState(id, "on"); break; }
        const a = {};
        if (d.brightness_pct != null) a.brightness = Math.round(Number(d.brightness_pct) * 2.55);
        else if (d.brightness != null) a.brightness = Number(d.brightness);
        else if (dom === "light" && !s.attributes.brightness) a.brightness = 255;
        if (d.color_name) { a.color_name = d.color_name; a.effect = undefined; }
        if (d.effect) a.effect = d.effect;
        if (d.percentage != null) a.percentage = Number(d.percentage);
        else if (dom === "fan" && !s.attributes.percentage) a.percentage = 50;
        setState(id, "on", a);
        break;
      }
      case "turn_off": if (dom === "fan") setState(id, "off", { percentage: 0 }); else off(); break;
      case "toggle": (s.state === "on" ? off : on)(); break;
      case "press": notes.push("tlačidlo stlačené"); break;
      case "set_hvac_mode": setState(id, d.hvac_mode); break;
      case "set_temperature": setState(id, s.state === "off" ? (d.hvac_mode || "heat") : s.state, { temperature: Number(d.temperature) }); break;
      case "set_preset_mode": setState(id, dom === "fan" ? "on" : s.state, { preset_mode: d.preset_mode }); break;
      case "set_fan_mode": setState(id, s.state, { fan_mode: d.fan_mode }); break;
      case "open_cover": setState(id, "open", { current_position: 100 }); break;
      case "close_cover": setState(id, "closed", { current_position: 0 }); break;
      case "stop_cover": notes.push("zastavené"); break;
      case "set_cover_position": { const p = Number(d.position); setState(id, p > 0 ? "open" : "closed", { current_position: p }); break; }
      case "lock": setState(id, "locked"); break;
      case "unlock": setState(id, "unlocked"); break;
      case "open": setState(id, "open"); break;
      case "select_source": setState(id, "on", { source: d.source }); break;
      case "volume_set": setState(id, s.state, { volume_level: Number(d.volume_level) }); break;
      case "volume_up": setState(id, s.state, { volume_level: Math.min(1, (s.attributes.volume_level || 0) + 0.1) }); break;
      case "volume_down": setState(id, s.state, { volume_level: Math.max(0, (s.attributes.volume_level || 0) - 0.1) }); break;
      case "media_play": setState(id, "playing"); break;
      case "media_pause": setState(id, "paused"); break;
      case "media_stop": setState(id, "idle"); break;
      case "set_percentage": { const p = Number(d.percentage); setState(id, p > 0 ? "on" : "off", { percentage: p }); break; }
      case "start": setState(id, "cleaning"); break;
      case "pause": setState(id, "paused"); break;
      case "return_to_base": setState(id, "returning"); setTimeout(() => { setState(id, "docked"); refresh(); }, 2500); break;
      case "set_fan_speed": setState(id, s.state, { fan_speed: d.fan_speed }); break;
      case "select_option": setState(id, d.option); break;
      case "set_mode": setState(id, "on", { mode: d.mode }); break;
      case "set_humidity": setState(id, s.state, { humidity: Number(d.humidity) }); break;
      case "set_value": setState(id, d.value); break;
      case "send_command": notes.push("príkaz ovládača: " + [].concat(d.command || []).join(", ")); break;
      default: notes.push("služba sa v sandboxe nesimuluje (stav bez zmeny)");
    }
  }
  log.unshift({ t: new Date(), call: domain + "." + service, ids, data: d, notes });
  if (log.length > 40) log.pop();
  saveStates();
  refresh();
}

// ---------- Python engine ----------
const engineStatus = $("#engine-status");
let py = null;
const ready = (async () => {
  const t0 = performance.now();
  py = await loadPyodide({ indexURL: PYODIDE });
  engineStatus.textContent = "Engine: načítavam súbory integrácie…";
  py.FS.mkdirTree("/lexi/lexi_assist");
  py.FS.mkdirTree("/lexi/homeassistant");
  py.FS.writeFile("/lexi/homeassistant/__init__.py", "");
  py.FS.writeFile("/lexi/homeassistant/core.py", "class HomeAssistant:\n    pass\n");
  py.FS.writeFile("/lexi/lexi_assist/__init__.py", "");
  const files = ["lexicon_engine.py", "dictionaries.py", "learning.py", "language_presets.py", "language_presets.json", "lexicon_seed.json", "bridge.py"];
  await Promise.all(files.map(async (f) => {
    const r = await fetch("py/" + f);
    if (!r.ok) throw new Error(f + ": HTTP " + r.status);
    py.FS.writeFile((f === "bridge.py" ? "/lexi/" : "/lexi/lexi_assist/") + f, await r.text());
  }));
  py.runPython("import sys\nsys.path.insert(0, '/lexi')\nimport bridge");
  const bridge = py.pyimport("bridge");
  const ws = bridge.init(store.get(WS_KEY) || store.get(WS_KEY_V1) || "", VOICE_LANG);
  store.set(WS_KEY, ws);
  engineStatus.textContent = `Engine: Python pripravený (${Math.round(performance.now() - t0)} ms)`;
  engineStatus.classList.add("ok");
  return bridge;
})().catch((err) => {
  engineStatus.textContent = "Engine sa nepodarilo načítať: " + err.message;
  engineStatus.classList.add("err");
  throw err;
});

function wsContext() {
  const ha = Object.values(states).sort((a, b) => a.entity_id.localeCompare(b.entity_id)).map((s) => ({
    entity_id: s.entity_id, domain: s.entity_id.split(".")[0],
    friendly_name: s.attributes.friendly_name || s.entity_id, state: s.state,
    unit: s.attributes.unit_of_measurement || "", area: AREAS[s.entity_id] || "",
  }));
  return {
    ha_entities: ha,
    conversation_agents: ha.filter((e) => e.domain === "conversation").map((e) => e.entity_id),
    detected_language: { preset_code: VOICE_LANG, raw_code: VOICE_LANG, base_code: VOICE_LANG, source: "sandbox" },
    states: Object.fromEntries(Object.entries(states).map(([k, v]) => [k, v.state])),
  };
}

async function callWS(msg) {
  const bridge = await ready;
  const res = JSON.parse(bridge.handle(JSON.stringify(msg), JSON.stringify(wsContext())));
  if (res._persist) { store.set(WS_KEY, JSON.stringify(res._persist)); delete res._persist; }
  if (res._execute) {
    for (const sc of res.service_calls && res.service_calls.length ? res.service_calls : [res.service_call]) {
      callService(sc.domain, sc.service, sc.data || {}, sc.target || {});
    }
    res.executed = true;
    delete res._execute;
  }
  return res;
}

// ---------- hass object & panel ----------
// Load the panel exactly like Home Assistant's ha-panel-custom does (frontend 2026.1):
// <script type="module"> → on "load" createElement + plain property assignment, WITHOUT
// waiting for customElements.whenDefined. Keeps the sandbox faithful to real HA.
await new Promise((resolve, reject) => {
  const sc = document.createElement("script");
  sc.type = "module"; sc.async = true;
  sc.onload = resolve; sc.onerror = () => reject(new Error("Panel module failed to load"));
  sc.src = "lexi-assist-panel.js?v=" + PANEL_VERSION;
  document.body.appendChild(sc);
});
let uiLang = "sk";
const panel = document.createElement("lexi-assist-panel");
function makeHass() {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    states, language: uiLang, locale: { language: uiLang },
    themes: { darkMode: dark }, selectedTheme: null,
    user: { id: "sandbox", name: "Tester", is_admin: true },
    config: { version: "sandbox", language: uiLang },
    callWS, callService: async (d, s, data, target) => callService(d, s, data, target),
    connection: { subscribeEvents: async () => () => {}, subscribeMessage: async () => () => {} },
  };
}
function setProps(el, props) {
  if ("setProperties" in el) el.setProperties(props);
  else Object.keys(props).forEach((k) => { el[k] = props[k]; });
}
function refresh() {
  setProps(panel, { hass: makeHass() });
  renderDevices();
}
setProps(panel, { panel: { config: {} }, hass: makeHass(), narrow: innerWidth < 870, route: { prefix: "/lexi-assist", path: "" } });
$("#panel-host").appendChild(panel);
addEventListener("resize", () => setProps(panel, { narrow: innerWidth < 870 }));

// ---------- device board ----------
const TOGGLE = new Set(["light", "switch", "fan", "humidifier", "media_player"]);
function detail(s) {
  const a = s.attributes, out = [];
  if (a.brightness != null && s.state === "on") out.push(Math.round(a.brightness / 2.55) + " %");
  if (a.color_name && s.state === "on") out.push("farba " + a.color_name);
  if (a.effect && s.state === "on") out.push("efekt " + a.effect);
  if (a.temperature != null) out.push("cieľ " + a.temperature + " °C");
  if (a.preset_mode && s.entity_id.startsWith("climate")) out.push(a.preset_mode);
  if (a.fan_mode) out.push("vent. " + a.fan_mode);
  if (a.current_position != null) out.push(a.current_position + " %");
  if (a.source && s.state !== "off") out.push(a.source);
  if (a.volume_level != null && s.state !== "off") out.push("hlas. " + Math.round(a.volume_level * 100) + " %");
  if (a.percentage) out.push(a.percentage + " %");
  if (a.fan_speed) out.push(a.fan_speed);
  if (a.mode && s.state === "on") out.push(a.mode);
  if (a.humidity != null) out.push("vlhkosť " + a.humidity + " %");
  return out.join(" · ");
}
function renderDevices() {
  const list = Object.values(states).filter((s) => !s.entity_id.startsWith("conversation."));
  $("#devices").innerHTML = list.map((s) => {
    const dom = s.entity_id.split(".")[0];
    const active = ["on", "open", "unlocked", "cleaning", "playing", "heat", "cool", "auto", "dry", "fan_only"].includes(s.state);
    const unit = s.attributes.unit_of_measurement && !dom.startsWith("climate") ? " " + s.attributes.unit_of_measurement : "";
    const btn = TOGGLE.has(dom) ? `<button class="tg" data-id="${esc(s.entity_id)}" aria-label="Prepnúť ${esc(s.attributes.friendly_name)}">${s.state === "on" ? "Vyp." : "Zap."}</button>` : "";
    const tools = `<span class="dev-tools"><button class="dv" data-ren="${esc(s.entity_id)}" title="Premenovať entity_id (ako v Nastaveniach HA)" aria-label="Premenovať ${esc(s.entity_id)}">✎</button><button class="dv" data-del="${esc(s.entity_id)}" title="Odstrániť z Home Assistant" aria-label="Odstrániť ${esc(s.entity_id)}">🗑</button></span>`;
    return `<li class="${active ? "on" : ""}"><div><b>${esc(s.attributes.friendly_name)}</b><code>${esc(s.entity_id)}</code>${detail(s) ? `<small>${esc(detail(s))}</small>` : ""}${tools}</div><span class="st">${esc(s.state)}${esc(unit)}</span>${btn}</li>`;
  }).join("");
  $("#log").innerHTML = log.length ? log.map((l) => `<li><time>${l.t.toLocaleTimeString("sk")}</time> <code>${esc(l.call)}</code> → ${esc(l.ids.join(", ") || "—")}${Object.keys(l.data).length ? ` <small>${esc(JSON.stringify(l.data))}</small>` : ""}${l.notes.length ? `<small class="note">${esc(l.notes.join("; "))}</small>` : ""}</li>`).join("") : `<li class="empty">Zatiaľ žiadne volania služieb. Skús napríklad „zažni spálňovú lampu“ v Assist okne nižšie (najprv pridaj entitu v paneli).</li>`;
}
$("#devices").addEventListener("click", async (e) => {
  const ren = e.target.closest("[data-ren]");
  if (ren) {
    // 1.4.0b4: simulate renaming / removing an entity in Home Assistant
    const old = ren.dataset.ren;
    const nu = (prompt("Nové entity_id (ako pri premenovaní v Nastaveniach Home Assistant):", old) || "").trim().toLowerCase();
    if (!nu || nu === old || !/^[a-z_]+\.[a-z0-9_]+$/.test(nu) || states[nu]) return;
    const next = {};
    for (const [k, v] of Object.entries(states)) next[k === old ? nu : k] = k === old ? { ...v, entity_id: nu } : v;
    states = next; saveStates();
    if (AREAS[old]) AREAS[nu] = AREAS[old];
    await callWS({ type: "sandbox/entity_renamed", old, new: nu });
    refresh();
    return;
  }
  const del = e.target.closest("[data-del]");
  if (del) {
    const id = del.dataset.del;
    if (!confirm("Odstrániť " + id + " z (simulovaného) Home Assistant?")) return;
    const next = { ...states }; delete next[id]; states = next; saveStates();
    refresh();
    return;
  }
  const b = e.target.closest(".tg"); if (!b) return;
  const id = b.dataset.id;
  callService(id.split(".")[0], "toggle", {}, { entity_id: id });
});
renderDevices();

// ---------- simulated Assist (mirrors conversation.py) ----------
const chat = $("#chat");
function say(who, text, meta) {
  chat.insertAdjacentHTML("beforeend", `<li class="${who}"><span>${esc(text)}</span>${meta ? `<small>${esc(meta)}</small>` : ""}</li>`);
  chat.scrollTop = chat.scrollHeight;
}
$("#assist").addEventListener("submit", async (e) => {
  e.preventDefault();
  const inp = $("#assist-text"); const text = inp.value.trim(); if (!text) return;
  inp.value = ""; say("me", text);
  try {
    const r = await callWS({ type: "sandbox/assist", text, language: VOICE_LANG, device_id: "sandbox_speaker" });
    const where = r.dictionary_name ? " · 📖 " + r.dictionary_name : "";
    if (r.matched) {
      const live = r.live_entity_state;
      let speech = r.rendered_speech || "";
      if (r.entry.intent_type === "query" && live === "unavailable") speech = r.entry.spoken_label + " nie je dostupné.";
      say("bot", speech.trim() || "(tichá odpoveď)", `${r.match_type} · ${r.confidence} · ${r.latency_ms} ms${where}`);
    } else if (r.learned) {
      say("bot", r.speech, "🎓 režim učenia" + where);
    } else if (r.ai_calls && r.ai_calls.length) {
      // Simulated AI agent: carries out what it understood (slowly, like a real one).
      await new Promise((ok) => setTimeout(ok, 900));
      for (const c of r.ai_calls) { const [d, sv] = c.service.split("."); callService(d, sv, {}, { entity_id: c.entity_ids }); }
      say("bot", "(Simulácia AI) Hotovo: " + r.ai_calls.map((c) => c.service + " → " + c.entity_ids.join(", ")).join("; "), "AI agent · ~900 ms · zapísané do ✨ Naučené");
    } else if (r._settings.fallbackAgentId && r.ai_calls) {
      say("bot", "(Simulácia AI) Toto znie ako otázka, AI by na ňu odpovedala.", "AI agent · otázka");
    } else if (r._settings.fallbackAgentId) {
      say("bot", (r.no_dictionary ? "(Simulácia) Pre jazyk " + VOICE_LANG.toUpperCase() + " nie je aktívny žiadny slovník" : "(Simulácia) Lexikón nenašiel zhodu") + " – otázka by išla AI agentovi " + r._settings.fallbackAgentId + ".", "fallback" + where);
    } else if (r.no_dictionary) {
      say("bot", "Pre jazyk " + VOICE_LANG.toUpperCase() + " nie je aktívny žiadny slovník a nie je nastavený AI agent.", "bez slovníka");
    } else {
      say("bot", r._settings.unknownResponse || "Prepáč, tento príkaz nemám v slovníku.", "bez zhody");
    }
  } catch (err) { say("bot", "Chyba: " + (err.message || err)); }
});

$("#reset").addEventListener("click", () => {
  const dlg = $("#confirm"); dlg.hidden = false;
});
$("#confirm-no").addEventListener("click", () => { $("#confirm").hidden = true; });
$("#confirm-yes").addEventListener("click", () => {
  store.del(WS_KEY); store.del(WS_KEY_V1); store.del(ST_KEY); location.reload();
});
$("#ui-lang").addEventListener("change", (e) => { uiLang = e.target.value; refresh(); });
const voiceSel = $("#voice-lang");
if (voiceSel) {
  voiceSel.value = VOICE_LANG;
  // Simulates changing Home Assistant's Assist language (e.g. SK -> CS): the panel reloads it.
  voiceSel.addEventListener("change", (e) => {
    VOICE_LANG = e.target.value;
    try { localStorage.setItem(VOICE_KEY, VOICE_LANG); } catch {}
    if (panel && panel._loadWorkspace) panel._loadWorkspace();
  });
}
}
