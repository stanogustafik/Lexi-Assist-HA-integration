<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — hlasový slovník pre Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 **Slovenčina** · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** je vlastná integrácia a panel v bočnom menu Home Assistant, vďaka ktorým je lokálny **Home Assistant Assist (Whisper + Piper)** rýchly a spoľahlivý v **akomkoľvek jazyku** — najmä v jazykoch so skloňovaním a časovaním, ako je slovenčina, čeština, poľština, nemčina, maďarčina, chorvátčina a ďalšie.

> Tento preklad sa riadi anglickým [README.md](README.md), ktorý je hlavnou verziou. Zoznam zmien ([CHANGELOG.md](CHANGELOG.md)) je po anglicky.

---

## Prečo LexiAssist vznikol

Vstavaný hlasový asistent Home Assistant funguje dobre po anglicky, kde podstatné mená takmer nemenia tvar (*„turn on bedroom lamp“*). V jazykoch so skloňovaním však narazíš na nepríjemnú voľbu:

1. **Vstavané lokálne intenty zlyhávajú na skloňovaní a prirodzenej reči:** podstatné mená menia koncovky podľa pádu (*lampa → lampu, spálňová lampa → spálňovú lampu*), slovesá majú viacero bežných synoným (*zažni, zasvieť, zapni, rozsvieť*) a zariadenia majú technické entity ID (napr. `switch.christmas_tree` alebo `light.pc_lamp_zb`), ktoré nezodpovedajú tomu, ako doma hovoríš.
2. **Posielať všetko AI / LLM agentovi je pomalé:** LLM gramatiku zvládne, ale pridá **2–6 sekúnd čakania** len na zapnutie lampy alebo zistenie teploty v spálni — a často potrebuje cloudové API alebo silné lokálne GPU.

**LexiAssist túto voľbu ruší.** Každý používateľ si vytvorí vlastný slovník príkazov, vyskloňovaných aliasov entít a hlasových odpovedí pre svoj jazyk a domácnosť. Bežné príkazy sa vykonajú **100 % lokálne za menej ako 1 milisekundu** a neznáme otázky môžu voliteľne ísť AI agentovi.

---

## Koľko času a peňazí ušetrí

V **hybridnom režime** LexiAssist vybaví bežné príkazy, ktoré pozná, a AI agentovi pošle len zvyšok. Každý príkaz vybavený lokálne ušetrí čas premýšľania AI aj tokeny jednej požiadavky. Home Assistant posiela AI pri **každej** požiadavke inštrukcie, nástroje a zoznam vystavených entít, takže aj *„zažni lampu“* stojí tisíce tokenov.

| Domácnosť | Príkazov za deň | Ušetrený čas za deň | Ušetrený čas za mesiac | Ušetrené tokeny za deň | Ušetrené tokeny za mesiac | Ušetrené za AI za mesiac* |
|---|---|---|---|---|---|---|
| Malá (byt, ~30 entít) | 15 | ~45 s | ~23 min | ~75 000 | ~2,3 mil. | ~0,20–3,40 $ |
| Stredná (dom, ~100 entít) | 40 | ~2 min | ~1 h | ~200 000 | ~6 mil. | ~0,60–9 $ |
| Veľká (smart dom, 200+ entít) | 100 | ~5 min | ~2,5 h | ~500 000 | ~15 mil. | ~1,50–22,50 $ |

**Sú to odhady, nie merania.** Predpoklady:

- príkazy v tabuľke sú tie, ktoré LexiAssist pozná (ostatné idú naďalej do AI);
- AI agent odpovedá približne **3 s**, LexiAssist pod 1 ms (prevod reči na text a text na reč trvá v oboch prípadoch rovnako);
- jedna požiadavka na AI má okolo **5 000 vstupných tokenov** — toľko hlásia používatelia Home Assistant pri približne 100 vystavených entitách; menej entít znamená menej tokenov, viac entít oveľa viac;
- *cena: **0,10–1,50 $ za milión vstupných tokenov**, bežné rozpätie malých a stredných cloudových modelov v roku 2026 (výstupné tokeny nezapočítané). Ceny sa menia, over si ich u svojho poskytovateľa. S lokálnym modelom (Ollama, llama.cpp) šetríš namiesto peňazí čas GPU a elektrinu.

