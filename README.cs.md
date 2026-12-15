<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — hlasový slovník pro Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 **Čeština** · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** je vlastní integrace a panel v postranním menu Home Assistantu, díky kterým je lokální **Home Assistant Assist (Whisper + Piper)** rychlý a spolehlivý v **jakémkoli jazyce** — hlavně v jazycích se skloňováním a časováním, jako je čeština, slovenština, polština, němčina, maďarština, chorvatština a další.

> Tento překlad vychází z anglického [README.md](README.md), které je hlavní verzí. Seznam změn ([CHANGELOG.md](CHANGELOG.md)) je anglicky.

---

## Proč LexiAssist vznikl

Vestavěný hlasový asistent Home Assistantu funguje dobře anglicky, kde podstatná jména skoro nemění tvar (*„turn on bedroom lamp“*). V jazycích se skloňováním ale narazíš na nepříjemnou volbu:

1. **Vestavěné lokální intenty selhávají na skloňování a přirozené řeči:** podstatná jména mění koncovky podle pádu (*lampa → lampu, lampa v ložnici → lampu v ložnici*), slovesa mají několik běžných synonym (*rozsviť, zapni, zažni*) a zařízení mají technická entity ID (např. `switch.christmas_tree` nebo `light.pc_lamp_zb`), která neodpovídají tomu, jak doma mluvíš.
2. **Posílat všechno AI / LLM agentovi je pomalé:** LLM gramatiku zvládne, ale přidá **2–6 sekund čekání** jen na rozsvícení lampy nebo zjištění teploty v ložnici — a často potřebuje cloudové API nebo silné lokální GPU.

**LexiAssist tuto volbu ruší.** Každý si vytvoří vlastní slovník příkazů, vyskloňovaných aliasů entit a hlasových odpovědí pro svůj jazyk a domácnost. Běžné příkazy se provedou **100 % lokálně za méně než 1 milisekundu** a neznámé otázky mohou volitelně jít AI agentovi.

---

## Kolik času a peněz ušetří

V **hybridním režimu** LexiAssist vyřídí běžné příkazy, které zná, a AI agentovi pošle jen zbytek. Každý příkaz vyřízený lokálně ušetří čas přemýšlení AI i tokeny jednoho požadavku. Home Assistant posílá AI s **každým** požadavkem instrukce, nástroje a seznam vystavených entit, takže i *„rozsviť lampu“* stojí tisíce tokenů.

| Domácnost | Příkazů za den | Ušetřený čas za den | Ušetřený čas za měsíc | Ušetřené tokeny za den | Ušetřené tokeny za měsíc | Ušetřeno za AI za měsíc* |
|---|---|---|---|---|---|---|
| Malá (byt, ~30 entit) | 15 | ~45 s | ~23 min | ~75 000 | ~2,3 mil. | ~0,20–3,40 $ |
| Střední (dům, ~100 entit) | 40 | ~2 min | ~1 h | ~200 000 | ~6 mil. | ~0,60–9 $ |
| Velká (chytrý dům, 200+ entit) | 100 | ~5 min | ~2,5 h | ~500 000 | ~15 mil. | ~1,50–22,50 $ |

**Jsou to odhady, ne měření.** Předpoklady:

- příkazy v tabulce jsou ty, které LexiAssist zná (ostatní jdou dál do AI);
- AI agent odpovídá zhruba **3 s**, LexiAssist pod 1 ms (převod řeči na text a textu na řeč trvá v obou případech stejně);
- jeden požadavek na AI má kolem **5 000 vstupních tokenů** — tolik hlásí uživatelé Home Assistantu při zhruba 100 vystavených entitách; méně entit znamená méně tokenů, víc entit mnohem víc;
- *cena: **0,10–1,50 $ za milion vstupních tokenů**, běžné rozpětí malých a středních cloudových modelů v roce 2026 (výstupní tokeny nezapočítány). Ceny se mění, ověř si je u svého poskytovatele. S lokálním modelem (Ollama, llama.cpp) šetříš místo peněz čas GPU a elektřinu.

A mimo čísla: lokální příkazy fungují, i když vypadne internet nebo AI služba, a nic z toho, co doma řekneš, neopustí dům.

---

## Co LexiAssist umí

