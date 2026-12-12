// Sandbox-only preview of the planned "AI assistant" tab (LexiAssist 1.4 idea).
// Adds a tab to the real panel; every proposal below is made up — nothing is sent to an AI
// and nothing is written to the workspace.

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- sample data ----------
const ROOMS = [
  { name: "Obývačka", items: [
    { eid: "light.obyvacka_strop", name: "Strop obývačka", mode: "Aktívne ovládanie", aliases: "strop, stropné svetlo, svetlo na strope, svetlo v obývačke", extra: "Príkaz atribútu: jas — „jas stropu, strop jas, nastav strop na“" },
    { eid: "light.vianocna_retaz", name: "Vianočná reťaz (Govee)", mode: "Aktívne ovládanie", aliases: "reťaz, vianočnú reťaz, svetielka", extra: "Príkaz atribútu: efekt — 12 efektov z entity" },
    { eid: "climate.klima_obyvacka", name: "Klíma obývačka", mode: "Aktívne ovládanie", aliases: "klímu, klimatizáciu, klímu v obývačke", extra: "Príkazy atribútov: režim, teplota" },
    { eid: "media_player.televizor", name: "Televízor", mode: "Aktívne ovládanie", aliases: "televízor, telku, televíziu" },
    { eid: "remote.android_tv", name: "Android TV", mode: "Príkaz atribútu", aliases: "televízor, telku", extra: "Diaľkový ovládač: MUTE, VOLUME_UP/DOWN, HOME, BACK", note: "Rovnaké aliasy ako Televízor — AI navrhuje nechať ich len pre ovládač tlačidiel." },
  ]},
  { name: "Spálňa", items: [
    { eid: "light.spalnova_lampa", name: "Spálňová lampa", mode: "Aktívne ovládanie", aliases: "spálňovú lampu, lampu v spálni, lampu" },
    { eid: "cover.zaluzie_spalna", name: "Žalúzie spálňa", mode: "Aktívne ovládanie", aliases: "žalúzie, žalúzie v spálni, rolety" },
    { eid: "sensor.teplota_spalna", name: "Teplota spálňa", mode: "Pasívny senzor", aliases: "teplota v spálni, aká je teplota v spálni, koľko stupňov je v spálni" },
  ]},
  { name: "Kuchyňa", items: [
    { eid: "light.kuchynska_linka", name: "Kuchynská linka", mode: "Aktívne ovládanie", aliases: "linku, svetlo na linke, svetlo v kuchyni" },
    { eid: "switch.kavovar", name: "Kávovar", mode: "Aktívne ovládanie", aliases: "kávovar, kávu", note: "„zapni kávu“ je bežné, ale AI si nie je istá — skontroluj." },
    { eid: "script.uprac_kuchynu", name: "Uprac kuchyňu", mode: "Priama fráza", aliases: "uprac kuchyňu, povysávaj kuchyňu" },
    { eid: "binary_sensor.okno_kuchyna", name: "Okno kuchyňa", mode: "Pasívny senzor", aliases: "je otvorené okno v kuchyni, okno v kuchyni" },
  ]},
  { name: "Bez miestnosti", items: [
    { eid: "switch.vianocny_stromcek", name: "Vianočný stromček", mode: "Aktívne ovládanie", aliases: "stromček, vianočný stromček" },
    { eid: "button.restart_routera", name: "Reštart routera", mode: "—", aliases: "", skip: true, note: "AI neodporúča hlasové ovládanie (riziko omylom reštartovať sieť). Predvolene nevybrané." },
  ]},
  { name: "Skupiny", items: [
    { eid: "grp:spat", name: "„idem spať, dobrú noc“", mode: "Skupinový príkaz · Vypnúť", aliases: "Strop obývačka, Kuchynská linka, Vianočná reťaz, Televízor, Vianočný stromček" },
    { eid: "grp:film", name: "„filmový večer“", mode: "Priama fráza → scene.filmovy_vecer", aliases: "filmový večer, pustíme si film" },
  ]},
];