A mimo čísel: lokálne príkazy fungujú, aj keď vypadne internet alebo AI služba, a nič z toho, čo doma povieš, neodíde z domu.

---

## Čo LexiAssist robí

- **Aliasy príkazov pre domény:** vlastné vyslovené slovesá pre ľubovoľnú službu Home Assistant, napríklad:
  - `light.turn_on` → *zažni, zasvieť, zapni, rozsvieť*
  - `light.turn_off` → *zhasni, vypni*
  - `lock.unlock` → *odomkni, otvor*
  - `cover.close_cover` → *zatvor, zavri, zatiahni*
- **Vyskloňované aliasy entít:** vyber skutočnú entitu priamo zo svojho Home Assistant a zadaj presne tie tvary, ktoré hovoríš (napr. `light.pc_lamp_zb` → *spálňovú lampu, lampu v spálni*; `switch.christmas_tree` → *vianočný stromček, stromček*).
- **Aktívne ovládanie, priame frázy, skupinové príkazy a pasívne senzory:**
  - **Aktívne ovládanie:** spojí slovesá domény s aliasmi entity (`akcia + entita`), zavolá službu Home Assistant a povie voliteľnú odpoveď (alebo nič, ak je prázdna).
  - **Skupinové príkazy:** najprv hlasový príkaz, potom *Zapnúť*, *Vypnúť* alebo *Prepnúť* a cieľové entity — môžu byť zo svetiel, vypínačov, ventilátorov, prehrávačov, klimatizácie, skriptov a ďalších domén so zapínaním. HA skupiny netreba.
  - **Priama celá fráza (skripty, scény):** celé vety priamo pre skript, scénu, tlačidlo či entitu bez slovesa (napr. `script.vacuum_kitchen` → *„uprac kuchyňu“*).
  - **Pasívny senzor:** fráza **bez slovesa** prečíta stav senzora (napr. *„teplota v spálni“* povie aktuálnu hodnotu `sensor.bedroom_temperature`).
- **Príkazy atribútov (farba, jas, efekty, režimy, teplota…):** samostatná sekcia pre celé hlasové príkazy, ktoré menia jeden atribút jednej entity. Vyber entitu a atribút, ktorý podporuje, napíš celé frázy (s názvom entity) a vyber hodnoty:
  - *farba stromčeka zelená* → `light.turn_on` s `color_name: green`
  - *efekt stromčeka let it snow* → `light.turn_on` s `effect: Let it snow` (napr. svetelné reťaze Govee)
  - *nastav jas zrkadla na 50 %* → `light.turn_on` s `brightness_pct: 50`
  - *kúrenie v kuchyni vyhrievanie* → `climate.set_hvac_mode` s `hvac_mode: heat`
  - Pokrýva režimy a teplotu klimatizácie, farbu/efekt/jas svetiel, zdroj a zvukový režim prehrávačov, výkon vysávača, polohu žalúzií, rýchlosť a predvoľbu ventilátora, zvlhčovač, ohrievač vody, `select` / `input_select`, `number` / `input_number` a **vlastnú službu** na všetko ostatné.
  - Hodnotu povieš za frázou alebo pred ňou; doprostred ju dáš značkou `{value}` (*zasvieť {value} stromček*). Čísla môžeš povedať kdekoľvek vo vete.
  - Hodnoty ponúka **samotná entita** (jej `effect_list`, `hvac_modes`, `source_list`, `options`…), **vstavaná databáza** (režimy, farby, tlačidlá ovládača s aliasmi v 12 jazykoch) alebo ich **pridáš ručne**. Každá hodnota môže mať vlastné vyskloňované aliasy.
  - Celú odpoveď si napíšeš sám; použi v nej `{option}` (hodnota tak, ako si ju povedal) alebo `{number}`.