- **Aliasy příkazů pro domény:** vlastní vyslovená slovesa pro libovolnou službu Home Assistantu, například:
  - `light.turn_on` → *rozsviť, zapni, zažni*
  - `light.turn_off` → *zhasni, vypni*
  - `lock.unlock` → *odemkni, otevři*
  - `cover.close_cover` → *zavři, zatáhni*
- **Vyskloňované aliasy entit:** vyber skutečnou entitu přímo ze svého Home Assistantu a zadej přesně ty tvary, které říkáš (např. `light.pc_lamp_zb` → *lampu v ložnici, ložnicovou lampu*; `switch.christmas_tree` → *vánoční stromeček, stromeček*).
- **Aktivní ovládání, přímé fráze, skupinové příkazy a pasivní senzory:**
  - **Aktivní ovládání:** spojí slovesa domény s aliasy entity (`akce + entita`), zavolá službu Home Assistantu a řekne volitelnou odpověď (nebo nic, když je prázdná).
  - **Skupinové příkazy:** nejdřív hlasový příkaz, potom *Zapnout*, *Vypnout* nebo *Přepnout* a cílové entity — mohou být ze světel, vypínačů, ventilátorů, přehrávačů, klimatizace, skriptů a dalších domén se zapínáním. HA skupiny nejsou potřeba.
  - **Přímá celá fráze (skripty, scény):** celé věty přímo pro skript, scénu, tlačítko či entitu bez slovesa (např. `script.vacuum_kitchen` → *„ukliď kuchyň“*).
  - **Pasivní senzor:** fráze **bez slovesa** přečte stav senzoru (např. *„teplota v ložnici“* řekne aktuální hodnotu `sensor.bedroom_temperature`).
- **Příkazy atributů (barva, jas, efekty, režimy, teplota…):** samostatná sekce pro celé hlasové příkazy, které mění jeden atribut jedné entity. Vyber entitu a atribut, který podporuje, napiš celé fráze (s názvem entity) a vyber hodnoty:
  - *barva stromečku zelená* → `light.turn_on` s `color_name: green`
  - *efekt stromečku let it snow* → `light.turn_on` s `effect: Let it snow` (např. světelné řetězy Govee)
  - *nastav jas zrcadla na 50 %* → `light.turn_on` s `brightness_pct: 50`
  - *topení v kuchyni vytápění* → `climate.set_hvac_mode` s `hvac_mode: heat`
  - Pokrývá režimy a teplotu klimatizace, barvu/efekt/jas světel, zdroj a zvukový režim přehrávačů, výkon vysavače, polohu žaluzií, rychlost a předvolbu ventilátoru, zvlhčovač, ohřívač vody, `select` / `input_select`, `number` / `input_number` a **vlastní službu** na všechno ostatní.
  - Hodnotu řekneš za frází nebo před ní; doprostřed ji dáš značkou `{value}` (*rozsviť {value} stromeček*). Čísla můžeš říct kdekoli ve větě.
  - Hodnoty nabízí **samotná entita** (její `effect_list`, `hvac_modes`, `source_list`, `options`…), **vestavěná databáze** (režimy, barvy, tlačítka ovladače s aliasy ve 12 jazycích) nebo je **přidáš ručně**. Každá hodnota může mít vlastní vyskloňované aliasy.
  - Celou odpověď si napíšeš sám; použij v ní `{option}` (hodnota tak, jak jsi ji řekl) nebo `{number}`.
- **Tlačítka dálkového ovladače:** pošli tlačítka jako *MUTE* či *VOLUME_UP* entitám `remote.*` (např. Android TV) frázemi jako *ztlum televizi*.
- **Chytré hledání, duplikování a kontrola duplicit:** entity najdeš podle názvu, místnosti, aliasu nebo entity ID se slovy v libovolném pořadí (bez ohledu na diakritiku a koncovky), entitu či příkaz zduplikuješ jedním klikem a před uložením kolidujících frází dostaneš upozornění.
- **Vlastní příkazy pro libovolnou doménu:** libovolná služba Home Assistantu s datovou šablonou v JSON.
- **Přeložený panel:** angličtina, slovenština, čeština, polština, chorvatština, němčina, nizozemština, francouzština, italština, ruština a ukrajinština (podle jazyka profilu v Home Assistantu, přepínatelné v horní liště).
- **Aktualizace bez ztráty dat:** všechno, co nastavíš, je uložené v `.storage/lexi_assist_workspace` a zůstane zachované při každé aktualizaci přes HACS.
- **Nativní panel v postranním menu:** přidávej, upravuj a zkoušej fráze přímo v Home Assistantu — změny platí hned, **bez restartu**.

