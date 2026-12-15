<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — spraaklexicon voor Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 **Nederlands** · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** is een aangepaste integratie met een eigen paneel in de zijbalk van Home Assistant. Het maakt de lokale **Home Assistant Assist (Whisper + Piper)** snel en betrouwbaar in **elke taal** — vooral in talen met verbuigingen en vervoegingen zoals Slowaaks, Tsjechisch, Pools, Duits, Hongaars, Kroatisch en andere.

> Deze vertaling volgt de Engelse [README.md](README.md), die de hoofdversie is. Het wijzigingslogboek ([CHANGELOG.md](CHANGELOG.md)) is in het Engels.

---

## Waarom LexiAssist is gemaakt

De ingebouwde spraakassistent van Home Assistant werkt goed in het Engels, waar zelfstandige naamwoorden nauwelijks van vorm veranderen (*„turn on bedroom lamp”*). In andere talen sta je echter voor een vervelende keuze:

1. **Ingebouwde lokale intents struikelen over verbuigingen en natuurlijke spraak:** woorden veranderen van vorm (in het Slowaaks *lampa → lampu*), werkwoorden hebben meerdere alledaagse synoniemen (*zet aan, doe aan, aan*) en apparaten hebben technische entity-ID’s (zoals `switch.christmas_tree` of `light.pc_lamp_zb`) die niet passen bij hoe je thuis praat.
2. **Alles aan een AI- / LLM-agent geven is te traag:** een LLM lost de grammatica op, maar voegt **2–6 seconden wachttijd** toe alleen om een lamp aan te zetten of de temperatuur in de slaapkamer op te vragen — en vraagt vaak om cloud-API’s of een zware lokale GPU.

**LexiAssist neemt die afweging weg.** Iedereen bouwt een eigen woordenboek van commando’s, entiteit-aliassen en spraakantwoorden voor zijn taal en huishouden. Dagelijkse commando’s worden **100 % lokaal in minder dan 1 milliseconde** uitgevoerd, en onbekende vragen kunnen optioneel naar een AI-agent gaan.

---

## Hoeveel tijd en geld het bespaart

In **hybride modus** handelt LexiAssist de dagelijkse commando’s af die het kent; alleen de rest gaat naar je AI-agent. Elk lokaal afgehandeld commando bespaart de denktijd van de AI en de tokens van één verzoek. Home Assistant stuurt de AI bij **elk** verzoek instructies, tools en de lijst met blootgestelde entiteiten mee, dus zelfs *“zet de lamp aan”* kost duizenden tokens.

| Huishouden | Commando’s per dag | Tijd bespaard per dag | Tijd bespaard per maand | Tokens bespaard per dag | Tokens bespaard per maand | AI-kosten bespaard per maand* |
|---|---|---|---|---|---|---|
| Klein (appartement, ~30 entiteiten) | 15 | ~45 s | ~23 min | ~75.000 | ~2,3 mln | ~$ 0,20–3,40 |
| Middel (huis, ~100 entiteiten) | 40 | ~2 min | ~1 u | ~200.000 | ~6 mln | ~$ 0,60–9 |
| Groot (smart home, 200+ entiteiten) | 100 | ~5 min | ~2,5 u | ~500.000 | ~15 mln | ~$ 1,50–22,50 |

**Dit zijn schattingen, geen metingen.** Aannames:

- de commando’s in de tabel kent LexiAssist (de rest gaat nog steeds naar de AI);
- een AI-agent doet er ongeveer **3 s** over, LexiAssist minder dan 1 ms (spraak-naar-tekst en tekst-naar-spraak duren in beide gevallen even lang);
- één AI-verzoek heeft ongeveer **5.000 invoertokens** — wat Home Assistant-gebruikers melden bij zo’n 100 blootgestelde entiteiten; minder entiteiten betekent minder tokens, meer entiteiten veel meer;
- *kosten: **$ 0,10–1,50 per miljoen invoertokens**, de gangbare bandbreedte van kleine en middelgrote cloudmodellen in 2026 (uitvoertokens niet meegeteld). Prijzen veranderen; controleer je aanbieder. Met een lokaal model (Ollama, llama.cpp) bespaar je in plaats van geld GPU-tijd en stroom.

En los van de cijfers: lokale commando’s werken ook als internet of de AI-dienst uitvalt, en niets wat je thuis zegt, verlaat je huis.

---

## Wat LexiAssist doet