const AUDIT = [
  { cat: "Doplniť tvary", icon: "➕", tone: "add", items: [
    { what: "light.spalnova_lampa", have: "spálňovú lampu, lampu v spálni", add: ["spálňová lampa", "lampa v spálni"], why: "Nominatív pre vety bez slovesa („spálňová lampa zhasni“)." },
    { what: "cover.zaluzie_spalna", have: "žalúzie", add: ["rolety", "žalúzie v spálni"], why: "Synonymum a tvar s miestnosťou." },
    { what: "light.big_natasha_light", have: "svetlo u natasi", add: ["svetlo u Natáše", "Natášino svetlo"], why: "Iné bežné tvary mena." },
  ]},
  { cat: "Nepridané entity", icon: "➕", tone: "add", items: [
    { what: "fan.ventilator_pracovna", have: "—", add: ["ventilátor", "ventilátor v pracovni"], why: "Entita je sprístupnená pre Assist, ale nie je v slovníku." },
    { what: "humidifier.zvlhcovac", have: "—", add: ["zvlhčovač"], why: "Entita je sprístupnená pre Assist, ale nie je v slovníku." },
  ]},
  { cat: "Nezmyselné frázy", icon: "⚠", tone: "warn", items: [
    { what: "sensor.teplota_vonku", have: "aká je aká je teplota na dvore", del: true, why: "Zdvojená otázka (otázka z Príkazov + otázka vo fráze)." },
    { what: "sensor.teplota_spalna", have: "aký je teplota v spálni", del: true, why: "Nesedí rod: teplota je ženského rodu." },
    { what: "sensor.vlhkost_kupelna", have: "aký je vlhkosť v kúpeľni", del: true, why: "Nesedí rod: vlhkosť je ženského rodu." },
  ]},
  { cat: "Kolízie", icon: "⚠", tone: "warn", items: [
    { what: "„zapni televízor“", have: "media_player.televizor + remote.android_tv", fix: "Nechať len media_player.televizor", why: "Rovnaká fráza vedie na 2 entity." },
  ]},
  { cat: "Opravy textu", icon: "✏", tone: "edit", items: [
    { what: "Odpoveď light.big_natasha_light", have: "Zapínam svetlo u natasi.", fix: "Zapínam svetlo u Natáše.", why: "Veľké písmeno a správny tvar mena v odpovedi." },
    { what: "Odpoveď cover.close_cover", have: "Zatváram {spoken_label}..", fix: "Zatváram {spoken_label}.", why: "Dve bodky." },
  ]},
];

const LEARNED = [
  { text: "rozsvieť v kuchyni", n: 3, svc: "light.turn_on", eid: "light.kuchynska_linka", name: "Kuchynská linka", alias: "v kuchyni", gen: ["zažni v kuchyni", "zapni v kuchyni", "rozsvieť v kuchyni", "v kuchyni zhasni", "…"] },
  { text: "koľko je stupňov vonku", n: 2, svc: "čítanie stavu", eid: "sensor.teplota_vonku", name: "Vonkajšia teplota", alias: "koľko je stupňov vonku", gen: ["koľko je stupňov vonku"] },
  { text: "pusti kávovar", n: 1, svc: "switch.turn_on", eid: "switch.kavovar", name: "Kávovar", alias: "(sloveso) pusti → switch.turn_on", verb: true, gen: ["pusti kávovar", "pusti stromček", "… všetky vypínače"] },
  { text: "stiahni rolety v spálni", n: 1, svc: "cover.close_cover", eid: "cover.zaluzie_spalna", name: "Žalúzie spálňa", alias: "rolety v spálni", gen: ["zatvor rolety v spálni", "stiahni rolety v spálni", "…"] },
];
const QUESTIONS = ["aké bude zajtra počasie", "kto vyhral včera hokej", "vymysli recept z kuracieho mäsa", "koľko je 17 krát 23", "čo je nové vo svete"];

// ---------- state ----------
const S = { sub: "wizard", wiz: "intro", room: 0, cat: 0, learn: 0, progress: 0, roomsOn: ROOMS.map(() => true), sel: {}, done: {}, showSent: false };
const key = (...a) => a.join("|");
const isSel = (k, def = true) => (k in S.sel ? S.sel[k] : def);