---

## Jak to funguje

### 1. Automatické skládání frází
Nemusíš ručně psát desítky automatizací. Při uložení LexiAssist vygeneruje všechny smysluplné kombinace:

| Příkaz domény (`light.turn_on`) | × | Aliasy entity (`light.pc_lamp_zb`) | → | Vygenerované hlasové příkazy |
| :--- | :-: | :--- | :-: | :--- |
| `rozsviť`, `zapni`, `zažni` | × | `lampu v ložnici`, `ložnicovou lampu` | → | *rozsviť lampu v ložnici*, *rozsviť ložnicovou lampu*, *zapni lampu v ložnici*, *zažni ložnicovou lampu*, … (6 přesných frází) |

### 2. Čtyřstupňové lokální vyhledávání pod milisekundu
Když Whisper přepíše tvůj hlas a pošle text do **LexiAssist**, engine ho vyřeší lokálně v **< 1 ms** ve čtyřech krocích:

1. **Přesné vyhledání v hash tabulce O(1)** (volitelně bez diakritiky, takže *rozsvit lampu v loznici* = *Rozsviť lampu v ložnici*).
2. **Odstranění zdvořilostních a výplňových slov** (*prosím, mi, teď…*), takže *„Rozsviť mi prosím lampu v ložnici“* se stále najde přesně.
3. **Vytažení čísla** (procenta jasu, teplota termostatu).
4. **Volitelné přibližné porovnání** (zachytí drobné překlepy Whisperu podle nastavitelného prahu).

Pokud věta **není** ve tvém slovníku (např. *„Jak daleko je Měsíc?“*), LexiAssist ji může poslat **volitelnému záložnímu AI agentovi** — domov ovládáš okamžitě lokálně a na všechno ostatní máš AI.

### 3. Dvojí provedení v Home Assistantu
- **Hlavní (bez konfigurace):** LexiAssist registruje nativní `ConversationEntity`. Když ji vybereš v Assist pipeline, přímo volá služby a čte stavy senzorů.
- **Doplňkové (automatická synchronizace YAML):** při startu a při každém **Uložit a přestavět** zapíše LexiAssist také nativní automatizace `trigger: conversation` (se `set_conversation_response`) do `/config/lexi_assist_automations.yaml`.

---

## Funguje v každém jazyce

LexiAssist deklaruje podporu `MATCH_ALL` a plnou Unicode normalizaci, takže funguje v **každém jazyce**, který zvládne tvůj Whisper/STT a Piper/TTS:

- **Automatická volba jazyka:** při přidání integrace LexiAssist zjistí jazyk tvé **Assist pipeline (STT/TTS)** (jinak systémový jazyk HA) a předvybere odpovídající jazykový balík.
- **Přibalené startovací balíky:** **slovenština, čeština, polština, němčina, maďarština, chorvatština, nizozemština, italština, francouzština, angličtina, ruština, ukrajinština, španělština a portugalština**, plus **Vlastní / prázdný** pro libovolný jiný jazyk. Každý balík má běžná slovesa (světla, vypínače, zámky, rolety, dotazy na senzory), výplňová slova včetně členů (*de, het, een* · *il, la, l’* · *le, la, les, l’*) a hlasové odpovědi.
- **Snadné příspěvky:** všechny balíky jsou v `custom_components/lexi_assist/language_presets.json` — nový jazyk je jen nový záznam v JSON.

---

## Instalace