- **Commando-aliassen per domein:** eigen gesproken werkwoorden voor elke Home Assistant-service, bijvoorbeeld:
  - `light.turn_on` → *zet aan, doe aan, aan*
  - `light.turn_off` → *zet uit, doe uit, uit*
  - `lock.unlock` → *ontgrendel, open*
  - `cover.close_cover` → *sluit, doe dicht*
- **Aliassen voor entiteiten:** kies een echte entiteit rechtstreeks uit je Home Assistant en vul precies de vormen in die je zegt (bijv. `light.pc_lamp_zb` → *slaapkamerlamp, lamp in de slaapkamer*; `switch.christmas_tree` → *kerstboom, boom*).
- **Actieve bediening, volledige zinnen, groepscommando’s en passieve sensoren:**
  - **Actieve bediening:** combineert de werkwoorden van het domein met de aliassen van de entiteit (`actie + entiteit`), roept de Home Assistant-service aan en spreekt een optioneel antwoord uit (of niets als het leeg is).
  - **Groepscommando’s:** eerst het spraakcommando, dan *Aanzetten*, *Uitzetten* of *Omschakelen* en de doelentiteiten — gemengd uit lampen, schakelaars, ventilatoren, mediaspelers, klimaat, scripts en andere aan/uit-domeinen. HA-groepen zijn niet nodig.
  - **Directe volledige zin (scripts, scènes):** hele zinnen rechtstreeks voor een script, scène, knop of entiteit, zonder werkwoord (bijv. `script.vacuum_kitchen` → *„stofzuig de keuken”*).
  - **Passieve sensor:** de zin **zonder werkwoord** leest de sensor (bijv. *„temperatuur in de slaapkamer”* zegt de actuele waarde van `sensor.bedroom_temperature`).
- **Attribuutcommando’s (kleur, helderheid, effecten, modi, temperatuur…):** een eigen sectie voor hele spraakcommando’s die één attribuut van één entiteit veranderen. Kies de entiteit en een ondersteund attribuut, schrijf hele zinnen (met de naam van de entiteit) en kies de waarden:
  - *kleur van de boom groen* → `light.turn_on` met `color_name: green`
  - *effect van de boom let it snow* → `light.turn_on` met `effect: Let it snow` (bijv. Govee-lichtsnoeren)
  - *zet de spiegel op 50 %* → `light.turn_on` met `brightness_pct: 50`
  - *verwarming keuken verwarmen* → `climate.set_hvac_mode` met `hvac_mode: heat`
  - Dekt klimaatmodi en temperatuur, kleur/effect/helderheid van lampen, bron en geluidsmodus van mediaspelers, zuigkracht van stofzuigers, positie van zonwering, ventilatorsnelheid en -preset, luchtbevochtigers, boilers, `select` / `input_select`, `number` / `input_number` — plus een **eigen service** voor al het andere.
  - De waarde zeg je na of voor de zin; in het midden gebruik je `{value}` (*zet de boom op {value}*). Getallen mogen overal in de zin staan.
  - Waarden komen van **de entiteit zelf** (haar `effect_list`, `hvac_modes`, `source_list`, `options`…), uit de **ingebouwde database** (modi, kleuren, afstandsbedieningsknoppen met aliassen in 12 talen) of voeg je **handmatig** toe. Elke waarde kan eigen aliassen hebben.
  - Het hele antwoord schrijf je zelf; gebruik `{option}` (de waarde zoals je die zei) of `{number}`.
- **Afstandsbedieningsknoppen:** stuur knoppen zoals *MUTE* of *VOLUME_UP* naar `remote.*`-entiteiten (bijv. Android TV) met zinnen als *tv dempen*.
- **Slim zoeken, dupliceren en duplicaatcontrole:** vind entiteiten op naam, ruimte, alias of entity-ID met woorden in willekeurige volgorde (accenten en woorduitgangen maken niet uit), dupliceer een entiteit of commando met één klik en krijg een waarschuwing voordat botsende zinnen worden opgeslagen.
- **Eigen commando’s voor elk domein:** elke Home Assistant-service met een JSON-datasjabloon.
- **Vertaald paneel:** Engels, Slowaaks, Tsjechisch, Pools, Kroatisch, Duits, Nederlands, Frans, Italiaans, Russisch en Oekraïens (volgt de taal van je Home Assistant-profiel, te wisselen in de bovenbalk).
- **Updates zonder gegevensverlies:** alles wat je instelt staat in `.storage/lexi_assist_workspace` en blijft bewaard bij elke HACS-update.
- **Eigen paneel in de zijbalk:** zinnen direct in Home Assistant toevoegen, bewerken en testen — wijzigingen gelden meteen, **zonder herstart**.