// ---------- render ----------
const CSS = `
  .ai-note { font-size: 12px; color: var(--secondary-text-color,#64748b); display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .ai-pill { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: rgba(124,58,237,.12); color: #6d28d9; font-weight: 600; }
  .ai-item { border: 1px solid var(--divider-color,#e2e8f0); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; display:grid; grid-template-columns: auto 1fr; gap: 4px 10px; }
  .ai-item.off { opacity: .5; }
  .ai-item.ok { border-color: rgba(22,163,74,.55); background: rgba(22,163,74,.05); }
  .ai-item.no { opacity: .45; }
  .ai-item input[type=checkbox] { width: 18px; height: 18px; margin-top: 2px; }
  .ai-item .t { font-weight: 600; font-size: 13px; }
  .ai-item .s { font-size: 12px; color: var(--secondary-text-color,#64748b); }
  .ai-item .n { font-size: 12px; color: #b45309; }
  .ai-add { display:inline-block; font-size: 12px; padding: 1px 7px; border-radius: 6px; background: rgba(22,163,74,.12); color: #15803d; margin: 2px 4px 0 0; }
  .ai-del { display:inline-block; font-size: 12px; padding: 1px 7px; border-radius: 6px; background: rgba(220,38,38,.1); color: #b91c1c; text-decoration: line-through; margin: 2px 4px 0 0; }
  .ai-have { font-size: 12px; color: var(--secondary-text-color,#64748b); }
  .ai-acts { grid-column: 2; display:flex; gap:6px; flex-wrap: wrap; margin-top: 6px; }
  .ai-bar { height: 8px; background: var(--primary-background-color,#f1f5f9); border-radius: 99px; overflow: hidden; margin: 8px 0 4px; }
  .ai-bar > div { height: 100%; background: #7c3aed; transition: width .3s; }
  .ai-stats { display:grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; margin-bottom: 12px; }
  .ai-stats div { border: 1px solid var(--divider-color,#e2e8f0); border-radius: 10px; padding: 8px 10px; }
  .ai-stats b { display:block; font-size: 18px; }
  @media (max-width: 640px) { .ai-stats { grid-template-columns: repeat(2, minmax(0,1fr)); } }
  .ai-sticky { position: sticky; bottom: -16px; background: var(--card-background-color,#fff); padding: 10px 0 2px; border-top: 1px solid var(--divider-color,#e2e8f0); display:flex; gap: 8px; flex-wrap: wrap; justify-content: space-between; align-items:center; }
`;

function counts() {
  let total = 0, picked = 0;
  ROOMS.forEach((r, ri) => r.items.forEach((it, ii) => { total++; if (isSel(key("w", ri, ii), !it.skip)) picked++; }));
  return { total, picked };
}