### Možnost A: přes HACS (doporučeno)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Nebo ručně v HACS:
1. V Home Assistantu otevři **HACS → Integrations**.
2. Klikni na **⋮** vpravo nahoře a vyber **Custom repositories**.
3. Vlož `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, kategorie **Integration**, klikni **Add**.
4. Najdi **LexiAssist Voice Lexicon**, klikni **Download** a **restartuj Home Assistant**.

### Možnost B: ruční instalace

1. Zkopíruj složku `custom_components/lexi_assist` do konfigurační složky Home Assistantu:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Restartuj Home Assistant**.

---

## První nastavení a propojení s Assist

1. **Přidej integraci:**
   - **Nastavení → Zařízení a služby → + Přidat integraci**, vyhledej **LexiAssist Voice Lexicon**.
   - Potvrď nebo změň předvybraný **startovací jazyk hlasových příkazů** (zjištěný z Assist pipeline — nebo **Custom / Empty Starter** pro začátek od nuly).
   - Volitelně zadej záložního AI agenta (např. `conversation.openai_conversation`) nebo nech prázdné pro 100% lokální režim.
2. **Propoj s hlasovou pipeline:**
   - **Nastavení → Hlasoví asistenti**.
   - Otevři svou pipeline s Whisper + Piper (nebo vytvoř novou).
   - Jako **Konverzačního agenta** nastav **LexiAssist** a ulož.
3. **Nastav příkazy a vyber entity:**
   - V postranním menu Home Assistantu klikni na **LexiAssist**.
   - V sekci **Příkazy** klikni na doménu v seznamu nebo na **+ Nový příkaz** a nastav slovesa pro domény (`light`, `switch`, `lock`, `cover`, `climate`…). Pokud chceš provádět potichu, nech odpověď prázdnou.
   - V sekci **Entity** klikni na **+ Nová entita**, vyhledej entitu, zvol **Aktivní ovládání**, **Přímá fráze** (automaticky pro `script.*`, `scene.*`, `button.*` a `automation.*`) nebo **Pasivní senzor**, přidej aliasy/fráze a volitelnou odpověď a klikni na **Uložit a přestavět** v horní liště.
   - Barvy, jas, efekty a režimy nastavíš v **Příkazy atributů**, příkazy pro více entit ve **Skupinové příkazy**.
   - Co psát do jednotlivých polí, najdeš v **Návodu k panelu** níže.
   - **Živý hlasový tester** přímo v panelu zkouší fráze naostro nebo jen nanečisto.

### Volitelně: vygenerované automatizace YAML
Pokud chceš vygenerované automatizace `trigger: conversation` načíst i do automatizací Home Assistantu, přidej do `configuration.yaml` tento řádek:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Poznámka:** u středních a velkých nastavení (1 000+ kombinací) doporučujeme používat **LexiAssist jako konverzačního agenta** bez `!include` YAML souboru (viz Výkon níže).

---

## Návod k panelu: co napsat do každé sekce

LexiAssist gramatiku nehádá. Zná jen tvary, které napíšeš. V jazycích s pády (čeština, slovenština, polština, chorvatština, ruština, ukrajinština, částečně němčina) se tatáž věc říká v různých tvarech podle věty: *zrcadlo* / *jas zrcadla* / *nad zrcadlem*. **Napiš každý tvar, který opravdu říkáš.** Příklady níže ukazují stejné nastavení v několika jazycích, aby bylo vidět, který tvar patří do kterého pole.

Obecná pravidla pro všechny sekce:

- Fráze a aliasy odděluj čárkou.
- Při porovnání se ignorují velká písmena a diakritika (*lampu v loznici* = *lampu v ložnici*) a výplňová slova z **Příkazy → ⚙ Nastavení enginu a záložního agenta** (*prosím*, *mi*…) se před porovnáním vynechají.
- Prázdná hlasová odpověď = provedení potichu.
- Nic neplatí, dokud neklikneš na **Uložit a přestavět** v horní liště. Neuložené změny označí **•** na tlačítku a prohlížeč tě upozorní, pokud stránku před uložením zavíráš nebo obnovuješ.
- Každá sekce funguje stejně: vlevo seznam uložených položek (posouvá se jen on), vpravo editor. Nové položky vznikají přímo v seznamu a jsou označené **nová** — žádná vyskakovací okna.
- **Hledání entit** všude (pole Entity ID, hledání, cílové entity skupin) bere slova v libovolném pořadí, ignoruje velká písmena a diakritiku a snese jiné koncovky: *natasha big* i *Natasi* najdou `light.big_natasha_light` s názvem *Svetlo u Natasi*. Hledá se v názvu, aliasech, místnosti a entity ID; shody v názvu jsou první.

### Entity

Klikni na **+ Nová entita**: v seznamu se objeví nová položka označená **nová** a vpravo se otevře editor. Do **Entity ID** napiš pár slov a vyber entitu ze svého Home Assistantu; režim se předvolí podle domény (skripty a scény → přímá fráze, senzory → pasivní senzor) a změníš ho v **Režim chování**.

**Aktivní ovládání (sloveso + entita)** — slovesa jsou ze sekce **Příkazy**, názvy entity odtud. LexiAssist je spojí v obou pořadích (*rozsviť lampu*, *lampu rozsviť*).

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Vyslovovaný název | lampu v ložnici | spálňovú lampu | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Skloňované aliasy | lampu v ložnici, ložnicovou lampu, lampu | spálňovú lampu, lampu v spálni, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Volitelná hlasová odpověď | Rozsvěcím {spoken_label}. | Zapínam {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Řekneš** | *rozsviť lampu v ložnici* | *zažni spálňovú lampu* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Jen český nominativ *lampa v ložnici* na *rozsviť lampu v ložnici* nestačí (nanejvýš ho zachytí přibližné porovnání) — po slovese říkáš akuzativ, takže ten je třeba napsat. Německé členy (*die*, *den*, *der*) jsou výplňová slova, takže stačí *Schlafzimmerlampe*.

**Přímá celá fráze (skript / scéna / vlastní příkaz)** — napiš celé věty; sloveso ze sekce Příkazy se nepřidává.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Celé hlasové fráze | ukliď kuchyň, vysaj kuchyň | uprac kuchyňu, povysávaj kuchyňu | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Volitelná hlasová odpověď | Uklízím kuchyň. | Upratujem kuchyňu. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Pasivní senzor (přímá odpověď se {state})** — samotná fráze přečte senzor, sloveso není potřeba. `{state}` je aktuální hodnota.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Spouštěcí fráze | teplota v ložnici, jaká je teplota v ložnici | teplota v spálni, aká je teplota v spálni | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Hlasová odpověď | V ložnici je {state} stupňů. | V spálni je {state} stupňov. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist před každou frázi přidá i otázky ze sekce **Příkazy** (*jaká je teplota v ložnici*). Fráze, která už je otázkou (začíná tázacím slovem jako *jaká* nebo obsahuje *jaká je*), nedostane žádnou, takže *jaká je jaká je teplota* nikdy nevznikne. Pokud jsou všechny tvé fráze celé otázky, odškrtni **Ptát se i otázkami ze sekce Příkazy**.

Další nástroje v této sekci: hledání (*Hledat entitu nebo alias*), **Řadit**, filtr režimu a **Duplikovat** — zkopíruje entitu se všemi nastaveními; v kopii pak vyber jinou entitu v *Entity ID* a uprav aliasy. Uložení nezměněné kopie ukáže upozornění na duplicitu.

### Skupinové příkazy

Jedna fráze pro více entit najednou — bez HA skupin a cíle mohou míchat domény: světla, vypínače, ventilátory, `input_boolean`, přehrávače, klimatizace, zvlhčovače, ohřívače vody, ovladače, sirény, kamery, automatizace a skripty. Klikni na **+ Nový skupinový příkaz**.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Fráze příkazu | zhasni všechno, jdu spát | zhasni všetko, idem spať | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Akce | Vypnout | Vypnout | Vypnout | Vypnout | Vypnout |
| Cílové entity | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |
| Volitelná hlasová odpověď | Zhasínám všechno. | Zhasínam všetko. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist zavolá pro každou doménu její vlastní službu (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …) najednou. **Přepnout** se nabízí jen pro domény, které ho podporují; entity, které zvolenou akci neumí, jsou v seznamu šedé, a pokud už jsou vybrané, ukáže se upozornění. Vypnutí `automation` ji deaktivuje (ukáže se upozornění). Scény vypnout nejde, proto se nenabízejí — pro scénu použij entitu v režimu přímé fráze. Tlačítka domén nad seznamem zobrazí jen jednu doménu; hledání funguje podle názvu, místnosti nebo entity ID v libovolném pořadí. Skupinové příkazy ze starších verzí (světla / vypínače zap./vyp.) se převedou automaticky.

### Příkazy atributů

Příkazy, které nastavují **hodnotu**: barvu, jas, efekt, režim klimatizace / předvolbu / ventilátor, teplotu, polohu žaluzií, zdroj přehrávače… Klikni na **+ Nový příkaz atributu**, vyber entitu a atribut, který podporuje.

> **Hlasové fráze jsou celé fráze i s názvem entity.** Jen *jas* nestačí — napiš *zrcadlo jas*, *jas zrcadla*, … ve všech tvarech, jak říkáš. Hodnotu (číslo nebo položku ze seznamu) přidá LexiAssist.

**Číselné atributy** (jas %, teplota, poloha) — číslo řekneš kdekoli ve větě, s `%` / *procent* / *stupňů* nebo bez.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribut | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas |
| Hlasové fráze | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Hlasová odpověď | Jas zrcadla je {number} %. | Jas zrkadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Řekneš** | *jas zrcadla 40 procent* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Atributy se seznamem** (barva, efekt, režimy) — hodnotu řekneš za frází nebo před ní. Doprostřed ji dáš značkou `{value}` ve frázi. Hodnoty nabízí entita (např. její `effect_list`), vestavěná databáze (barvy, režimy…) nebo je přidáš ručně; každá hodnota může mít vlastní vyskloňované aliasy.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribut | `light.tree` · Barva | `light.tree` · Barva | `light.tree` · Barva | `light.tree` · Barva | `light.tree` · Barva |
| Hlasové fráze | barva stromečku, stromeček barva, rozsviť stromeček {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Hodnota `green` → aliasy | zelená, zeleně, na zeleno | zelená, na zeleno, zelenú | zielony, na zielono | grün | green |
| Hlasová odpověď | Stromeček svítí {option}. | Stromček svieti {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Řekneš** | *barva stromečku zelená* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

Odpověď píšeš sám jako celou větu: `{number}` = vyslovené číslo, `{option}` = hodnota tak, jak jsi ji řekl. Rámeček **Příklady vět:** pod editorem ukáže pár vět, kterým příkaz rozumí.

**Tlačítka dálkového ovladače** (`remote.*`, např. Android TV) — vyber atribut **Dálkový ovladač (send_command)**. Volá `remote.send_command` s hodnotou jako `command`. Klikni na **📚 Načíst z databáze** a přidají se běžná tlačítka s aliasy v tvém jazyce (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, šipky, OK, PLAY / PAUSE), nebo ručně dopiš názvy tlačítek svého ovladače. Odpověď je předvoleně prázdná (potichu).

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribut | `remote.android_tv` · Dálkový ovladač | `remote.android_tv` · Dálkový ovladač | `remote.android_tv` · Dálkový ovladač | `remote.android_tv` · Dálkový ovladač | `remote.android_tv` · Dálkový ovladač |
| Hlasové fráze | televize, televizi | televízor, telku, android tv | telewizor | Fernseher | tv, the tv |
| Hodnota `MUTE` → aliasy | ztlum, ztiš, vypni zvuk | stlm, stíš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Hodnota `VOLUME_UP` → aliasy | hlasitěji, zesil | hlasnejšie, zosilni | głośniej, podgłośnij | lauter | volume up, louder |
| **Řekneš** | *ztlum televizi* | *stíš televízor*, *telku hlasnejšie* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Příkazy

Vyslovená slovesa pro příkazy typu zapnout / vypnout podle domén, které používají entity v režimu **Aktivní ovládání**. Domény jsou vlevo s náhledem sloves; klikni na doménu a uprav ji vpravo. **+ Nový příkaz** přidá vlastní příkaz do otevřené domény; **+ Jiná doména** otevře libovolnou jinou doménu z tvého Home Assistantu.

| Pole | 🇨🇿 čeština | 🇸🇰 slovenština | 🇵🇱 polština | 🇩🇪 němčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| `light.turn_on` aliasy | rozsviť, zapni, zažni | zažni, zasvieť, zapni, rozsvieť | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| `light.turn_off` aliasy | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| `cover.close_cover` aliasy | zavři, zatáhni | zatvor, zavri, zatiahni | zamknij, zasłoń | zu, schließen | close, shut |
| Výchozí hlasová odpověď | Rozsvěcím {spoken_label}. | Zapínam {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Slovesa jsou v rozkazovacím způsobu a s entitou se nemění; pád nesou aliasy entity. Odpověď nastavená u entity v **Entity** má přednost před výchozí. Vlastní příkaz přidá libovolnou jinou službu Home Assistantu s datovou šablonou v JSON. **⚙ Nastavení enginu a záložního agenta** (jazykový balík, záložní AI agent, výplňová slova, systémové odpovědi, ignorování diakritiky, přibližné porovnání) je první položka seznamu.

### Kombinace

Přehled všech frází, které LexiAssist vygeneroval (fráze → entita → akce → typ → odpověď), a vygenerovaný `lexi_assist_automations.yaml` s tlačítkem **Kopírovat YAML**. Tady zkontroluješ, jestli je tvar, který říkáš, v seznamu.

- **Hledání** hledá ve frázi, entitě, akci a odpovědi (slova v libovolném pořadí, bez diakritiky).
- Filtr **zdroje**: vše, entity, skupinové příkazy nebo příkazy atributů. **Jen kolize** ukáže fráze, které vedou na více cílů — jednu z nich přejmenuj. Klik na **Kolize v indexu** nahoře otevře tento filtr přímo.
- **Vypnout** u fráze ji označí jako nesmyslnou (např. špatný slovosled nebo *jaký je teplota*). Po **Uložit a přestavět** ji LexiAssist už nerozpozná a není ani v YAML. **Vypnuté (N)** ukáže tyto fráze; **Obnovit** frázi vrátí.
- **Řadit** podle fráze A–Z / Z–A, entity, akce / domény, typu shody nebo od nejnovějších / nejstarších (podle toho, kdy byla entita či příkaz vytvořena).
- Řádek pod lištou ukazuje, kolik frází je zobrazených z kolika nalezených a z celkového počtu; hlavička tabulky při posouvání zůstává na místě.

### Živý hlasový tester

Napiš větu přesně tak, jak by ji napsal Whisper. **Zkušební shoda** ukáže, co by se našlo (typ shody, entita, data služby, odpověď), bez zásahu do zařízení; **Spustit v HA** ji provede. *Žádná lokální shoda* znamená, že napsaný tvar není v **Kombinace** — doplň chybějící tvar do aliasů nebo frází.

---

## Hybridní režim: nejdřív lokální slovník → potom AI agent

LexiAssist je navržený jako **velmi rychlý lokální směrovač před tvým AI agentem** (OpenAI, Google Gemini, Ollama, Claude nebo vestavěný Home Assistant Assist):

```text
Hlas → Whisper (STT) → LexiAssist (< 1 ms lokální kontrola)
                          ├── SHODA     → provede službu HA / přečte senzor → Piper hned odpoví (AI se nevolá)
                          └── BEZ SHODY → pošle celý požadavek záložnímu AI agentovi → Piper řekne odpověď AI