---

## Hoe het werkt

### 1. Automatisch zinnen samenstellen
Je hoeft geen tientallen automatiseringen met de hand te schrijven. Bij het opslaan maakt LexiAssist alle zinvolle combinaties:

| Domeincommando (`light.turn_on`) | × | Entiteit-aliassen (`light.pc_lamp_zb`) | → | Gemaakte spraakcommando’s |
| :--- | :-: | :--- | :-: | :--- |
| `zet aan`, `doe aan`, `aan` | × | `slaapkamerlamp`, `lamp in de slaapkamer` | → | *zet aan slaapkamerlamp*, *slaapkamerlamp aan*, *doe aan lamp in de slaapkamer*, … (12 exacte zinnen in beide volgordes) |

> Voor een natuurlijk *„zet de slaapkamerlamp aan”* (werkwoord rond de entiteit) gebruik je in Nederlands het best een **directe volledige zin** of voeg je *de* / *het* toe aan de opvulwoorden en spreek je *„slaapkamerlamp aan”*.

### 2. Lokale herkenning in vier stappen, onder een milliseconde
Wanneer Whisper je stem uitschrijft en de tekst naar **LexiAssist** stuurt, lost de engine die lokaal op in **< 1 ms** in vier stappen:

1. **Exacte O(1)-hash-opzoeking** (optioneel zonder accenten).
2. **Beleefdheids- en opvulwoorden weglaten** (*alsjeblieft, even, de, het…* — zelf in te stellen), zodat *„zet alsjeblieft de slaapkamerlamp aan”* toch exact overeenkomt met een zin zonder die woorden.
3. **Getallen eruit halen** (helderheid in procent, thermostaattemperatuur).
4. **Optionele vage matching** (vangt kleine typfouten van Whisper op volgens een instelbare drempel).

Staat een zin **niet** in je lexicon (bijv. *„Hoe ver is de maan?”*), dan kan LexiAssist die doorsturen naar een **optionele AI-fallbackagent** — je huis bedien je direct lokaal, voor de rest heb je AI.

### 3. Dubbele uitvoering in Home Assistant
- **Primair (zonder configuratie):** LexiAssist registreert een eigen `ConversationEntity`. Gekozen in de Assist-pipeline roept die services direct aan en leest sensorstatussen.
- **Secundair (automatische YAML-synchronisatie):** bij het starten en bij elke **Opslaan & opnieuw opbouwen** schrijft LexiAssist ook echte `trigger: conversation`-automatiseringen (met `set_conversation_response`) naar `/config/lexi_assist_automations.yaml`.

---

## Werkt in elke taal

LexiAssist meldt `MATCH_ALL`-taalondersteuning en volledige Unicode-normalisatie, en werkt dus in **elke taal** die je Whisper/STT en Piper/TTS aankunnen:

- **Automatische taalkeuze:** bij het toevoegen van de integratie kijkt LexiAssist naar de taal van je **Assist-pipeline (STT/TTS)** (anders de systeemtaal van HA) en kiest het passende taalpakket voor.
- **Meegeleverde startpakketten:** **Slowaaks, Tsjechisch, Pools, Duits, Hongaars, Kroatisch, Nederlands, Italiaans, Frans, Engels, Russisch, Oekraïens, Spaans en Portugees**, plus **Eigen / leeg** voor elke andere taal. Elk pakket heeft de dagelijkse werkwoorden (lampen, schakelaars, sloten, rolluiken, sensorvragen), opvulwoorden inclusief lidwoorden (*de, het, een* · *il, la, l’* · *le, la, les, l’*) en spraakantwoorden. Het Nederlandse pakket begrijpt ook scheidbare werkwoorden: *zet de keukenlamp aan*, *doe het rolluik dicht*.
- **Makkelijk bijdragen:** alle pakketten staan in `custom_components/lexi_assist/language_presets.json` — een nieuwe taal is alleen een nieuwe JSON-regel.

---

## Installatie