- **Tlačidlá diaľkového ovládača:** pošli tlačidlá ako *MUTE* či *VOLUME_UP* entitám `remote.*` (napr. Android TV) frázami ako *stíš televízor*.
- **Inteligentné hľadanie, duplikovanie a kontrola duplicít:** entity nájdeš podľa názvu, miestnosti, aliasu alebo entity ID so slovami v ľubovoľnom poradí (bez ohľadu na diakritiku a koncovky), entitu či príkaz zduplikuješ jedným klikom a pred uložením kolidujúcich fráz dostaneš upozornenie.
- **Vlastné príkazy pre ľubovoľnú doménu:** ľubovoľná služba Home Assistant s dátovou šablónou v JSON.
- **Preložený panel:** angličtina, slovenčina, čeština, poľština, chorvátčina, nemčina, holandčina, francúzština, taliančina, ruština a ukrajinčina (podľa jazyka profilu v Home Assistant, prepínateľné v hornej lište).
- **Aktualizácie bez straty dát:** všetko, čo nastavíš, je uložené v `.storage/lexi_assist_workspace` a zostane zachované pri každej aktualizácii cez HACS.
- **Natívny panel v bočnom menu:** pridávaj, upravuj a skúšaj frázy priamo v Home Assistant — zmeny platia hneď, **bez reštartu**.

---

## Ako to funguje

### 1. Automatické skladanie fráz
Nemusíš ručne písať desiatky automatizácií. Pri uložení LexiAssist vygeneruje všetky zmysluplné kombinácie:

| Príkaz domény (`light.turn_on`) | × | Aliasy entity (`light.pc_lamp_zb`) | → | Vygenerované hlasové príkazy |
| :--- | :-: | :--- | :-: | :--- |
| `zažni`, `zasvieť`, `zapni`, `rozsvieť` | × | `spálňovú lampu`, `lampu v spálni` | → | *zažni spálňovú lampu*, *zažni lampu v spálni*, *zasvieť spálňovú lampu*, *zapni lampu v spálni*, *rozsvieť spálňovú lampu*, … (8 presných fráz) |

### 2. Štvorstupňové lokálne vyhľadávanie pod milisekundu
Keď Whisper prepíše tvoj hlas a pošle text do **LexiAssist**, engine ho vyrieši lokálne v **< 1 ms** v štyroch krokoch:

1. **Presné vyhľadanie v hash tabuľke O(1)** (voliteľne bez diakritiky, takže *zazni spalnovu lampu* = *Zažni spálňovú lampu*).
2. **Odstránenie zdvorilostných a výplňových slov** (*prosím, mi, teraz…*), takže *„Zažni mi prosím spálňovú lampu“* sa stále nájde presne.
3. **Vytiahnutie čísla** (percentá jasu, teplota termostatu).
4. **Voliteľné približné porovnanie** (zachytí drobné preklepy Whisperu podľa nastaviteľného prahu).

Ak veta **nie je** v tvojom slovníku (napr. *„Aká je vzdialenosť k Mesiacu?“*), LexiAssist ju môže poslať **voliteľnému záložnému AI agentovi** — domov ovládaš okamžite lokálne a na všetko ostatné máš AI.

### 3. Dvojité vykonanie v Home Assistant
- **Hlavné (bez konfigurácie):** LexiAssist registruje natívnu `ConversationEntity`. Keď ju vyberieš v Assist pipeline, priamo volá služby a číta stavy senzorov.
- **Doplnkové (automatická synchronizácia YAML):** pri štarte a pri každom **Uložiť a prebudovať** zapíše LexiAssist aj natívne automatizácie `trigger: conversation` (so `set_conversation_response`) do `/config/lexi_assist_automations.yaml`.

---

## Funguje v každom jazyku

LexiAssist deklaruje podporu `MATCH_ALL` a plnú Unicode normalizáciu, takže funguje v **každom jazyku**, ktorý zvládne tvoj Whisper/STT a Piper/TTS:

- **Automatická voľba jazyka:** pri pridaní integrácie LexiAssist zistí jazyk tvojej **Assist pipeline (STT/TTS)** (inak systémový jazyk HA) a predvyberie zodpovedajúci jazykový balík.
- **Pribalené štartovacie balíky:** **slovenčina, čeština, poľština, nemčina, maďarčina, chorvátčina, holandčina, taliančina, francúzština, angličtina, ruština, ukrajinčina, španielčina a portugalčina**, plus **Vlastný / prázdny** pre ľubovoľný iný jazyk. Každý balík má bežné slovesá (svetlá, vypínače, zámky, rolety, otázky na senzory), výplňové slová vrátane členov (*de, het, een* · *il, la, l’* · *le, la, les, l’*) a hlasové odpovede.
- **Jednoduché príspevky:** všetky balíky sú v `custom_components/lexi_assist/language_presets.json` — nový jazyk je len nový záznam v JSON.

---

## Inštalácia

