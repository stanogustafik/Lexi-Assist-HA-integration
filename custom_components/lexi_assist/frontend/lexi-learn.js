/**
 * LexiAssist 1.4.0b5 – "✨ Learned" tab: learning mode and the queue of sentences to learn.
 * Installed onto the panel class by lexi-assist-panel.js (methods use the panel's helpers).
 */

const POLL_MS = 3000;
const GROUPABLE = ["turn_on", "turn_off", "toggle"];

let H = null; // helpers from the panel: { foldText, searchWords, tokenScore, groupAction }

const words = (text) => String(text || "").split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%°]+$/gu, "")).filter(Boolean);
const now = () => Date.now() / 1000;

/** Longest run of `needle` tokens inside `hay` tokens: index or -1. */
function findRun(hay, needle) {
  if (!needle.length || needle.length > hay.length) return -1;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) { ok = false; break; }
    if (ok) return i;
  }
  return -1;
}

/** Score of a live entity for the spoken name: lenient (short words like "v", "na" may miss). */
function learnScore(query, fields) {
  const tokens = H.searchWords(query).filter((t) => t.length > 2);
  if (!tokens.length) return 0;
  const prepared = fields.map(([text, weight]) => [H.searchWords(text), weight]);
  let total = 0;
  let hits = 0;
  for (const t of tokens) {
    let best = 0;
    for (const [ws, weight] of prepared) best = Math.max(best, H.tokenScore(t, ws) * weight);
    if (best) hits++;
    total += best;
  }
  return hits ? total * (hits / tokens.length) : 0;
}