function renderWizard() {
  if (S.wiz === "intro") {
    return `
      <div class="split">
        <div class="card list-card">
          <div style="padding:12px 14px;font-weight:600;font-size:13px;">Ktoré miestnosti zahrnúť</div>
          ${ROOMS.map((r, i) => `<label class="list-btn" style="display:flex;gap:10px;align-items:center;"><input type="checkbox" data-ai-room="${i}" ${S.roomsOn[i] ? "checked" : ""} style="width:18px;height:18px;"> <span><b style="font-size:13px;">${esc(r.name)}</b><div class="muted" style="font-size:12px;">${r.items.length} ${r.name === "Skupiny" ? "návrhy" : "entít"}</div></span></label>`).join("")}
        </div>
        <div class="card editor-card">
          <h3 style="margin-top:0;">AI pripraví návrh slovníka</h3>
          <p class="muted" style="font-size:13px;">Prejde miestnosti, zariadenia a ich názvy a navrhne entity, skloňované aliasy, otázky na senzory, príkazy atribútov a skupiny. Nič sa neuloží, kým návrh neskontroluješ a neklikneš na <b>Uložiť a prebudovať</b>.</p>
          <div class="slot-box" style="margin-bottom:12px;">
            <div style="font-weight:600;font-size:13px;margin-bottom:4px;">Čo sa pošle AI agentovi</div>
            <div style="font-size:12px;">✔ názvy miestností, názvy entít, entity ID, domény, podporované atribúty<br>✘ stavy, história, polohy, používatelia, kľúče</div>
            <button class="btn btn-sec btn-sm" data-ai="sent" style="margin-top:8px;">${S.showSent ? "Skryť ukážku" : "Ukázať presne, čo sa pošle"}</button>
            ${S.showSent ? `<pre style="font-size:11px;white-space:pre-wrap;margin:8px 0 0;">{"room":"Obývačka","entities":[{"id":"light.obyvacka_strop","name":"Strop obývačka","domain":"light","attributes":["brightness","color_temp"]}, …],"language":"sk"}</pre>` : ""}
          </div>
          <div class="ai-note" style="margin-bottom:12px;">AI agent: <b>OpenAI Conversation</b> · odhad: ~${S.roomsOn.filter(Boolean).length * 1500} tokenov, ${S.roomsOn.filter(Boolean).length} dávky po miestnostiach</div>
          <button class="btn" data-ai="start">✨ Pripraviť návrh</button>
        </div>
      </div>`;
  }
  if (S.wiz === "run") {
    const on = ROOMS.filter((_, i) => S.roomsOn[i]);
    const cur = on[Math.min(S.progress, on.length - 1)];
    return `<div class="card" style="max-width:560px;">
      <h3 style="margin-top:0;">AI pripravuje návrh…</h3>
      <div class="ai-bar"><div style="width:${Math.round((S.progress / on.length) * 100)}%"></div></div>
      <div class="muted" style="font-size:13px;">${esc(cur ? cur.name : "")} · ${S.progress}/${on.length}</div>
      <button class="btn btn-sec btn-sm" data-ai="cancel" style="margin-top:12px;">Zrušiť</button></div>`;
  }
  // review
  const rooms = ROOMS.map((r, i) => ({ r, i })).filter((x) => S.roomsOn[x.i]);
  if (!rooms.some((x) => x.i === S.room)) S.room = rooms[0]?.i ?? 0;
  const R = ROOMS[S.room];
  const c = counts();
  return `
    <div class="split">
      <div class="card list-card">
        ${rooms.map(({ r, i }) => {
          const p = r.items.filter((it, ii) => isSel(key("w", i, ii), !it.skip)).length;
          const flagged = r.items.some((it) => it.note);
          return `<button class="list-btn ${i === S.room ? "active" : ""}" data-ai-pick-room="${i}">
            <div style="font-weight:600;font-size:13px;">${esc(r.name)}${flagged ? '<span class="badge badge-copy">skontroluj</span>' : ""}</div>
            <div class="muted" style="font-size:12px;">${p} z ${r.items.length} vybraných</div></button>`;
        }).join("")}
      </div>
      <div class="card editor-card">
        <div class="row" style="margin-bottom:10px;"><h3 style="margin:0;">${esc(R.name)}</h3>
          <span><button class="btn btn-sec btn-sm" data-ai="room-all">Vybrať všetko</button> <button class="btn btn-sec btn-sm" data-ai="room-none">Nič</button></span></div>
        ${R.items.map((it, ii) => {
          const k = key("w", S.room, ii), on = isSel(k, !it.skip);
          return `<div class="ai-item ${on ? "" : "off"}">
            <input type="checkbox" data-ai-sel="${k}" ${on ? "checked" : ""}>
            <div><div class="t">${esc(it.name)} <span class="mono muted" style="font-weight:400;font-size:11px;">${esc(it.eid.startsWith("grp:") ? "" : it.eid)}</span> <span class="badge">${esc(it.mode)}</span></div>
              ${it.aliases ? `<input value="${esc(it.aliases)}" style="margin-top:6px;font-size:12px;padding:6px 8px;" aria-label="Aliasy">` : ""}
              ${it.extra ? `<div class="s" style="margin-top:4px;">+ ${esc(it.extra)}</div>` : ""}
              ${it.note ? `<div class="n" style="margin-top:4px;">⚠ ${esc(it.note)}</div>` : ""}</div>
          </div>`;
        }).join("")}
        <div class="ai-sticky"><span class="muted" style="font-size:12px;">Vybraných ${c.picked} z ${c.total} návrhov vo všetkých miestnostiach</span>
          <span><button class="btn btn-sec btn-sm" data-ai="restart">Začať znova</button> <button class="btn btn-sm" data-ai="apply">Pridať vybrané do slovníka</button></span></div>
      </div>
    </div>`;
}