### Možnosť A: cez HACS (odporúčané)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Alebo ručne v HACS:
1. V Home Assistant otvor **HACS → Integrations**.
2. Klikni na **⋮** vpravo hore a vyber **Custom repositories**.
3. Vlož `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, kategória **Integration**, klikni **Add**.
4. Nájdi **LexiAssist Voice Lexicon**, klikni **Download** a **reštartuj Home Assistant**.

### Možnosť B: ručná inštalácia

1. Skopíruj priečinok `custom_components/lexi_assist` do konfiguračného priečinka Home Assistant:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Reštartuj Home Assistant**.

---

## Prvé nastavenie a prepojenie s Assist

1. **Pridaj integráciu:**
   - **Nastavenia → Zariadenia a služby → + Pridať integráciu**, vyhľadaj **LexiAssist Voice Lexicon**.
   - Potvrď alebo zmeň predvybraný **štartovací jazyk hlasových príkazov** (zistený z Assist pipeline — alebo **Custom / Empty Starter** pre začiatok od nuly).
   - Voliteľne zadaj záložného AI agenta (napr. `conversation.openai_conversation`) alebo nechaj prázdne pre 100 % lokálny režim.
2. **Prepoj s hlasovou pipeline:**
   - **Nastavenia → Hlasoví asistenti**.
   - Otvor svoju pipeline s Whisper + Piper (alebo vytvor novú).
   - Ako **Konverzačného agenta** nastav **LexiAssist** a ulož.
3. **Nastav príkazy a vyber entity:**
   - V bočnom menu Home Assistant klikni na **LexiAssist**.
   - V sekcii **Príkazy** klikni na doménu v zozname alebo na **+ Nový príkaz** a nastav slovesá pre domény (`light`, `switch`, `lock`, `cover`, `climate`…). Ak chceš vykonávať potichu, nechaj odpoveď prázdnu.
   - V sekcii **Entity** klikni na **+ Nová entita**, vyhľadaj entitu, zvoľ **Aktívne ovládanie**, **Priama fráza** (automaticky pre `script.*`, `scene.*`, `button.*` a `automation.*`) alebo **Pasívny senzor**, pridaj aliasy/frázy a voliteľnú odpoveď a klikni na **Uložiť a prebudovať** v hornej lište.
   - Farby, jas, efekty a režimy nastavíš v **Príkazy atribútov**, príkazy pre viac entít v **Skupinové príkazy**.
   - Čo vpisovať do jednotlivých polí, nájdeš v **Návode k panelu** nižšie.
   - **Živý hlasový tester** priamo v paneli skúša frázy naostro alebo len naoko.

### Voliteľne: vygenerované automatizácie YAML
Ak chceš vygenerované automatizácie `trigger: conversation` načítať aj do automatizácií Home Assistant, pridaj do `configuration.yaml` tento riadok:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Poznámka:** pri stredných a veľkých nastaveniach (1 000+ kombinácií) odporúčame používať **LexiAssist ako konverzačného agenta** bez `!include` YAML súboru (pozri Výkon nižšie).

---

## Návod k panelu: čo vpísať do každej sekcie

LexiAssist gramatiku nehádže. Pozná len tvary, ktoré napíšeš. V jazykoch s pádmi (slovenčina, čeština, poľština, chorvátčina, ruština, ukrajinčina, čiastočne nemčina) sa tá istá vec hovorí v rôznych tvaroch podľa vety: *zrkadlo* / *jas zrkadla* / *nad zrkadlom*. **Napíš každý tvar, ktorý naozaj hovoríš.** Príklady nižšie ukazujú to isté nastavenie vo viacerých jazykoch, aby bolo vidieť, ktorý tvar patrí do ktorého poľa.

Všeobecné pravidlá pre všetky sekcie:

- Frázy a aliasy oddeľuj čiarkou.
- Pri porovnávaní sa ignorujú veľké písmená a diakritika (*spalnovu lampu* = *spálňovú lampu*) a výplňové slová z **Príkazy → ⚙ Nastavenia enginu a záložného agenta** (*prosím*, *mi*…) sa pred porovnaním vynechajú.
- Prázdna hlasová odpoveď = vykonanie potichu.
- Nič neplatí, kým neklikneš na **Uložiť a prebudovať** v hornej lište. Neuložené zmeny označí **•** na tlačidle a prehliadač ťa upozorní, ak stránku pred uložením zatváraš alebo obnovuješ.
- Každá sekcia funguje rovnako: vľavo zoznam uložených položiek (posúva sa len on), vpravo editor. Nové položky vznikajú priamo v zozname a sú označené **nová** — žiadne vyskakovacie okná.
- **Hľadanie entít** všade (pole Entity ID, hľadanie, cieľové entity skupín) berie slová v ľubovoľnom poradí, ignoruje veľké písmená a diakritiku a znesie iné koncovky: *natasha big* aj *Natasi* nájdu `light.big_natasha_light` s názvom *Svetlo u Natasi*. Hľadá sa v názve, aliasoch, miestnosti a entity ID; zhody v názve sú prvé.

### Entity

Klikni na **+ Nová entita**: v zozname sa objaví nová položka označená **nová** a vpravo sa otvorí editor. Do **Entity ID** napíš pár slov a vyber entitu zo svojho Home Assistant; režim sa predvolí podľa domény (skripty a scény → priama fráza, senzory → pasívny senzor) a zmeníš ho v **Režim správania**.

**Aktívne ovládanie (sloveso + entita)** — slovesá sú zo sekcie **Príkazy**, názvy entity odtiaľto. LexiAssist ich spojí v oboch poradiach (*zažni lampu*, *lampu zažni*).

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Vyslovovaný názov | spálňovú lampu | lampu v ložnici | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Skloňované aliasy | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Voliteľná hlasová odpoveď | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Povieš** | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Len slovenský nominatív *spálňová lampa* na *zažni spálňovú lampu* nestačí (nanajvýš ho zachytí približné porovnanie) — po slovese hovoríš akuzatív, takže ten treba napísať. Nemecké členy (*die*, *den*, *der*) sú výplňové slová, takže stačí *Schlafzimmerlampe*.

**Priama celá fráza (skript / scéna / vlastný príkaz)** — napíš celé vety; sloveso zo sekcie Príkazy sa nepridáva.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Celé hlasové frázy | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Voliteľná hlasová odpoveď | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Pasívny senzor (priama odpoveď so {state})** — samotná fráza prečíta senzor, sloveso netreba. `{state}` je aktuálna hodnota.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Spúšťacie frázy | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Hlasová odpoveď | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist pred každú frázu pridá aj otázky zo sekcie **Príkazy** (*aká je teplota v spálni*). Fráza, ktorá už je otázkou (začína otázkovým slovom ako *aká* alebo obsahuje *aká je*), nedostane žiadnu, takže *aká je aká je teplota* nikdy nevznikne. Ak sú všetky tvoje frázy celé otázky, odškrtni **Pýtať sa aj otázkami zo sekcie Príkazy**.

Ďalšie nástroje v tejto sekcii: hľadanie (*Hľadať entitu alebo alias*), **Zoradiť**, filter režimu a **Duplikovať** — skopíruje entitu so všetkými nastaveniami; v kópii potom vyber inú entitu v *Entity ID* a uprav aliasy. Uloženie nezmenenej kópie ukáže upozornenie na duplicitu.

### Skupinové príkazy

Jedna fráza pre viac entít naraz — bez HA skupín a ciele môžu miešať domény: svetlá, vypínače, ventilátory, `input_boolean`, prehrávače, klimatizácie, zvlhčovače, ohrievače vody, ovládače, sirény, kamery, automatizácie a skripty. Klikni na **+ Nový skupinový príkaz**.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Frázy príkazu | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Akcia | Vypnúť | Vypnúť | Vypnúť | Vypnúť | Vypnúť |
| Cieľové entity | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |
| Voliteľná hlasová odpoveď | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist zavolá pre každú doménu jej vlastnú službu (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …) naraz. **Prepnúť** sa ponúka len pre domény, ktoré ho podporujú; entity, ktoré zvolenú akciu nevedia, sú v zozname sivé a ak už sú vybrané, ukáže sa upozornenie. Vypnutie `automation` ju deaktivuje (ukáže sa upozornenie). Scény sa vypnúť nedajú, preto sa neponúkajú — pre scénu použi entitu v režime priamej frázy. Tlačidlá domén nad zoznamom zobrazia len jednu doménu; hľadanie funguje podľa názvu, miestnosti alebo entity ID v ľubovoľnom poradí. Skupinové príkazy zo starších verzií (svetlá / vypínače zap./vyp.) sa prevedú automaticky.

### Príkazy atribútov

Príkazy, ktoré nastavujú **hodnotu**: farbu, jas, efekt, režim klimatizácie / predvoľbu / ventilátor, teplotu, polohu žalúzií, zdroj prehrávača… Klikni na **+ Nový príkaz atribútu**, vyber entitu a atribút, ktorý podporuje.

> **Hlasové frázy sú celé frázy aj s názvom entity.** Len *jas* nestačí — napíš *zrkadlo jas*, *jas zrkadla*, … vo všetkých tvaroch, ako hovoríš. Hodnotu (číslo alebo položku zo zoznamu) pridá LexiAssist.

**Číselné atribúty** (jas %, teplota, poloha) — číslo povieš kdekoľvek vo vete, s `%` / *percent* / *stupňov* alebo bez.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribút | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas | `light.mirror` · Jas |
| Hlasové frázy | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Hlasová odpoveď | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Povieš** | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Atribúty so zoznamom** (farba, efekt, režimy) — hodnotu povieš za frázou alebo pred ňou. Doprostred ju dáš značkou `{value}` vo fráze. Hodnoty ponúka entita (napr. jej `effect_list`), vstavaná databáza (farby, režimy…) alebo ich pridáš ručne; každá hodnota môže mať vlastné vyskloňované aliasy.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribút | `light.tree` · Farba | `light.tree` · Farba | `light.tree` · Farba | `light.tree` · Farba | `light.tree` · Farba |
| Hlasové frázy | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Hodnota `green` → aliasy | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | grün | green |
| Hlasová odpoveď | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Povieš** | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

Odpoveď píšeš sám ako celú vetu: `{number}` = vyslovené číslo, `{option}` = hodnota tak, ako si ju povedal. Rámik **Príklady viet:** pod editorom ukáže pár viet, ktorým príkaz rozumie.

**Tlačidlá diaľkového ovládača** (`remote.*`, napr. Android TV) — vyber atribút **Diaľkový ovládač (send_command)**. Volá `remote.send_command` s hodnotou ako `command`. Klikni na **📚 Načítať z databázy** a pridajú sa bežné tlačidlá s aliasmi v tvojom jazyku (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, šípky, OK, PLAY / PAUSE), alebo ručne dopíš názvy tlačidiel svojho ovládača. Odpoveď je predvolene prázdna (potichu).

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| Entita / Atribút | `remote.android_tv` · Diaľkový ovládač | `remote.android_tv` · Diaľkový ovládač | `remote.android_tv` · Diaľkový ovládač | `remote.android_tv` · Diaľkový ovládač | `remote.android_tv` · Diaľkový ovládač |
| Hlasové frázy | televízor, telku, android tv | televize, televizi | telewizor | Fernseher | tv, the tv |
| Hodnota `MUTE` → aliasy | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Hodnota `VOLUME_UP` → aliasy | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | lauter | volume up, louder |
| **Povieš** | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Príkazy

Vyslovené slovesá pre príkazy typu zapnúť / vypnúť podľa domén, ktoré používajú entity v režime **Aktívne ovládanie**. Domény sú vľavo s náhľadom slovies; klikni na doménu a uprav ju vpravo. **+ Nový príkaz** pridá vlastný príkaz do otvorenej domény; **+ Iná doména** otvorí ľubovoľnú inú doménu z tvojho Home Assistant.

| Pole | 🇸🇰 slovenčina | 🇨🇿 čeština | 🇵🇱 poľština | 🇩🇪 nemčina | 🇬🇧 angličtina |
|---|---|---|---|---|---|
| `light.turn_on` aliasy | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| `light.turn_off` aliasy | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| `cover.close_cover` aliasy | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | zu, schließen | close, shut |
| Predvolená hlasová odpoveď | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Slovesá sú v rozkazovacom spôsobe a s entitou sa nemenia; pád nesú aliasy entity. Odpoveď nastavená pri entite v **Entity** má prednosť pred predvolenou. Vlastný príkaz pridá ľubovoľnú inú službu Home Assistant s dátovou šablónou v JSON. **⚙ Nastavenia enginu a záložného agenta** (jazykový balík, záložný AI agent, výplňové slová, systémové odpovede, ignorovanie diakritiky, približné porovnávanie) je prvá položka zoznamu.

### Kombinácie

Prehľad všetkých fráz, ktoré LexiAssist vygeneroval (fráza → entita → akcia → typ → odpoveď), a vygenerovaný `lexi_assist_automations.yaml` s tlačidlom **Kopírovať YAML**. Tu skontroluješ, či je tvar, ktorý hovoríš, v zozname.

- **Hľadanie** hľadá vo fráze, entite, akcii a odpovedi (slová v ľubovoľnom poradí, bez diakritiky).
- Filter **zdroja**: všetko, entity, skupinové príkazy alebo príkazy atribútov. **Len kolízie** ukáže frázy, ktoré vedú na viac cieľov — jednu z nich premenuj. Klik na **Kolízie v indexe** hore otvorí tento filter priamo.
- **Vypnúť** pri fráze ju označí ako nezmyselnú (napr. zlý slovosled alebo *aký je teplota*). Po **Uložiť a prebudovať** ju LexiAssist už nerozpozná a nie je ani v YAML. **Vypnuté (N)** ukáže tieto frázy; **Obnoviť** frázu vráti.
- **Zoradiť** podľa frázy A–Z / Z–A, entity, akcie / domény, typu zhody alebo od najnovších / najstarších (podľa toho, kedy bola entita či príkaz vytvorená).
- Riadok pod lištou ukazuje, koľko fráz je zobrazených z koľkých nájdených a z celkového počtu; hlavička tabuľky pri posúvaní zostáva na mieste.

### Živý hlasový tester

Napíš vetu presne tak, ako by ju napísal Whisper. **Skúšobná zhoda** ukáže, čo by sa našlo (typ zhody, entita, dáta služby, odpoveď), bez zásahu do zariadení; **Spustiť v HA** ju vykoná. *Žiadna lokálna zhoda* znamená, že napísaný tvar nie je v **Kombinácie** — doplň chýbajúci tvar do aliasov alebo fráz.

---

## Hybridný režim: najprv lokálny slovník → potom AI agent

LexiAssist je navrhnutý ako **veľmi rýchly lokálny smerovač pred tvojím AI agentom** (OpenAI, Google Gemini, Ollama, Claude alebo vstavaný Home Assistant Assist):

```text
Hlas → Whisper (STT) → LexiAssist (< 1 ms lokálna kontrola)
                          ├── ZHODA    → vykoná službu HA / prečíta senzor → Piper hneď odpovie (AI sa nevolá)
                          └── BEZ ZHODY → pošle celú požiadavku záložnému AI agentovi → Piper povie odpoveď AI