### Optie A: via HACS (aanbevolen)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Of handmatig in HACS:
1. Open in Home Assistant **HACS → Integrations**.
2. Klik rechtsboven op **⋮** en kies **Custom repositories**.
3. Plak `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, categorie **Integration**, klik **Add**.
4. Zoek **LexiAssist Voice Lexicon**, klik **Download** en **herstart Home Assistant**.

### Optie B: handmatige installatie

1. Kopieer de map `custom_components/lexi_assist` naar je Home Assistant-configuratiemap:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Herstart Home Assistant**.

---

## Eerste instelling en koppeling met Assist

1. **Integratie toevoegen:**
   - **Instellingen → Apparaten & diensten → + Integratie toevoegen**, zoek **LexiAssist Voice Lexicon**.
   - Bevestig of wijzig de voorgekozen **starttaal voor spraakcommando’s** (herkend uit de Assist-pipeline — of **Custom / Empty Starter** om vanaf nul te beginnen).
   - Vul optioneel een AI-fallbackagent in (bijv. `conversation.openai_conversation`) of laat leeg voor 100 % lokaal.
2. **Koppelen aan de spraakpipeline:**
   - **Instellingen → Spraakassistenten**.
   - Open je pipeline met Whisper + Piper (of maak er een).
   - Zet de **Gespreksagent** op **LexiAssist** en sla op.
3. **Commando’s instellen en entiteiten kiezen:**
   - Klik in de zijbalk van Home Assistant op **LexiAssist**.
   - Klik in **Commando's** op een domein in de lijst of op **+ Nieuw commando** en stel de werkwoorden per domein in (`light`, `switch`, `lock`, `cover`, `climate`…). Laat het antwoord leeg als je stil wilt uitvoeren.
   - Klik in **Entiteiten** op **+ Nieuwe entiteit**, zoek de entiteit, kies **Actieve bediening**, **Directe zin** (automatisch voor `script.*`, `scene.*`, `button.*` en `automation.*`) of **Passieve sensor**, voeg aliassen/zinnen en een optioneel antwoord toe en klik bovenaan op **Opslaan & opnieuw opbouwen**.
   - Kleuren, helderheid, effecten en modi stel je in bij **Attribuutcommando's**, commando’s voor meerdere entiteiten bij **Groepscommando's**.
   - Wat in welk veld hoort, staat in de **Paneelhandleiding** hieronder.
   - De **Live spraaktester** in het paneel test zinnen als proef of echt.

### Optioneel: de gemaakte YAML-automatiseringen
Wil je de gemaakte `trigger: conversation`-automatiseringen ook in de automatiseringsengine van Home Assistant laden, voeg dan deze regel toe aan `configuration.yaml`:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Let op:** bij middelgrote en grote opstellingen (1.000+ combinaties) raden we **LexiAssist als gespreksagent** aan, zonder `!include` van het YAML-bestand (zie Prestaties hieronder).

---

## Paneelhandleiding: wat je in elke sectie invult

LexiAssist raadt geen grammatica. Het herkent alleen de woordvormen die je invult. Zeg je hetzelfde ding op verschillende manieren (*de spiegel*, *spiegel*, *van de spiegel*), **vul dan elke vorm in die je echt zegt.** In talen met naamvallen (Slowaaks, Tsjechisch, Pools, Kroatisch, Russisch, Oekraïens, deels Duits) is dit nog belangrijker — de voorbeelden hieronder tonen dezelfde instelling in meerdere talen, zodat je ziet welke vorm in welk veld hoort.

Algemene regels voor elke sectie:

- Scheid zinnen en aliassen met komma’s.
- Hoofdletters en accenten worden genegeerd, en opvulwoorden uit **Commando's → ⚙ Engine- & fallback-instellingen** (*alsjeblieft*, *even*, *de*, *het*… — zelf toe te voegen) worden vóór het vergelijken weggelaten.
- Leeg spraakantwoord = stil uitvoeren.
- Niets is actief tot je bovenaan op **Opslaan & opnieuw opbouwen** klikt. Niet-opgeslagen wijzigingen worden gemarkeerd met **•** op de knop, en de browser waarschuwt als je de pagina sluit of herlaadt voordat je hebt opgeslagen.
- Elke sectie werkt hetzelfde: links de lijst met opgeslagen items (alleen die scrolt), rechts de editor. Nieuwe items ontstaan direct in de lijst en zijn gemarkeerd met **nieuw** — geen pop-upvensters.
- **Entiteiten zoeken** overal (veld Entity ID, zoeken, doelen van groepscommando’s) accepteert woorden in elke volgorde, negeert hoofdletters en accenten en verdraagt andere woorduitgangen: *natasha big* en *Natasi* vinden allebei `light.big_natasha_light` met de naam *Svetlo u Natasi*. Gezocht wordt in naam, aliassen, ruimte en entity-ID; treffers in de naam staan bovenaan.

### Entiteiten

Klik op **+ Nieuwe entiteit**: in de lijst verschijnt een nieuw item met **nieuw** en rechts opent de editor. Typ een paar woorden in **Entity ID** en kies de entiteit uit je Home Assistant; de modus wordt per domein voorgekozen (scripts en scènes → volledige zin, sensoren → passieve sensor) en is te wijzigen in **Gedragsmodus**.

**Actieve bediening (werkwoord + entiteit)** — de werkwoorden komen uit **Commando's**, de namen van de entiteit van hier. LexiAssist zet ze in beide volgordes (*zet aan lamp*, *lamp aan*).

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Uitgesproken naam | de slaapkamerlamp | spálňovú lampu | lampu v ložnici | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Gesproken aliassen | slaapkamerlamp, lamp in de slaapkamer, lamp | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Optioneel spraakantwoord | Ik zet {spoken_label} aan. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Je zegt** | *zet slaapkamerlamp aan* | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Voeg lidwoorden (*de*, *het*) toe aan de opvulwoorden, dan volstaat *slaapkamerlamp*. In het Slowaaks volstaat de eerste naamval *spálňová lampa* niet voor *zažni spálňovú lampu* — na het werkwoord komt de vierde naamval, en die vorm moet je invullen.

**Directe volledige zin (script / scène / eigen commando)** — vul hele zinnen in; er wordt geen werkwoord uit Commando's toegevoegd. Handig voor de natuurlijke Nederlandse woordvolgorde (*zet de slaapkamerlamp aan*).

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Volledige spraakzinnen | stofzuig de keuken, keuken stofzuigen | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Optioneel spraakantwoord | Ik stofzuig de keuken. | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Passieve sensor (direct antwoord met {state})** — de zin alleen leest de sensor, geen werkwoord nodig. `{state}` is de actuele waarde.

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Triggerzinnen | temperatuur in de slaapkamer, hoe warm is het in de slaapkamer | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Spraakantwoord | In de slaapkamer is het {state} graden. | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist zet voor elke zin ook de vraagwoorden uit **Commando's** (*wat is de temperatuur in de slaapkamer*). Een zin die al een vraag is (hij begint met een vraagwoord zoals *wat* of bevat *wat is*), krijgt er geen, dus *wat is wat is de temperatuur* ontstaat nooit. Zijn al je zinnen hele vragen, vink dan **Ook vragen met de vraagwoorden uit Commando’s** uit.

Andere hulpmiddelen in deze sectie: zoeken (*Zoek entiteit of alias*), **Sorteren**, het modusfilter en **Dupliceren** — kopieert een entiteit met alle instellingen; kies daarna in de kopie een andere entiteit in *Entity ID* en pas de aliassen aan. Een ongewijzigde kopie opslaan toont een duplicaatwaarschuwing.

### Groepscommando's

Eén zin voor meerdere entiteiten tegelijk — zonder HA-groepen, en de doelen mogen domeinen mengen: lampen, schakelaars, ventilatoren, `input_boolean`, mediaspelers, klimaat, luchtbevochtigers, boilers, afstandsbedieningen, sirenes, camera’s, automatiseringen en scripts. Klik op **+ Nieuw groepscommando**.

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Commandozinnen | alles uit, welterusten | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Actie | Uitzetten | Uitzetten | Uitzetten | Uitzetten | Uitzetten | Uitzetten |
| Doelentiteiten | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |  |
| Optioneel spraakantwoord | Alles is uit. | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist roept voor elk domein zijn eigen service aan (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …), allemaal in één keer. **Omschakelen** wordt alleen aangeboden voor domeinen die het ondersteunen; entiteiten die de gekozen actie niet kunnen, zijn grijs in de lijst en, als ze al gekozen zijn, genoemd in een waarschuwing. Een `automation` uitzetten schakelt haar uit (waarschuwing wordt getoond). Scènes kun je niet uitzetten, dus die worden niet aangeboden — gebruik voor een scène een entiteit in de modus volledige zin. De domeinknoppen boven de lijst tonen één domein; zoeken werkt op naam, ruimte of entity-ID in elke volgorde. Groepscommando’s uit oudere versies (lampen / schakelaars aan/uit) worden automatisch omgezet.

### Attribuutcommando's

Commando’s die een **waarde** instellen: kleur, helderheid, effect, klimaatmodus / preset / ventilator, temperatuur, positie van zonwering, bron van de mediaspeler… Klik op **+ Nieuw attribuutcommando**, kies de entiteit en een ondersteund attribuut.

> **Spraakzinnen zijn hele zinnen met de naam van de entiteit.** Alleen *helderheid* volstaat niet — schrijf *spiegel helderheid*, *helderheid van de spiegel*, … in elke vorm die je zegt. De waarde (getal of item uit de lijst) voegt LexiAssist toe.

**Getal-attributen** (helderheid %, temperatuur, positie) — het getal mag overal in de zin staan, met of zonder `%` / *procent* / *graden*.

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entiteit / Attribuut | `light.mirror` · Helderheid | `light.mirror` · Helderheid | `light.mirror` · Helderheid | `light.mirror` · Helderheid | `light.mirror` · Helderheid | `light.mirror` · Helderheid |
| Spraakzinnen | spiegel helderheid, helderheid van de spiegel, zet de spiegel op | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Spraakantwoord | Spiegel op {number} %. | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Je zegt** | *zet de spiegel op 40 %* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Lijst-attributen** (kleur, effect, modi) — de waarde zeg je na of voor de zin. Voor het midden zet je `{value}` in de zin. Waarden komen van de entiteit (bijv. haar `effect_list`), uit de ingebouwde database (kleuren, modi…) of voeg je handmatig toe; elke waarde kan eigen aliassen hebben.

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entiteit / Attribuut | `light.tree` · Kleur | `light.tree` · Kleur | `light.tree` · Kleur | `light.tree` · Kleur | `light.tree` · Kleur | `light.tree` · Kleur |
| Spraakzinnen | kleur van de boom, boom kleur, zet de boom op {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Waarde `green` → aliassen | groen | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | grün | green |
| Spraakantwoord | De boom is nu {option}. | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Je zegt** | *kleur van de boom groen* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

Het antwoord schrijf je zelf als hele zin: `{number}` = het gesproken getal, `{option}` = de waarde zoals je die zei. Het kader **Voorbeeldzinnen:** onder de editor toont een paar zinnen die het commando begrijpt.

**Afstandsbedieningsknoppen** (`remote.*`, bijv. Android TV) — kies het attribuut **Afstandsbediening (send_command)**. Het roept `remote.send_command` aan met de waarde als `command`. Klik op **📚 Uit database laden** om gangbare knoppen met aliassen in jouw taal toe te voegen (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, pijlen, OK, PLAY / PAUSE), of vul zelf de knopnamen van je afstandsbediening in. Het antwoord is standaard leeg (stil).

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| Entiteit / Attribuut | `remote.android_tv` · Afstandsbediening | `remote.android_tv` · Afstandsbediening | `remote.android_tv` · Afstandsbediening | `remote.android_tv` · Afstandsbediening | `remote.android_tv` · Afstandsbediening | `remote.android_tv` · Afstandsbediening |
| Spraakzinnen | tv, de tv | televízor, telku, android tv | televize, televizi | telewizor | Fernseher | tv, the tv |
| Waarde `MUTE` → aliassen | dempen, geluid uit | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Waarde `VOLUME_UP` → aliassen | harder, volume omhoog | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | lauter | volume up, louder |
| **Je zegt** | *tv dempen*, *tv harder* | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Commando's

Gesproken werkwoorden voor aan/uit-achtige commando’s per domein, gebruikt door entiteiten in de modus **Actieve bediening**. De domeinen staan links met een voorbeeld van hun werkwoorden; klik er een aan en bewerk het rechts. **+ Nieuw commando** voegt een eigen commando toe aan het geopende domein; **+ Ander domein** opent elk ander domein uit je Home Assistant.

| Veld | 🇳🇱 Nederlands | 🇸🇰 Slowaaks | 🇨🇿 Tsjechisch | 🇵🇱 Pools | 🇩🇪 Duits | 🇬🇧 Engels |
|---|---|---|---|---|---|---|
| `light.turn_on` aliassen | zet aan, doe aan, aan | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| `light.turn_off` aliassen | zet uit, doe uit, uit | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| `cover.close_cover` aliassen | sluit, doe dicht | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | zu, schließen | close, shut |
| Standaard spraakantwoord | Ik zet {spoken_label} aan. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Werkwoorden staan in de gebiedende wijs en veranderen niet met de entiteit. Een antwoord bij de entiteit in **Entiteiten** gaat voor op het standaardantwoord. Een eigen commando voegt elke andere Home Assistant-service toe met een JSON-datasjabloon. **⚙ Engine- & fallback-instellingen** (taalpakket, AI-fallbackagent, opvulwoorden, systeemantwoorden, accenten negeren, vage matching) is het eerste item van de lijst.

### Combinaties

Overzicht van alle zinnen die LexiAssist heeft gemaakt (zin → entiteit → actie → soort → antwoord) en de gemaakte `lexi_assist_automations.yaml` met de knop **YAML kopiëren**. Hier controleer je of de vorm die je zegt in de lijst staat.

- **Zoeken** in zin, entiteit, actie en antwoord (woorden in elke volgorde, zonder accenten).
- **Bron**-filter: alles, entiteiten, groepscommando’s of attribuutcommando’s. **Alleen botsingen** toont zinnen die naar meer dan één doel wijzen — hernoem er één. Een klik op **Indexconflicten** bovenaan opent dit filter direct.
- **Uitschakelen** naast een zin markeert die als onzinnig (bijv. een verkeerde woordvolgorde). Na **Opslaan & opnieuw opbouwen** herkent LexiAssist hem niet meer en laat hem weg uit de YAML. **Uitgeschakeld (N)** toont deze zinnen; **Herstellen** zet er een terug.
- **Sorteren** op zin A–Z / Z–A, entiteit, actie / domein, soort match of nieuwste / oudste eerst (op het moment waarop de entiteit of het commando is gemaakt).
- De regel onder de balk toont hoeveel zinnen er getoond worden van hoeveel treffers en het totaal; de tabelkop blijft staan tijdens het scrollen.

### Live spraaktester

Typ een zin precies zoals Whisper hem zou schrijven. **Proefmatch** toont wat er zou overeenkomen (soort match, entiteit, servicedata, antwoord) zonder apparaten aan te raken; **Uitvoeren in HA** voert hem uit. *Geen lokale match* betekent dat de getypte vorm niet in **Combinaties** staat — voeg de ontbrekende vorm toe aan de aliassen of zinnen.

---

## Hybride modus: eerst het lokale lexicon → dan de AI-agent

LexiAssist is bedoeld als **zeer snelle lokale router vóór je AI-agent** (OpenAI, Google Gemini, Ollama, Claude of de ingebouwde Home Assistant Assist):

```text
Stem → Whisper (STT) → LexiAssist (< 1 ms lokale controle)
                          ├── MATCH       → voert HA-service uit / leest sensor → Piper antwoordt meteen (AI wordt NIET aangeroepen)
                          └── GEEN MATCH  → stuurt het hele verzoek naar de AI-fallbackagent → Piper spreekt het AI-antwoord uit