function renderAudit() {
  const C = AUDIT[S.cat];
  const open = (ci) => AUDIT[ci].items.filter((_, ii) => !S.done[key("a", ci, ii)]).length;
  return `
    <div class="split">
      <div class="card list-card">
        <div style="padding:10px 14px;" class="ai-note">Rozsah:
          <select style="width:auto;padding:4px 8px;font-size:12px;"><option>celý slovník</option><option>Obývačka</option><option>Spálňa</option><option>jedna entita…</option></select></div>
        ${AUDIT.map((a, ci) => `<button class="list-btn ${ci === S.cat ? "active" : ""}" data-ai-cat="${ci}">
          <div style="font-weight:600;font-size:13px;">${a.icon} ${esc(a.cat)} <span class="badge">${open(ci)}</span></div>
          <div class="muted" style="font-size:12px;">${open(ci) ? esc(a.items[0].what) + (a.items.length > 1 ? " …" : "") : "hotovo ✓"}</div></button>`).join("")}
        <div style="padding:10px 14px;" class="muted"><span style="font-size:12px;">🔒 Zamknuté položky (2) AI nekontroluje.<br>Zamietnuté návrhy (4) sa už neponúknu.</span></div>
      </div>
      <div class="card editor-card">
        <div class="row" style="margin-bottom:10px;"><h3 style="margin:0;">${C.icon} ${esc(C.cat)}</h3>
          <button class="btn btn-sm" data-ai="cat-all">Prijať celú kategóriu</button></div>
        ${C.items.map((it, ii) => {
          const st = S.done[key("a", S.cat, ii)];
          return `<div class="ai-item ${st === "ok" ? "ok" : st === "no" ? "no" : ""}" style="grid-template-columns:1fr;">
            <div><div class="t mono" style="font-size:12px;">${esc(it.what)}</div>
              <div class="ai-have">${it.del ? `<span class="ai-del">${esc(it.have)}</span>` : "Teraz: " + esc(it.have)}</div>
              ${it.add ? `<div>${it.add.map((a) => `<span class="ai-add">+ ${esc(a)}</span>`).join("")}</div>` : ""}
              ${it.fix ? `<div><span class="ai-add">→ ${esc(it.fix)}</span></div>` : ""}
              <div class="s" style="margin-top:4px;">${esc(it.why)}</div></div>
            <div class="ai-acts" style="grid-column:1;">${st ? `<span class="muted" style="font-size:12px;">${st === "ok" ? "✓ prijaté — uloží sa tlačidlom Uložiť" : st === "lock" ? "🔒 zamknuté" : "✕ zamietnuté — už sa neponúkne"}</span> <button class="btn btn-sec btn-sm" data-ai-undo="${ii}">Späť</button>`
              : `<button class="btn btn-sm" data-ai-do="${ii}:ok">${it.del ? "Vypnúť frázu" : "Prijať"}</button><button class="btn btn-sec btn-sm" data-ai-do="${ii}:no">Zamietnuť</button><button class="btn btn-sec btn-sm" data-ai-do="${ii}:lock" title="AI sa tejto položky už nedotkne">🔒</button>`}</div>
          </div>`;
        }).join("")}
      </div>
    </div>`;
}