```

### Ako nastaviť hybridný režim

1. **Nechaj svojho AI agenta nainštalovaného** v Home Assistant (napr. *OpenAI Conversation*, *Google Generative AI*, *Ollama* alebo predvolený agent *Home Assistant*) — **nevyberaj** ho priamo v Assist pipeline.
2. **Nastav LexiAssist ako konverzačného agenta pipeline:** **Nastavenia → Hlasoví asistenti**, otvor pipeline a ako **Konverzačného agenta** nastav **LexiAssist**.
3. **Vyber záložného AI agenta v LexiAssist:**
   - Otvor **LexiAssist** v bočnom menu.
   - **Príkazy → ⚙ Nastavenia enginu a záložného agenta**.
   - V poli **Voliteľný záložný AI konverzačný agent (ak sa nič nenájde lokálne)** vyber svojho AI agenta (napr. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` alebo `conversation.ollama_conversation`).
   - Klikni na **Uložiť a prebudovať**.
   - *(Záložného agenta môžeš nastaviť aj pri pridávaní integrácie alebo v **Nastavenia → Zariadenia a služby → LexiAssist → Konfigurovať**.)*

Odteraz každý bežný príkaz z tvojho slovníka beží lokálne za **< 1 ms** bez čakania na AI a bez nákladov na tokeny, a otvorené otázky či neznáme príkazy plynule prejdú na AI agenta.