```

### Hybride modus instellen

1. **Laat je AI-agent geïnstalleerd** in Home Assistant (bijv. *OpenAI Conversation*, *Google Generative AI*, *Ollama* of de standaardagent *Home Assistant*) — kies hem **niet** direct in de Assist-pipeline.
2. **Zet LexiAssist als gespreksagent van de pipeline:** **Instellingen → Spraakassistenten**, open de pipeline en zet de **Gespreksagent** op **LexiAssist**.
3. **Kies de AI-fallbackagent in LexiAssist:**
   - Open **LexiAssist** in de zijbalk.
   - **Commando's → ⚙ Engine- & fallback-instellingen**.
   - Kies in het veld **Optionele AI-fallbackagent (als er lokaal niets past)** je AI-agent (bijv. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` of `conversation.ollama_conversation`).
   - Klik op **Opslaan & opnieuw opbouwen**.
   - *(De fallbackagent kun je ook instellen bij het toevoegen van de integratie of via **Instellingen → Apparaten & diensten → LexiAssist → Configureren**.)*

Vanaf dan draait elk dagelijks commando uit je lexicon lokaal in **< 1 ms**, zonder AI-wachttijd en zonder tokenkosten, terwijl open vragen of onbekende commando’s naadloos bij je AI-agent terechtkomen.