const methods = {
  _learnState() {
    if (!this._learn) {
      let minutes = 30;
      let device = "";
      try {
        const saved = JSON.parse(window.localStorage.getItem("lexi_assist_learn_ui") || "{}");
        minutes = Number(saved.minutes) || 30;
        device = saved.device || "";
      } catch {}
      this._learn = { seq: null, items: [], mode: {}, stats: {}, satellites: [], never_count: 0, filter: "open", sel: null, edit: {}, minutes, device, ticks: 0, loaded: false };
    }
    return this._learn;
  },

  /** Poll the queue: often while the tab is open or the learning mode is on, rarely otherwise. */
  _learnStartPolling() {
    if (this._learnTimer) return;
    this._learnTimer = setInterval(() => {
      const L = this._learnState();
      L.ticks++;
      if (!this.isConnected || !this._hass) return;
      if (this._tab === "learn" || L.mode.enabled || L.ticks % 10 === 0) this._learnRefresh();
    }, POLL_MS);
    this._learnRefresh();
  },

  async _learnRefresh(force = false) {
    if (!this._hass || this._learnBusy) return;
    const L = this._learnState();
    this._learnBusy = true;
    try {
      const msg = { type: "lexi_assist/learn", action: "list" };
      if (!force && L.seq !== null) msg.since = L.seq;
      const res = await this._hass.callWS(msg);
      const modeChanged = JSON.stringify(res.mode) !== JSON.stringify(L.mode);
      if (res.unchanged) {
        L.mode = res.mode;
        // Only the countdown moved: update it in place, no full redraw.
        const el = this.shadowRoot && this.shadowRoot.getElementById("learnRemaining");
        if (el && L.mode.enabled) el.textContent = String(Math.max(1, Math.ceil(L.mode.remaining_s / 60)));
        if (modeChanged && !L.mode.enabled) this._learnRerender();
        return;
      }
      this._learnApplyPayload(res);
      this._learnRerender();
    } catch (err) {
      /* integration not reachable for a moment: the next poll tries again */
    } finally {
      this._learnBusy = false;
    }
  },

  _learnApplyPayload(res) {
    const L = this._learnState();
    L.seq = res.seq;
    L.items = res.items || [];
    L.mode = res.mode || {};
    L.stats = res.stats || {};
    L.never_count = res.never_count || 0;
    if (res.satellites) L.satellites = res.satellites;
    L.loaded = true;
  },

  /** Redraw unless the user is typing in the learning form (then after they leave the field). */
  _learnRerender() {
    const act = this.shadowRoot && this.shadowRoot.activeElement;
    if (this._tab === "learn" && act && act.closest && act.closest(".learn-detail") && act.tagName === "INPUT") {
      if (!act._learnDefer) {
        act._learnDefer = true;
        act.addEventListener("blur", () => setTimeout(() => this._render(), 0), { once: true });
      }
      return;
    }
    this._render();
  },

  async _learnCall(payload) {
    const res = await this._hass.callWS({ type: "lexi_assist/learn", ...payload });
    this._learnApplyPayload(res);
    return res;
  },

  _learnOpenCount() {
    return (this._learnState().items || []).filter((it) => it.status === "open").length;
  },

  // ---------- understanding a sentence ----------
  /** Verb, matching commands and the rest (the device name) of a sentence, using the dictionary. */
  _learnParse(item, ws) {
    const settings = (ws && ws.settings) || {};
    const orig = words(item.text);
    const folded = orig.map((w) => H.foldText(w));
    const fillers = (settings.fillerWords || []).map((f) => words(f).map((w) => H.foldText(w))).filter((f) => f.length);
    // The longest command phrase found anywhere in the sentence.
    let best = null;
    for (const a of ws.actions || []) {
      if (a.enabled === false) continue;
      for (const p of a.phrases || []) {
        const pw = words(p).map((w) => H.foldText(w));
        const at = findRun(folded, pw);
        if (at < 0) continue;
        const better = !best || pw.length > best.len || (pw.length === best.len && at < best.at);
        if (better) best = { at, len: pw.length, key: pw.join(" "), actions: [] };
      }
    }
    if (best) {
      best.actions = (ws.actions || []).filter(
        (a) => a.enabled !== false && (a.phrases || []).some((p) => words(p).map((w) => H.foldText(w)).join(" ") === best.key)
      );
    }
    let rest = orig.map((w, i) => ({ w, f: folded[i] }));
    let verb = "";
    if (best) {
      verb = orig.slice(best.at, best.at + best.len).join(" ");
      rest = rest.filter((_, i) => i < best.at || i >= best.at + best.len);
    }
    // Polite / filler words at either end are not part of the name.
    const strip = (arr) => {
      let changed = true;
      while (changed && arr.length) {
        changed = false;
        for (const f of fillers) {
          if (arr.length >= f.length && f.every((w, j) => arr[j].f === w)) { arr = arr.slice(f.length); changed = true; }
          if (arr.length >= f.length && f.every((w, j) => arr[arr.length - f.length + j].f === w)) { arr = arr.slice(0, arr.length - f.length); changed = true; }
        }
      }
      return arr;
    };
    rest = strip(rest);
    const alias = rest.map((x) => x.w).join(" ");
    let guessVerb = "";
    let guessAlias = alias;
    if (!best && rest.length > 1) {
      // Unknown verb: most languages say the command word first ("nahoď lampu").
      guessVerb = rest[0].w;
      guessAlias = strip(rest.slice(1)).map((x) => x.w).join(" ");
    }
    const domains = best ? [...new Set(best.actions.flatMap((a) => a.domains || []))] : null;
    return {
      verb, actions: best ? best.actions : [], domains, alias, guessVerb, guessAlias,
      sentence: strip(orig.map((w, i) => ({ w, f: folded[i] }))).map((x) => x.w).join(" "),
    };
  },

  /** Entities to choose from: what the AI controlled first, then the best name matches. */
  _learnCandidates(item, parsed, query) {
    const live = this._getLiveEntities();
    const byId = new Map(live.map((e) => [e.entity_id, e]));
    const inDict = new Set(((this._workspace && this._workspace.entities) || []).map((e) => String(e.entityId || "").toLowerCase()));
    const aliases = this._lexiconAliases();
    const out = [];
    const push = (e, why) => {
      if (e && !out.some((x) => x.e.entity_id === e.entity_id)) out.push({ e, why, inDict: inDict.has(e.entity_id) });
    };
    for (const c of item.calls || []) for (const id of c.entity_ids || []) push(byId.get(id) || { entity_id: id, domain: id.split(".")[0], friendly_name: id, area: "" }, "ai");
    const text = query !== undefined ? query : parsed.alias || parsed.guessAlias || item.text;
    const rank = (domains) =>
      live
        .filter((e) => !domains || domains.includes(e.domain))
        .map((e) => ({
          e,
          s: learnScore(text, [
            [e.friendly_name, 3],
            [(e.aliases || []).join(" "), 3],
            [aliases.get(e.entity_id) || "", 2.5],
            [e.area, 1.5],
            [e.entity_id, 1],
          ]) * (inDict.has(e.entity_id) ? 1.15 : 1),
        }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 8);
    let ranked = rank(query !== undefined ? null : parsed.domains);
    if (!ranked.length && parsed.domains && query === undefined) ranked = rank(null);
    ranked.forEach((x) => push(x.e, "name"));
    return out.slice(0, 8);
  },

  /** Commands of the dictionary that can act on a domain (for the Action select). */
  _learnActionsFor(domain) {
    return ((this._workspace && this._workspace.actions) || []).filter(
      (a) => a.enabled !== false && (a.domains || []).includes(domain) && (a.phrases || []).length
    );
  },

  _learnEdit(item) {
    const L = this._learnState();
    if (!L.edit[item.id]) {
      const ws = this._workspace || {};
      const parsed = this._learnParse(item, ws);
      const cands = this._learnCandidates(item, parsed);
      const aiIds = [...new Set((item.calls || []).flatMap((c) => c.entity_ids || []))];
      const aiService = ((item.calls || [])[0] || {}).service || "";
      const groupable = aiIds.length > 1 && (item.calls || []).every((c) => GROUPABLE.includes(String(c.service).split(".")[1]));
      L.edit[item.id] = {
        parsed,
        entityId: (cands[0] && cands[0].e.entity_id) || "",
        alias: parsed.verb ? parsed.alias : parsed.guessAlias,
        verb: parsed.verb || parsed.guessVerb,
        actionId: "",
        aiService,
        newService: "",
        group: groupable,
        groupable,
        groupIds: aiIds,
        query: undefined,
      };
    }
    return L.edit[item.id];
  },

  /** The command that will be used for the chosen entity. */
  _learnPickAction(ed, domain) {
    const list = this._learnActionsFor(domain);
    if (ed.actionId) {
      const a = list.find((x) => x.id === ed.actionId);
      if (a) return a;
    }
    const fromVerb = ed.parsed.actions.find((a) => (a.domains || []).includes(domain));
    if (fromVerb) return fromVerb;
    if (ed.aiService) {
      const a = list.find((x) => x.service === ed.aiService);
      if (a) return a;
    }
    return list[0] || null;
  },

  /** Services offered for a brand-new command (the dictionary has none for this domain yet). */
  _learnNewServices(ed, domain) {
    const list = [ed.aiService && ed.aiService.startsWith(domain + ".") ? ed.aiService : "", domain + ".turn_on", domain + ".turn_off", domain + ".toggle"];
    return [...new Set(list.filter(Boolean))];
  },

  _learnNewService(ed, domain) {
    const list = this._learnNewServices(ed, domain);
    return list.includes(ed.newService) ? ed.newService : list[0];
  },

  _learnEntityMode(domain) {
    if (domain === "sensor" || domain === "binary_sensor") return "passive";
    return this._isDirectDefaultDomain(domain) ? "direct" : "active";
  },

  // ---------- rendering ----------
  _renderLearnTab() {
    const L = this._learnState();
    const t = (k, v) => this._escapeHtml(this._t(k, v));
    const items = L.items || [];
    const groups = {
      open: items.filter((it) => it.status === "open"),
      ignored: items.filter((it) => it.status === "ignored"),
      added: items.filter((it) => it.status === "added"),
      question: items.filter((it) => it.status === "question"),
    };
    const list = groups[L.filter] || groups.open;
    if (!list.some((it) => it.id === L.sel)) L.sel = list.length ? list[0].id : null;
    const sel = list.find((it) => it.id === L.sel) || null;
    const s = L.stats || {};
    const total = (s.local || 0) + (s.ai || 0) + (s.miss || 0);
    const pct = total ? Math.round(((s.local || 0) * 100) / total) : 0;
    const srcLabel = (src) => t(src === "learn" ? "learn.src_learn" : src === "ai" ? "learn.src_ai" : "learn.src_miss");
    const ago = (ts) => {
      const d = new Date((ts || 0) * 1000);
      return d.toLocaleString(this._uiLang || undefined, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
    };
    return `
      ${this._renderLearnMode()}
      <div class="row toolbar" style="margin-top:12px;">
        <div class="seg">
          ${[["open", "learn.filter_open"], ["ignored", "learn.filter_ignored"], ["added", "learn.filter_added"], ["question", "learn.filter_questions"]].map(([f, k]) => `<button class="${L.filter === f ? "active" : ""}" data-learn-filter="${f}">${t(k)} (${groups[f].length})</button>`).join("")}
        </div>
        <div class="muted" id="learnStats">${total || s.learn ? t("learn.stats", { local: s.local || 0, ai: s.ai || 0, learn: s.learn || 0, miss: s.miss || 0, pct }) : t("learn.stats_none")}${s.added ? " · " + t("learn.stats_added", { n: s.added }) : ""}</div>
      </div>
      <div class="split">
        <div class="card list-card">
          ${list.length ? list.map((it) => `
            <button class="list-btn ${it.id === L.sel ? "active" : ""}" data-learn-sel="${this._escapeHtml(it.id)}">
              <div style="font-weight:600;font-size:13px;">„${this._escapeHtml(it.text)}“${it.count > 1 ? ` <span class="badge">${t("learn.times", { n: it.count })}</span>` : ""}</div>
              <div class="muted" style="margin-top:3px;">${srcLabel(it.source)} · ${this._escapeHtml(ago(it.last))}${it.status === "added" && it.added ? " · ✓ " + this._escapeHtml(it.added.entity_id || "") : ""}</div>
            </button>`).join("") : `<div style="padding:24px;text-align:center;" class="muted">${t(L.filter === "open" ? "learn.empty_open" : "learn.empty_other")}</div>`}
          ${L.filter === "question" && list.length ? `<div class="muted" style="padding:10px 14px;">${t("learn.question_hint")}</div>` : ""}
          ${L.filter === "added" && list.length ? `<div style="padding:10px 14px;"><button class="btn btn-sec btn-xs" id="learnClearAdded">${t("learn.clear_added")}</button></div>` : ""}
          ${L.never_count && L.filter === "ignored" ? `<div class="muted" style="padding:10px 14px;">${t("learn.never_count", { n: L.never_count })} <button class="btn btn-sec btn-xs" id="learnForgetNever">${t("learn.forget_never")}</button></div>` : ""}
        </div>
        <div class="card editor-card learn-detail">
          ${sel ? this._renderLearnItem(sel) : `<div class="muted">${t("learn.pick")}</div>`}
        </div>
      </div>`;
  },

  _renderLearnMode() {
    const L = this._learnState();
    const t = (k, v) => this._escapeHtml(this._t(k, v));
    const m = L.mode || {};
    if (m.enabled) {
      const dev = m.device_id ? m.device_name || m.device_id : this._t("learn.mode_all");
      return `<div class="card learn-mode on">
        <div class="row">
          <div><div style="font-weight:700;">🎓 ${t("learn.mode_on_title")}</div>
            <div class="muted">${t("learn.mode_on_text", { device: dev })} <span>${t("learn.mode_left_pre")}</span> <strong id="learnRemaining">${Math.max(1, Math.ceil((m.remaining_s || 0) / 60))}</strong> min</div></div>
          <button class="btn btn-danger-solid btn-sm" id="learnModeOff">${t("learn.mode_off_btn")}</button>
        </div>
      </div>`;
    }
    const sats = L.satellites || [];
    return `<div class="card learn-mode">
      <div class="row" style="align-items:flex-start;">
        <div style="flex:1;min-width:260px;"><div style="font-weight:700;">🎓 ${t("learn.mode_title")}</div><div class="muted" style="margin-top:4px;">${t("learn.mode_hint")}</div></div>
        <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">
          <div><label for="learnDevice">${t("learn.mode_device")}</label>
            <select id="learnDevice" style="width:auto;min-width:160px;">
              <option value="">${t("learn.mode_all")}</option>
              ${sats.map((d) => `<option value="${this._escapeHtml(d.device_id)}" ${d.device_id === L.device ? "selected" : ""}>${this._escapeHtml(d.name)}</option>`).join("")}
            </select></div>
          <div><label for="learnMinutes">${t("learn.mode_minutes")}</label>
            <select id="learnMinutes" style="width:auto;">${[15, 30, 60, 120].map((n) => `<option value="${n}" ${n === L.minutes ? "selected" : ""}>${n} min</option>`).join("")}</select></div>
          <button class="btn" id="learnModeOn">${t("learn.mode_on_btn")}</button>
        </div>
      </div>
    </div>`;
  },

  _renderLearnItem(item) {
    const t = (k, v) => this._escapeHtml(this._t(k, v));
    const ed = this._learnEdit(item);
    const L = this._learnState();
    const dictId = item.dictionary_id || "";
    const head = `<div style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
        <div class="muted">${t("learn.said")}</div>
        <div style="font-size:18px;font-weight:700;margin-top:2px;">„${this._escapeHtml(item.text)}“</div>
        ${(item.calls || []).length ? `<div class="muted" style="margin-top:6px;">🤖 ${t("learn.ai_did", { calls: item.calls.map((c) => c.service + " → " + c.entity_ids.join(", ")).join("; ") })}</div>` : ""}
      </div>`;
    const actions = `<div class="row" style="margin-top:16px;justify-content:flex-end;gap:8px;">
        ${item.status === "open"
          ? `<button class="btn btn-sec btn-sm" data-learn-res="ignore">${t("learn.skip")}</button><button class="btn btn-sec btn-sm" data-learn-res="never">${t("learn.never")}</button>`
          : `<button class="btn btn-sec btn-sm" data-learn-res="reopen">${t("learn.reopen")}</button><button class="btn btn-sec btn-sm" data-learn-res="delete">${t("learn.delete")}</button>`}
        ${item.status !== "added" ? `<button class="btn" id="learnAddBtn">${t("learn.add")}</button>` : ""}
      </div>`;
    if (item.status === "added" && item.added) {
      return head + `<div class="slot-box notice-ok">${t("learn.added_info", { entity: item.added.entity_id || "", alias: item.added.alias || "" })}</div>` + actions;
    }
    if (dictId && this._editingId && dictId !== this._editingId) {
      const d = this._dictInfo(dictId);
      if (d) {
        return head + `<div class="slot-box" style="border-color:#d97706;">${t("learn.other_dict", { name: d.name })} <button class="btn btn-sm" data-learn-open-dict="${this._escapeHtml(dictId)}">${t("learn.open_dict")}</button></div>` + actions.replace(/<button class="btn" id="learnAddBtn">[^<]*<\/button>/, "");
      }
    }
    const cands = this._learnCandidates(item, ed.parsed, ed.query);
    if (ed.entityId && !cands.some((c) => c.e.entity_id === ed.entityId)) {
      const e = this._getLiveEntities().find((x) => x.entity_id === ed.entityId);
      if (e) cands.unshift({ e, why: "picked", inDict: false });
    }
    const chosen = cands.find((c) => c.e.entity_id === ed.entityId) || null;
    const domain = chosen ? chosen.e.domain : "";
    const mode = this._learnEntityMode(domain);
    const existing = ((this._workspace && this._workspace.entities) || []).find((e) => String(e.entityId).toLowerCase() === ed.entityId);
    const entMode = existing ? existing.mode || "active" : mode;
    const action = domain ? this._learnPickAction(ed, domain) : null;
    const verbKnown = action && (action.phrases || []).some((p) => H.foldText(p) === H.foldText(ed.verb));
    const groupBox = ed.groupable ? `<div class="slot-box" style="margin:0 0 14px;">
        <label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:normal;"><input type="radio" name="learnKind" value="group" style="width:auto;" ${ed.group ? "checked" : ""}/> ${t("learn.as_group", { n: ed.groupIds.length })}</label>
        <label style="margin:4px 0 0;display:flex;gap:6px;align-items:center;font-weight:normal;"><input type="radio" name="learnKind" value="single" style="width:auto;" ${ed.group ? "" : "checked"}/> ${t("learn.as_single")}</label>
      </div>` : "";
    if (ed.group) {
      return head + groupBox + `<div class="muted">${t("learn.group_hint", { phrase: ed.parsed.sentence })}</div><div class="mono muted" style="margin-top:6px;">${this._escapeHtml(ed.groupIds.join(", "))}</div>` + actions;
    }
    const candHtml = cands.length
      ? cands.map((c) => `<label class="learn-cand ${c.e.entity_id === ed.entityId ? "sel" : ""}">
          <input type="radio" name="learnEnt" value="${this._escapeHtml(c.e.entity_id)}" style="width:auto;" ${c.e.entity_id === ed.entityId ? "checked" : ""}/>
          <span><b>${this._escapeHtml(c.e.friendly_name || c.e.entity_id)}</b>${c.e.area ? ' <span class="muted">· ' + this._escapeHtml(c.e.area) + "</span>" : ""}${c.why === "ai" ? ' <span class="badge">🤖 AI</span>' : ""}${c.inDict ? ' <span class="badge">' + t("learn.in_dict") + "</span>" : ""}
          <div class="mono muted">${this._escapeHtml(c.e.entity_id)}${(c.e.aliases || []).length ? " · " + t("learn.ha_alias") + ": " + this._escapeHtml(c.e.aliases.join(", ")) : ""}</div></span>
        </label>`).join("")
      : `<div class="muted">${t("learn.no_candidates")}</div>`;
    let fields = "";
    if (chosen && entMode === "direct") {
      fields = `<div class="slot-box" style="margin-top:14px;">${t("learn.phrase_direct", { phrase: ed.parsed.sentence, entity: chosen.e.friendly_name || chosen.e.entity_id })}</div>`;
    } else if (chosen) {
      const acts = this._learnActionsFor(domain);
      const preview = entMode === "passive"
        ? [ed.alias]
        : action
        ? (action.phrases || []).slice(0, 3).map((p) => p + " " + ed.alias).concat(verbKnown || !ed.verb ? [] : [ed.verb + " " + ed.alias])
        : ed.verb ? [ed.verb + " " + ed.alias] : [ed.alias];
      fields = `<div class="grid2" style="margin-top:14px;">
          <div><label for="learnAlias">${t("learn.alias")}</label><input id="learnAlias" value="${this._escapeHtml(ed.alias)}" />
            <div class="muted" style="margin-top:4px;">${t("learn.alias_hint")}</div></div>
          ${entMode === "passive" ? "<div></div>" : `<div><label for="learnAction">${t("learn.action")}</label>
            ${acts.length ? "" : `<div class="muted" style="margin:2px 0 6px;">${t("learn.new_action")}</div>
              <select id="learnNewSvc">${this._learnNewServices(ed, domain).map((sv) => `<option value="${this._escapeHtml(sv)}" ${sv === this._learnNewService(ed, domain) ? "selected" : ""}>${this._escapeHtml(sv)}</option>`).join("")}</select>`}
            <select id="learnAction" ${acts.length ? "" : 'style="display:none"'}>${acts.map((a) => `<option value="${this._escapeHtml(a.id)}" ${action && a.id === action.id ? "selected" : ""}>${this._escapeHtml(a.name || a.service)} (${this._escapeHtml((a.phrases || []).slice(0, 3).join(", "))})</option>`).join("")}</select>
            <label for="learnVerb" style="margin-top:10px;">${t("learn.verb")}</label><input id="learnVerb" value="${this._escapeHtml(ed.verb)}" />
            <div class="muted" style="margin-top:4px;">${!ed.verb ? t("learn.verb_none") : verbKnown ? t("learn.verb_known") : t("learn.verb_new", { action: action ? action.name || action.service : this._learnNewService(ed, domain) })}</div></div>`}
        </div>
        ${ed.alias ? `<div class="muted" style="margin-top:12px;">${t("learn.preview")} <span class="mono">${this._escapeHtml(preview.slice(0, 4).join(" · "))}</span></div>` : ""}`;
    }
    return head + groupBox + `
      <div class="row" style="margin-bottom:8px;"><strong>${t("learn.entity")}</strong>
        <input id="learnSearch" type="search" placeholder="🔍 ${t("learn.search_ph")}" value="${this._escapeHtml(ed.query || "")}" style="width:240px;padding:6px 10px;font-size:12px;" /></div>
      <div class="learn-cands">${candHtml}</div>
      ${fields}
      ${actions}`;
  },

  // ---------- events ----------
  _bindLearnEvents() {
    const $ = (id) => this.shadowRoot.getElementById(id);
    const $$ = (sel) => this.shadowRoot.querySelectorAll(sel);
    const L = this._learnState();
    const saveUi = () => {
      try { window.localStorage.setItem("lexi_assist_learn_ui", JSON.stringify({ minutes: L.minutes, device: L.device })); } catch {}
    };
    const on = $("learnModeOn");
    if (on) on.onclick = async () => {
      const dev = (L.satellites || []).find((d) => d.device_id === L.device);
      await this._learnCall({ action: "mode", enabled: true, minutes: L.minutes, device_id: L.device || "", device_name: dev ? dev.name : "" });
      this._render();
    };
    const off = $("learnModeOff");
    if (off) off.onclick = async () => { await this._learnCall({ action: "mode", enabled: false }); this._render(); };
    const devSel = $("learnDevice");
    if (devSel) devSel.onchange = () => { L.device = devSel.value; saveUi(); };
    const minSel = $("learnMinutes");
    if (minSel) minSel.onchange = () => { L.minutes = Number(minSel.value) || 30; saveUi(); };
    $$("[data-learn-filter]").forEach((b) => (b.onclick = () => { L.filter = b.getAttribute("data-learn-filter"); L.sel = null; this._render(); }));
    $$("[data-learn-sel]").forEach((b) => (b.onclick = () => { L.sel = b.getAttribute("data-learn-sel"); this._render(); }));
    const item = (L.items || []).find((it) => it.id === L.sel);
    const ed = item ? this._learnEdit(item) : null;
    $$("[data-learn-res]").forEach((b) => (b.onclick = async () => {
      if (!item) return;
      const res = b.getAttribute("data-learn-res");
      await this._learnCall({ action: "resolve", item_id: item.id, resolution: res });
      delete L.edit[item.id];
      this._render();
    }));
    $$("[data-learn-open-dict]").forEach((b) => (b.onclick = () => this._openDict(b.getAttribute("data-learn-open-dict"))));
    const clr = $("learnClearAdded");
    if (clr) clr.onclick = async () => { await this._learnCall({ action: "clear", status: "added" }); this._render(); };
    const fn = $("learnForgetNever");
    if (fn) fn.onclick = async () => { await this._learnCall({ action: "forget_never" }); this._render(); };
    if (!ed) return;
    $$('input[name="learnEnt"]').forEach((r) => (r.onchange = () => { ed.entityId = r.value; ed.actionId = ""; this._render(); }));
    $$('input[name="learnKind"]').forEach((r) => (r.onchange = () => { ed.group = r.value === "group"; this._render(); }));
    const search = $("learnSearch");
    if (search) search.oninput = () => {
      ed.query = search.value.trim() ? search.value : undefined;
      clearTimeout(this._learnSearchT);
      this._learnSearchT = setTimeout(() => {
        this._render();
        const s2 = this.shadowRoot.getElementById("learnSearch");
        if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); }
      }, 250);
    };
    const alias = $("learnAlias");
    if (alias) alias.oninput = () => (ed.alias = alias.value);
    if (alias) alias.onchange = () => this._render();
    const verb = $("learnVerb");
    if (verb) verb.oninput = () => (ed.verb = verb.value);
    if (verb) verb.onchange = () => this._render();
    const act = $("learnAction");
    if (act) act.onchange = () => { ed.actionId = act.value; this._render(); };
    const nsv = $("learnNewSvc");
    if (nsv) nsv.onchange = () => { ed.newService = nsv.value; this._render(); };
    const add = $("learnAddBtn");
    if (add) add.onclick = () => this._learnAdd(item, ed);
  },

  // ---------- adding to the dictionary ----------
  async _learnAdd(item, ed) {
    const ws = this._workspace;
    if (!ws) return;
    const info = { dictionary_id: this._editingId || "" };
    if (ed.group) {
      const svcAction = String((item.calls[0] || {}).service || "").split(".")[1] || "turn_on";
      const grp = {
        id: "grp-" + Date.now(), name: "", phrases: [ed.parsed.sentence], action: GROUPABLE.includes(svcAction) ? svcAction : "turn_on",
        entityIds: ed.groupIds.slice(), enabled: true, createdAt: Date.now(),
      };
      ws.groupCommands = ws.groupCommands || [];
      ws.groupCommands.unshift(grp);
      this._markDirty("grp", grp);
      Object.assign(info, { group: true, entity_id: ed.groupIds.join(", "), alias: ed.parsed.sentence });
    } else {
      const eid = String(ed.entityId || "").toLowerCase();
      const live = this._getLiveEntities().find((e) => e.entity_id === eid);
      if (!eid || !eid.includes(".")) return;
      const domain = eid.split(".")[0];
      let rec = (ws.entities || []).find((e) => String(e.entityId).toLowerCase() === eid);
      const alias = String(ed.alias || "").trim();
      if (!rec) {
        const mode = this._learnEntityMode(domain);
        rec = {
          id: "ent-" + Date.now(), entityId: eid, domain, mode,
          friendlyName: live ? live.friendly_name : eid, spokenLabel: "", areaId: null,
          forms: [], standaloneForms: [], customResponse: "", createdAt: Date.now(), enabled: true,
        };
        if (mode === "direct") rec.directService = this._defaultDirectService(domain);
        ws.entities.unshift(rec);
      }
      const phrase = rec.mode === "direct" ? ed.parsed.sentence : alias;
      if (!phrase) return;
      const forms = rec.standaloneForms || (rec.standaloneForms = []);
      if (!forms.some((f) => H.foldText(f) === H.foldText(phrase))) forms.push(phrase);
      if (!String(rec.spokenLabel || "").trim()) rec.spokenLabel = rec.mode === "direct" ? phrase : (rec.friendlyName || phrase);
      this._markDirty("ent", rec);
      Object.assign(info, { entity_id: eid, alias: phrase });
      // A new command word goes to the chosen command, so it works for every entity of that domain.
      const verb = String(ed.verb || "").trim();
      let action = rec.mode === "active" ? this._learnPickAction(ed, domain) : null;
      if (!action && rec.mode === "active" && verb) {
        // No command for this kind of device yet: make one, answering like a sibling command does.
        const service = this._learnNewService(ed, domain);
        const suffix = service.split(".")[1];
        const sibling = (ws.actions || []).find((a) => String(a.service || "").split(".")[1] === suffix && a.responseTemplate);
        action = {
          id: "act-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5),
          name: domain.charAt(0).toUpperCase() + domain.slice(1) + " " + suffix.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
          intentType: "service", service, serviceDataTemplate: "{}", domains: [domain], phrases: [verb],
          requiresNumber: false, numberSuffixes: [], responseTemplate: sibling ? sibling.responseTemplate : "", enabled: true,
        };
        ws.actions = ws.actions || [];
        ws.actions.push(action);
        this._markDirty("act", action);
        info.verb = verb;
      } else if (action && verb && !(action.phrases || []).some((p) => H.foldText(p) === H.foldText(verb))) {
        action.phrases = [...(action.phrases || []), verb];
        this._markDirty("act", action);
        info.verb = verb;
      }
    }
    await this._saveWorkspace(true);
    if (this._hasUnsaved()) return; // the save check asks the user something first
    await this._learnCall({ action: "resolve", item_id: item.id, resolution: "added", info });
    delete this._learnState().edit[item.id];
    this._statusMsg = this._t("learn.added_status");
    this._render();
  },
};

export function installLearn(proto, helpers) {
  H = helpers;
  Object.assign(proto, methods);
}