---

## Výkon, škálovanie a stabilita Home Assistant

Častá otázka je, či tisíce vygenerovaných kombinácií nespomalia Home Assistant. Krátka odpoveď: **pre bežnú domácnosť nemá LexiAssist na Home Assistant prakticky žiadny vplyv.**

### 1. Tri rôzne časy — a ktorý z nich pocítiš

| Čo | Kedy beží | Od čoho závisí |
| :--- | :--- | :--- |
| **Prebudovanie pri uložení** (kompilácia indexu) | Len keď klikneš na **Uložiť a prebudovať** alebo pri štarte Home Assistant | Od počtu kombinácií — to je správa *„Uložené — 491 kombinácií, index skompilovaný za 40 ms“* |
| **Presná zhoda / bez výplňových slov / s číslom** | Pri každom hlasovom príkaze | Prakticky od ničoho: vyhľadanie v hash tabuľke `O(1)` |
| **Približné porovnanie** | Len keď veta nemá presnú zhodu (preklep, otázka pre AI) a približné porovnávanie je zapnuté | Od počtu kombinácií |

Čas zobrazený po uložení teda **nie je** čas hlasového príkazu — je to jednorazová cena za zostavenie indexu. Hlasový príkaz, ktorý je v slovníku, sa nájde za pár mikrosekúnd.