---

## Prestaties, schaalbaarheid en stabiliteit van Home Assistant

Een veelgestelde vraag: vertragen duizenden gemaakte combinaties Home Assistant? Kort antwoord: **in een normaal huis heeft LexiAssist praktisch geen invloed op Home Assistant.**

### 1. Drie verschillende tijden — en welke je merkt

| Wat | Wanneer het draait | Waar het van afhangt |
| :--- | :--- | :--- |
| **Opnieuw opbouwen bij opslaan** (index compileren) | Alleen als je op **Opslaan & opnieuw opbouwen** klikt of Home Assistant start | Van het aantal combinaties — dit is de melding *„Opgeslagen — 491 combinaties, index gecompileerd in 40 ms”* |
| **Exacte match / zonder opvulwoorden / met getal** | Bij elk spraakcommando | Praktisch van niets: een `O(1)`-hash-opzoeking |
| **Vage matching** | Alleen als een zin geen exacte match heeft (typfout, AI-vraag) en vage matching aan staat | Van het aantal combinaties |

De tijd die na het opslaan wordt getoond, is dus **niet** de duur van een spraakcommando — het zijn de eenmalige kosten van het opbouwen van de index. Een spraakcommando uit het lexicon wordt in enkele microseconden gevonden.

### 2. Gemeten waarden