```

### Jak nastavit hybridní režim

1. **Nech svého AI agenta nainstalovaného** v Home Assistantu (např. *OpenAI Conversation*, *Google Generative AI*, *Ollama* nebo výchozí agent *Home Assistant*) — **nevybírej** ho přímo v Assist pipeline.
2. **Nastav LexiAssist jako konverzačního agenta pipeline:** **Nastavení → Hlasoví asistenti**, otevři pipeline a jako **Konverzačního agenta** nastav **LexiAssist**.
3. **Vyber záložního AI agenta v LexiAssist:**
   - Otevři **LexiAssist** v postranním menu.
   - **Příkazy → ⚙ Nastavení enginu a záložního agenta**.
   - V poli **Volitelný záložní AI konverzační agent (pokud nic nenajde lokálně)** vyber svého AI agenta (např. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` nebo `conversation.ollama_conversation`).
   - Klikni na **Uložit a přestavět**.
   - *(Záložního agenta můžeš nastavit i při přidávání integrace nebo v **Nastavení → Zařízení a služby → LexiAssist → Konfigurovat**.)*

Odteď každý běžný příkaz z tvého slovníku běží lokálně za **< 1 ms** bez čekání na AI a bez nákladů na tokeny, a otevřené otázky či neznámé příkazy plynule přejdou na AI agenta.