function renderLearned() {
  const L = LEARNED[S.learn];
  const st = S.done[key("l", S.learn)];
  return `
    <div class="ai-stats">
      <div><b>94 %</b><span class="muted" style="font-size:12px;">príkazov lokálne (7 dní)</span></div>
      <div><b>11</b><span class="muted" style="font-size:12px;">viet riešila AI</span></div>
      <div><b>~3 min</b><span class="muted" style="font-size:12px;">ušetrené čakanie</span></div>
      <div><b>~12 000</b><span class="muted" style="font-size:12px;">ušetrených tokenov</span></div>
    </div>
    <div class="split">
      <div class="card list-card">
        <div style="padding:10px 14px;font-weight:600;font-size:13px;">Príkazy, ktoré vyriešila AI (${LEARNED.length})</div>
        ${LEARNED.map((l, i) => `<button class="list-btn ${i === S.learn ? "active" : ""}" data-ai-learn="${i}">
          <div style="font-weight:600;font-size:13px;">„${esc(l.text)}“ <span class="badge">${l.n}×</span>${S.done[key("l", i)] ? ' <span class="badge">' + (S.done[key("l", i)] === "ok" ? "pridané" : "ignorované") + "</span>" : ""}</div>
          <div class="muted mono" style="font-size:11px;">${esc(l.svc)} → ${esc(l.eid)}</div></button>`).join("")}
        <details style="padding:10px 14px;"><summary class="muted" style="font-size:12px;cursor:pointer;">Otázky pre AI, nie príkazy (${QUESTIONS.length}) — automaticky ignorované</summary>
          <div style="font-size:12px;margin-top:6px;">${QUESTIONS.map((q) => "„" + esc(q) + "“").join("<br>")}</div></details>
      </div>
      <div class="card editor-card">
        <h3 style="margin-top:0;">„${esc(L.text)}“</h3>
        <div class="ai-note" style="margin-bottom:10px;">Povedané ${L.n}× · AI agent zavolal <b class="mono">${esc(L.svc)}</b> na <b>${esc(L.name)}</b></div>
        <label>${L.verb ? "Návrh: nové sloveso pre doménu" : "Návrh: pridať ako alias k entite " + esc(L.name)}</label>
        <input value="${esc(L.alias)}" style="margin-bottom:8px;">
        <div class="slot-box"><div class="muted" style="font-size:12px;margin-bottom:4px;">Po pridaní pôjde lokálne aj:</div>${L.gen.map((g) => `<span class="ai-add">${esc(g)}</span>`).join("")}</div>
        <div class="ai-acts" style="grid-column:auto;margin-top:12px;">${st ? `<span class="muted" style="font-size:12px;">${st === "ok" ? "✓ pridané — uloží sa tlačidlom Uložiť" : "✕ ignorované"}</span> <button class="btn btn-sec btn-sm" data-ai="learn-undo">Späť</button>`
          : `<button class="btn btn-sm" data-ai="learn-ok">Pridať do slovníka</button><button class="btn btn-sec btn-sm" data-ai="learn-no">Ignorovať</button><button class="btn btn-sec btn-sm" data-ai="learn-never">Už nikdy neponúkať</button>`}</div>
      </div>
    </div>`;
}

function renderAI() {
  const pending = LEARNED.filter((_, i) => !S.done[key("l", i)]).length;
  const audOpen = AUDIT.reduce((n, a, ci) => n + a.items.filter((_, ii) => !S.done[key("a", ci, ii)]).length, 0);
  const body = S.sub === "wizard" ? renderWizard() : S.sub === "audit" ? renderAudit() : renderLearned();
  return `<div id="aiPreview" style="display:contents;">
    <div class="row toolbar">
      <div class="seg">
        <button class="${S.sub === "wizard" ? "active" : ""}" data-ai-sub="wizard">Sprievodca</button>
        <button class="${S.sub === "audit" ? "active" : ""}" data-ai-sub="audit">Audit slovníka (${audOpen})</button>
        <button class="${S.sub === "learned" ? "active" : ""}" data-ai-sub="learned">Naučené z AI (${pending})</button>
      </div>
      <span class="ai-pill">Náhľad · návrhy sú vymyslené, nič sa neodošle ani neuloží</span>
    </div>
    ${body}
  </div>`;
}