Gemeten met LexiAssist 1.3.4 op een desktop-pc (Python 3.11), entiteitnamen uit lettergrepen, vage matching aan. Een Raspberry Pi 4 of een kleine Celeron-pc is meestal **3–5× trager** (op een druk systeem tot ~8×) — als schatting vermeld.

| Combinaties | Opbouwen bij opslaan — pc | Opbouwen — Pi 4 (schatting) | Exacte match | Vage matching (typfout) — pc | Vaag — Pi 4 (schatting) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Een zin die helemaal niet in het lexicon staat (bijv. een vraag voor de AI-agent) wordt dankzij een snelle voorcontrole in ~1–2 ms afgewezen, zelfs bij 30.000 combinaties. Versie 1.3.4 maakte vage matching 5–9× sneller en het opbouwen ongeveer 2× sneller dan 1.3.3, met identieke resultaten.

### 3. Wanneer een groot lexicon telt
- **Vage matching:** boven ~15.000 combinaties op een Raspberry Pi kan een typfout een paar honderd milliseconden kosten. Stoort dat, zet dan *Lokale vage matching voor kleine Whisper-typfouten inschakelen* uit — exacte matches blijven direct.
- **Handmatig `!include` van `lexi_assist_automations.yaml`:** Home Assistant compileert bij herstarten/herladen elke `trigger: conversation`-regel; meer dan 2.000–5.000 daarvan vertragen herstarts. Gebruik in plaats daarvan **LexiAssist als gespreksagent** (standaardmodus).