---

## Výkon, škálování a stabilita Home Assistantu

Častá otázka je, jestli tisíce vygenerovaných kombinací nezpomalí Home Assistant. Krátká odpověď: **pro běžnou domácnost nemá LexiAssist na Home Assistant prakticky žádný vliv.**

### 1. Tři různé časy — a který z nich pocítíš

| Co | Kdy běží | Na čem závisí |
| :--- | :--- | :--- |
| **Přestavění při uložení** (kompilace indexu) | Jen když klikneš na **Uložit a přestavět** nebo při startu Home Assistantu | Na počtu kombinací — to je zpráva *„Uloženo — 491 kombinací, index zkompilován za 40 ms“* |
| **Přesná shoda / bez výplňových slov / s číslem** | Při každém hlasovém příkazu | Prakticky na ničem: vyhledání v hash tabulce `O(1)` |
| **Přibližné porovnání** | Jen když věta nemá přesnou shodu (překlep, otázka pro AI) a přibližné porovnání je zapnuté | Na počtu kombinací |

Čas zobrazený po uložení tedy **není** čas hlasového příkazu — je to jednorázová cena za sestavení indexu. Hlasový příkaz, který je ve slovníku, se najde za pár mikrosekund.

### 2. Naměřené hodnoty

Měřeno s LexiAssist 1.3.4 na stolním PC (Python 3.11), názvy entit ze slabik, přibližné porovnání zapnuté. Raspberry Pi 4 nebo malý počítač s Celeronem je typicky **3–5× pomalejší** (při vytíženém systému až ~8×) — uvedeno jako odhad.