// ---------- wiring into the real panel ----------
let timer = null;
function inject(panel) {
  const sr = panel.shadowRoot;
  const tabs = sr && sr.querySelector(".tabs");
  if (!tabs) return;
  const pending = LEARNED.filter((_, i) => !S.done[key("l", i)]).length;
  const b = document.createElement("button");
  b.className = "tab" + (panel._tab === "ai" ? " active" : "");
  b.textContent = "✨ AI asistent" + (pending ? ` (${pending})` : "");
  b.onclick = () => { panel._tab = "ai"; panel._render(); };
  tabs.appendChild(b);
  if (panel._tab !== "ai") return;
  const content = sr.querySelector(".content");
  if (!content) return;
  content.classList.add("fixed");
  if (!sr.getElementById("aiCss")) { const st = document.createElement("style"); st.id = "aiCss"; st.textContent = CSS; sr.appendChild(st); }
  content.insertAdjacentHTML("beforeend", renderAI());
  bind(panel, content);
}

function bind(panel, root) {
  const rr = () => panel._render();
  root.querySelectorAll("[data-ai-sub]").forEach((x) => (x.onclick = () => { S.sub = x.dataset.aiSub; rr(); }));
  root.querySelectorAll("[data-ai-room]").forEach((x) => (x.onchange = () => { S.roomsOn[+x.dataset.aiRoom] = x.checked; rr(); }));
  root.querySelectorAll("[data-ai-pick-room]").forEach((x) => (x.onclick = () => { S.room = +x.dataset.aiPickRoom; rr(); }));
  root.querySelectorAll("[data-ai-sel]").forEach((x) => (x.onchange = () => { S.sel[x.dataset.aiSel] = x.checked; rr(); }));
  root.querySelectorAll("[data-ai-cat]").forEach((x) => (x.onclick = () => { S.cat = +x.dataset.aiCat; rr(); }));
  root.querySelectorAll("[data-ai-do]").forEach((x) => (x.onclick = () => { const [ii, v] = x.dataset.aiDo.split(":"); S.done[key("a", S.cat, ii)] = v; rr(); }));
  root.querySelectorAll("[data-ai-undo]").forEach((x) => (x.onclick = () => { delete S.done[key("a", S.cat, x.dataset.aiUndo)]; rr(); }));
  root.querySelectorAll("[data-ai-learn]").forEach((x) => (x.onclick = () => { S.learn = +x.dataset.aiLearn; rr(); }));
  root.querySelectorAll("[data-ai]").forEach((x) => (x.onclick = () => {
    const a = x.dataset.ai;
    if (a === "sent") S.showSent = !S.showSent;
    if (a === "start") {
      S.wiz = "run"; S.progress = 0;
      const n = S.roomsOn.filter(Boolean).length;
      clearInterval(timer);
      timer = setInterval(() => { S.progress++; if (S.progress >= n) { clearInterval(timer); S.wiz = "review"; } if (panel._tab === "ai") rr(); }, 700);
    }
    if (a === "cancel") { clearInterval(timer); S.wiz = "intro"; }
    if (a === "restart") { S.wiz = "intro"; S.sel = {}; }
    if (a === "room-all" || a === "room-none") ROOMS[S.room].items.forEach((_, ii) => (S.sel[key("w", S.room, ii)] = a === "room-all"));
    if (a === "apply") { const c = counts(); panel._statusMsg = `Náhľad: ${c.picked} návrhov by sa pridalo do Entít, Skupín a Príkazov atribútov ako nové položky označené „nová“. Potom Uložiť a prebudovať.`; }
    if (a === "cat-all") AUDIT[S.cat].items.forEach((_, ii) => { const k = key("a", S.cat, ii); if (!S.done[k]) S.done[k] = "ok"; });
    if (a === "learn-ok") S.done[key("l", S.learn)] = "ok";
    if (a === "learn-no" || a === "learn-never") S.done[key("l", S.learn)] = "no";
    if (a === "learn-undo") delete S.done[key("l", S.learn)];
    rr();
  }));
}

customElements.whenDefined("lexi-assist-panel").then(() => {
  const proto = customElements.get("lexi-assist-panel").prototype;
  const orig = proto._render;
  proto._render = function () {
    orig.call(this);
    try { inject(this); } catch (e) { console.error("AI preview", e); }
  };
  const el = document.querySelector("lexi-assist-panel");
  if (el && el._workspace) el._render();
});