### 2. Namerané hodnoty

Merané s LexiAssist 1.3.4 na stolnom PC (Python 3.11), názvy entít zo slabík, približné porovnávanie zapnuté. Raspberry Pi 4 alebo malý počítač s Celeronom je typicky **3–5× pomalší** (pri vyťaženom systéme až ~8×) — uvedené ako odhad.

| Kombinácie | Prebudovanie pri uložení — PC | Prebudovanie — Pi 4 (odhad) | Presná zhoda | Približné porovnanie (preklep) — PC | Približné — Pi 4 (odhad) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Veta, ktorá v slovníku vôbec nie je (napr. otázka pre AI agenta), sa vďaka rýchlej predkontrole odmietne za ~1–2 ms aj pri 30 000 kombináciách. Verzia 1.3.4 zrýchlila približné porovnávanie 5–9× a prebudovanie asi 2× oproti 1.3.3, s rovnakými výsledkami.

### 3. Kedy veľký slovník hrá rolu
- **Približné porovnávanie:** nad ~15 000 kombinácií na Raspberry Pi môže preklep stáť niekoľko stoviek milisekúnd. Ak ti to prekáža, vypni *Povoliť lokálne približné porovnávanie pre drobné preklepy Whisperu* — presná zhoda zostane okamžitá.
- **Ručný `!include` súboru `lexi_assist_automations.yaml`:** Home Assistant pri reštarte/načítaní kompiluje každé pravidlo `trigger: conversation`; viac ako 2 000–5 000 z nich spomalí reštarty. Používaj radšej **LexiAssist ako konverzačného agenta** (predvolený režim).