| Kombinace | Přestavění při uložení — PC | Přestavění — Pi 4 (odhad) | Přesná shoda | Přibližné porovnání (překlep) — PC | Přibližné — Pi 4 (odhad) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Věta, která ve slovníku vůbec není (např. otázka pro AI agenta), se díky rychlé předkontrole odmítne za ~1–2 ms i při 30 000 kombinacích. Verze 1.3.4 zrychlila přibližné porovnání 5–9× a přestavění asi 2× oproti 1.3.3, se stejnými výsledky.

### 3. Kdy velký slovník hraje roli
- **Přibližné porovnání:** nad ~15 000 kombinací na Raspberry Pi může překlep stát několik set milisekund. Pokud ti to vadí, vypni *Povolit lokální přibližné porovnávání pro drobné překlepy Whisperu* — přesná shoda zůstane okamžitá.
- **Ruční `!include` souboru `lexi_assist_automations.yaml`:** Home Assistant při restartu/načtení kompiluje každé pravidlo `trigger: conversation`; více než 2 000–5 000 z nich zpomalí restarty. Používej raději **LexiAssist jako konverzačního agenta** (výchozí režim).

### Jak mít slovník štíhlý a rychlý
- **Přidávej jen entity, které opravdu ovládáš hlasem** — nepotřebuješ všech 400 diagnostických entit z HA.
- **Vyhni se zbytečným kombinacím s `{area}`**, pokud aliasy už obsahují místnost (např. alias *„lampu v ložnici“* — pole místnosti nech prázdné).
- **Používej LexiAssist jako konverzačního agenta** místo načítání tisíců triggerů přes `lexi_assist_automations.yaml`.

## Ikona integrace

LexiAssist obsahuje průhledné PNG ikony v `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) pro lokální podporu ikon vlastních integrací v Home Assistantu. Pro starší verze Home Assistantu, které berou ikony z `brands.home-assistant.io`, můžeš `assets/icon.png` a `assets/icon@2x.png` poslat do `home-assistant/brands` pod `custom_integrations/lexi_assist/`.

---

## Shrnutí balíku

- **Režim:** čisté vydání pro HACS (žádné přednastavené entity, automatická volba jazyka)
- **Startovací jazyky:** slovenština (`sk`), čeština (`cs`), polština (`pl`), němčina (`de`), maďarština (`hu`), chorvatština (`hr`), nizozemština (`nl`), italština (`it`), francouzština (`fr`), angličtina (`en`), ruština (`ru`), ukrajinština (`uk`), španělština (`es`), portugalština (`pt`) a Vlastní (`custom`)
- **Přednastavené skupiny příkazů:** 10
- **Přednastavené entity:** 0
- **Kombinace:** zkompilují se při uložení (pár ms pro běžnou domácnost), hned jak přidáš entity