### Zo houd je je lexicon slank en snel
- **Voeg alleen entiteiten toe die je echt met je stem bedient** — de 400 diagnostische entiteiten uit HA heb je niet nodig.
- **Vermijd onnodige `{area}`-combinaties** als je aliassen de ruimte al bevatten (bijv. alias *„slaapkamerlamp”* — laat het ruimteveld leeg).
- **Gebruik LexiAssist als gespreksagent** in plaats van duizenden triggers via `lexi_assist_automations.yaml` te laden.

## Pictogram van de integratie

LexiAssist bevat transparante PNG-pictogrammen in `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) voor de lokale pictogramondersteuning van aangepaste integraties in Home Assistant. Voor oudere Home Assistant-versies die pictogrammen van `brands.home-assistant.io` halen, kun je `assets/icon.png` en `assets/icon@2x.png` indienen bij `home-assistant/brands` onder `custom_integrations/lexi_assist/`.

---

## Pakketoverzicht

- **Modus:** schone HACS-release (geen vooraf geladen entiteiten, automatische taalkeuze)
- **Starttalen:** Slowaaks (`sk`), Tsjechisch (`cs`), Pools (`pl`), Duits (`de`), Hongaars (`hu`), Kroatisch (`hr`), Nederlands (`nl`), Italiaans (`it`), Frans (`fr`), Engels (`en`), Russisch (`ru`), Oekraïens (`uk`), Spaans (`es`), Portugees (`pt`) en Eigen (`custom`)
- **Vooraf ingestelde commandogroepen:** 10
- **Vooraf geladen entiteiten:** 0
- **Combinaties:** worden bij het opslaan gecompileerd (enkele ms in een normaal huis), zodra je entiteiten toevoegt