### Ako mať slovník štíhly a rýchly
- **Pridávaj len entity, ktoré naozaj ovládaš hlasom** — nepotrebuješ všetkých 400 diagnostických entít z HA.
- **Vyhni sa zbytočným kombináciám s `{area}`**, ak už aliasy obsahujú miestnosť (napr. alias *„spálňovú lampu“* — pole miestnosti nechaj prázdne).
- **Používaj LexiAssist ako konverzačného agenta** namiesto načítania tisícov triggerov cez `lexi_assist_automations.yaml`.

## Ikona integrácie

LexiAssist obsahuje priehľadné PNG ikony v `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) pre lokálnu podporu ikon vlastných integrácií v Home Assistant. Pre staršie verzie Home Assistant, ktoré berú ikony z `brands.home-assistant.io`, môžeš `assets/icon.png` a `assets/icon@2x.png` poslať do `home-assistant/brands` pod `custom_integrations/lexi_assist/`.

---

## Zhrnutie balíka

- **Režim:** čisté vydanie pre HACS (žiadne prednastavené entity, automatická voľba jazyka)
- **Štartovacie jazyky:** slovenčina (`sk`), čeština (`cs`), poľština (`pl`), nemčina (`de`), maďarčina (`hu`), chorvátčina (`hr`), holandčina (`nl`), taliančina (`it`), francúzština (`fr`), angličtina (`en`), ruština (`ru`), ukrajinčina (`uk`), španielčina (`es`), portugalčina (`pt`) a Vlastný (`custom`)
- **Prednastavené skupiny príkazov:** 10
- **Prednastavené entity:** 0
- **Kombinácie:** skompilujú sa pri uložení (pár ms pre bežnú domácnosť), hneď ako pridáš entity
