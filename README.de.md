<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — Sprachlexikon für Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 **Deutsch** · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** ist eine benutzerdefinierte Integration mit eigenem Seitenleisten-Panel für Home Assistant. Sie macht den lokalen **Home Assistant Assist (Whisper + Piper)** schnell und zuverlässig in **jeder Sprache** — besonders in Sprachen mit Deklination und Konjugation wie Deutsch, Slowakisch, Tschechisch, Polnisch, Ungarisch, Kroatisch und weiteren.

> Diese Übersetzung folgt der englischen [README.md](README.md), die die Hauptversion ist. Das Änderungsprotokoll ([CHANGELOG.md](CHANGELOG.md)) ist auf Englisch.

---

## Warum LexiAssist entstanden ist

Der eingebaute Sprachassistent von Home Assistant funktioniert gut auf Englisch, wo Substantive ihre Form kaum ändern (*„turn on bedroom lamp“*). In Sprachen mit Beugung steht man aber vor einer unschönen Wahl:

1. **Eingebaute lokale Intents scheitern an Beugung und natürlicher Sprache:** Substantive ändern je nach Fall die Endung (*der Spiegel → den Spiegel → vom Spiegel*), in anderen Sprachen noch viel stärker (*lampa → lampu*), Verben haben mehrere Alltagssynonyme (*an, einschalten, mach an*), und Geräte haben technische Entity-IDs (z. B. `switch.christmas_tree` oder `light.pc_lamp_zb`), die nicht dazu passen, wie man zu Hause spricht.
2. **Alles an einen KI- / LLM-Agenten zu geben ist zu langsam:** Ein LLM löst die Grammatik, kostet aber **2–6 Sekunden Wartezeit** nur um eine Lampe einzuschalten oder die Schlafzimmertemperatur abzufragen — und braucht oft Cloud-APIs oder eine starke lokale GPU.

**LexiAssist beseitigt diesen Kompromiss.** Jeder baut sich ein eigenes Wörterbuch aus Befehlen, gebeugten Entitäts-Aliasen und Sprachantworten für seine Sprache und seinen Haushalt. Alltägliche Befehle laufen **zu 100 % lokal in unter 1 Millisekunde**, unbekannte Fragen können optional an einen KI-Agenten gehen.

---

## Wie viel Zeit und Geld es spart

Im **Hybridmodus** beantwortet LexiAssist die alltäglichen Befehle, die es kennt; nur der Rest geht an deinen KI-Agenten. Jeder lokal erledigte Befehl spart die Denkzeit der KI und die Tokens einer Anfrage. Home Assistant schickt der KI bei **jeder** Anfrage Anweisungen, Werkzeuge und die Liste der freigegebenen Entitäten mit, sodass schon *„Lampe an“* Tausende Tokens kostet.

| Haushalt | Befehle pro Tag | Gesparte Zeit pro Tag | Gesparte Zeit pro Monat | Gesparte Tokens pro Tag | Gesparte Tokens pro Monat | Gesparte KI-Kosten pro Monat* |
|---|---|---|---|---|---|---|
| Klein (Wohnung, ~30 Entitäten) | 15 | ~45 s | ~23 min | ~75.000 | ~2,3 Mio. | ~0,20–3,40 $ |
| Mittel (Haus, ~100 Entitäten) | 40 | ~2 min | ~1 h | ~200.000 | ~6 Mio. | ~0,60–9 $ |
| Groß (Smart Home, 200+ Entitäten) | 100 | ~5 min | ~2,5 h | ~500.000 | ~15 Mio. | ~1,50–22,50 $ |

**Das sind Schätzungen, keine Messungen.** Annahmen:

- die Befehle in der Tabelle kennt LexiAssist (alles andere geht weiter an die KI);
- ein KI-Agent braucht etwa **3 s** für die Antwort, LexiAssist unter 1 ms (Sprache-zu-Text und Text-zu-Sprache dauern in beiden Fällen gleich lang);
- eine KI-Anfrage hat etwa **5.000 Eingabe-Tokens** — so viel melden Home-Assistant-Nutzer bei rund 100 freigegebenen Entitäten; weniger Entitäten heißt weniger Tokens, mehr Entitäten deutlich mehr;
- *Kosten: **0,10–1,50 $ pro Million Eingabe-Tokens**, die übliche Spanne kleiner und mittlerer Cloud-Modelle im Jahr 2026 (ohne Ausgabe-Tokens). Preise ändern sich; prüfe deinen Anbieter. Mit einem lokalen Modell (Ollama, llama.cpp) sparst du statt Geld GPU-Zeit und Strom.

Und jenseits der Zahlen: Lokale Befehle funktionieren auch, wenn Internet oder KI-Dienst ausfallen, und nichts, was du zu Hause sagst, verlässt dein Haus.

---

## Was LexiAssist kann

- **Befehls-Aliase je Domäne:** eigene gesprochene Verben für jeden Home-Assistant-Dienst, zum Beispiel:
  - `light.turn_on` → *an, einschalten, mach an*
  - `light.turn_off` → *aus, ausschalten, mach aus*
  - `lock.unlock` → *aufschließen, öffnen*
  - `cover.close_cover` → *zu, schließen*
- **Gebeugte Entitäts-Aliase:** Wähle eine echte Entität direkt aus deinem Home Assistant und trage genau die Formen ein, die du sagst (z. B. `light.pc_lamp_zb` → *Schlafzimmerlampe, Lampe im Schlafzimmer*; `switch.christmas_tree` → *Weihnachtsbaum, Baum*).
- **Aktive Steuerung, ganze Phrasen, Gruppenbefehle und passive Sensoren:**
  - **Aktive Steuerung:** verbindet die Verben der Domäne mit den Aliasen der Entität (`Aktion + Entität`), ruft den Home-Assistant-Dienst auf und spricht eine optionale Antwort (oder nichts, wenn sie leer ist).
  - **Gruppenbefehle:** zuerst der Sprachbefehl, dann *Einschalten*, *Ausschalten* oder *Umschalten* und die Ziel-Entitäten — gemischt aus Lichtern, Schaltern, Ventilatoren, Mediaplayern, Klima, Skripten und anderen Ein/Aus-Domänen. HA-Gruppen sind nicht nötig.
  - **Direkte ganze Phrase (Skripte, Szenen):** ganze Sätze direkt für ein Skript, eine Szene, einen Button oder eine Entität, ohne Verb (z. B. `script.vacuum_kitchen` → *„Küche saugen“*).
  - **Passiver Sensor:** die Phrase **ohne Verb** liest den Sensor (z. B. *„Temperatur im Schlafzimmer“* sagt den aktuellen Wert von `sensor.bedroom_temperature`).
- **Attribut-Befehle (Farbe, Helligkeit, Effekte, Modi, Temperatur…):** ein eigener Bereich für ganze Sprachbefehle, die ein Attribut einer Entität ändern. Wähle die Entität und ein unterstütztes Attribut, schreibe ganze Phrasen (mit dem Namen der Entität) und wähle die Werte:
  - *Baumfarbe grün* → `light.turn_on` mit `color_name: green`
  - *Baumeffekt let it snow* → `light.turn_on` mit `effect: Let it snow` (z. B. Govee-Lichterketten)
  - *stelle den Spiegel auf 50 %* → `light.turn_on` mit `brightness_pct: 50`
  - *Heizung Küche heizen* → `climate.set_hvac_mode` mit `hvac_mode: heat`
  - Deckt Klima-Modi und Temperatur, Farbe/Effekt/Helligkeit von Lichtern, Quelle und Klangmodus von Mediaplayern, Saugleistung, Rollladenposition, Ventilator-Stufe und -Preset, Luftbefeuchter, Warmwasserbereiter, `select` / `input_select`, `number` / `input_number` ab — plus einen **eigenen Dienst** für alles andere.
  - Den Wert sagst du nach oder vor der Phrase; für die Mitte nutzt du `{value}` (*mach den Baum {value}*). Zahlen können überall im Satz stehen.
  - Werte kommen von **der Entität selbst** (ihre `effect_list`, `hvac_modes`, `source_list`, `options`…), aus der **eingebauten Datenbank** (Modi, Farben, Fernbedienungstasten mit Aliasen in 12 Sprachen) oder werden **von Hand ergänzt**. Jeder Wert kann eigene gebeugte Aliase haben.
  - Die ganze Antwort schreibst du selbst; verwende darin `{option}` (der Wert, wie du ihn gesagt hast) oder `{number}`.
- **Fernbedienungstasten:** Sende Tasten wie *MUTE* oder *VOLUME_UP* an `remote.*`-Entitäten (z. B. Android TV) mit Phrasen wie *Fernseher stumm*.
- **Intelligente Suche, Duplizieren und Duplikatprüfung:** Finde Entitäten über Name, Bereich, Alias oder Entity-ID mit Wörtern in beliebiger Reihenfolge (ohne Rücksicht auf Akzente und Endungen), dupliziere eine Entität oder einen Befehl mit einem Klick und erhalte eine Warnung, bevor kollidierende Phrasen gespeichert werden.
- **Eigene Befehle für jede Domäne:** jeder Home-Assistant-Dienst mit einer JSON-Datenvorlage.
- **Übersetztes Panel:** Englisch, Slowakisch, Tschechisch, Polnisch, Kroatisch, Deutsch, Niederländisch, Französisch, Italienisch, Russisch und Ukrainisch (folgt der Sprache deines Home-Assistant-Profils, umschaltbar in der oberen Leiste).
- **Updates ohne Datenverlust:** Alles, was du einrichtest, liegt in `.storage/lexi_assist_workspace` und bleibt bei jedem HACS-Update erhalten.
- **Natives Seitenleisten-Panel:** Phrasen direkt in Home Assistant hinzufügen, bearbeiten und testen — Änderungen gelten sofort, **ohne Neustart**.

---

## So funktioniert es

### 1. Automatisches Zusammensetzen der Phrasen
Du musst keine Dutzende Automatisierungen von Hand schreiben. Beim Speichern erzeugt LexiAssist alle sinnvollen Kombinationen:

| Domänen-Befehl (`light.turn_on`) | × | Entitäts-Aliase (`light.pc_lamp_zb`) | → | Erzeugte Sprachbefehle |
| :--- | :-: | :--- | :-: | :--- |
| `an`, `einschalten`, `mach an` | × | `Schlafzimmerlampe`, `Lampe im Schlafzimmer` | → | *Schlafzimmerlampe an*, *Lampe im Schlafzimmer einschalten*, *mach an Schlafzimmerlampe*, … (12 exakte Phrasen in beiden Reihenfolgen) |

### 2. Vierstufige lokale Erkennung unter einer Millisekunde
Wenn Whisper deine Stimme abschreibt und den Text an **LexiAssist** schickt, löst die Engine ihn lokal in **< 1 ms** in vier Schritten auf:

1. **Exakte O(1)-Hash-Suche** (optional ohne Akzente, sodass *schlafzimmerlampe an* = *Schlafzimmerlampe an*).
2. **Entfernen von Höflichkeits- und Füllwörtern** (*bitte, mal, die, den…*), sodass *„Mach bitte die Schlafzimmerlampe an“* trotzdem exakt passt.
3. **Zahlen herausziehen** (Helligkeit in Prozent, Thermostat-Temperatur).
4. **Optionale unscharfe Suche** (fängt kleine Whisper-Tippfehler nach einstellbarer Schwelle ab).

Steht ein Satz **nicht** in deinem Lexikon (z. B. *„Wie weit ist der Mond entfernt?“*), kann LexiAssist ihn an einen **optionalen KI-Fallback-Agenten** weitergeben — dein Zuhause steuerst du sofort lokal, für alles andere hast du KI.

### 3. Doppelte Ausführung in Home Assistant
- **Primär (ohne Konfiguration):** LexiAssist registriert eine native `ConversationEntity`. In der Assist-Pipeline ausgewählt, ruft sie Dienste direkt auf und liest Sensorzustände.
- **Sekundär (automatische YAML-Synchronisierung):** Beim Start und bei jedem **Speichern & neu erstellen** schreibt LexiAssist außerdem native `trigger: conversation`-Automatisierungen (mit `set_conversation_response`) nach `/config/lexi_assist_automations.yaml`.

---

## Funktioniert in jeder Sprache

LexiAssist meldet `MATCH_ALL`-Sprachunterstützung und volle Unicode-Normalisierung und funktioniert daher in **jeder Sprache**, die dein Whisper/STT und Piper/TTS beherrschen:

- **Automatische Sprachwahl:** Beim Hinzufügen der Integration prüft LexiAssist die Sprache deiner **Assist-Pipeline (STT/TTS)** (sonst die Systemsprache von HA) und wählt das passende Sprachpaket vor.
- **Mitgelieferte Startpakete:** **Slowakisch, Tschechisch, Polnisch, Deutsch, Ungarisch, Kroatisch, Niederländisch, Italienisch, Französisch, Englisch, Russisch, Ukrainisch, Spanisch und Portugiesisch**, dazu **Eigenes / leeres Paket** für jede andere Sprache. Jedes Paket enthält die alltäglichen Verben (Licht, Schalter, Schlösser, Rollläden, Sensorfragen), Füllwörter samt Artikeln (*de, het, een* · *il, la, l’* · *le, la, les, l’*) und Sprachantworten.
- **Einfache Beiträge:** Alle Pakete liegen in `custom_components/lexi_assist/language_presets.json` — eine neue Sprache ist nur ein neuer JSON-Eintrag.

---

## Installation

### Option A: über HACS (empfohlen)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Oder manuell in HACS:
1. Öffne in Home Assistant **HACS → Integrations**.
2. Klicke oben rechts auf **⋮** und wähle **Custom repositories**.
3. Füge `https://github.com/stanogustafik/Lexi-Assist-HA-integration` ein, Kategorie **Integration**, klicke **Add**.
4. Suche **LexiAssist Voice Lexicon**, klicke **Download** und **starte Home Assistant neu**.

### Option B: manuelle Installation

1. Kopiere den Ordner `custom_components/lexi_assist` in dein Home-Assistant-Konfigurationsverzeichnis:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Starte Home Assistant neu**.

---

## Ersteinrichtung und Verbindung mit Assist

1. **Integration hinzufügen:**
   - **Einstellungen → Geräte & Dienste → + Integration hinzufügen**, suche **LexiAssist Voice Lexicon**.
   - Bestätige oder ändere die vorgewählte **Startsprache der Sprachbefehle** (aus der Assist-Pipeline erkannt — oder **Custom / Empty Starter**, um bei null zu beginnen).
   - Optional einen KI-Fallback-Agenten angeben (z. B. `conversation.openai_conversation`) oder leer lassen für 100 % lokal.
2. **Mit der Sprach-Pipeline verbinden:**
   - **Einstellungen → Sprachassistenten**.
   - Öffne deine Pipeline mit Whisper + Piper (oder lege eine an).
   - Setze den **Konversationsagenten** auf **LexiAssist** und speichere.
3. **Befehle einrichten und Entitäten wählen:**
   - Klicke in der Home-Assistant-Seitenleiste auf **LexiAssist**.
   - Klicke in **Befehle** auf eine Domäne in der Liste oder auf **+ Neuer Befehl** und lege die Verben je Domäne fest (`light`, `switch`, `lock`, `cover`, `climate`…). Lass die Antwort leer, wenn du still ausführen willst.
   - Klicke in **Entitäten** auf **+ Neue Entität**, suche die Entität, wähle **Aktive Steuerung**, **Direkte Phrase** (automatisch für `script.*`, `scene.*`, `button.*` und `automation.*`) oder **Passiver Sensor**, füge Aliase/Phrasen und eine optionale Antwort hinzu und klicke oben auf **Speichern & neu erstellen**.
   - Farben, Helligkeit, Effekte und Modi richtest du in **Attribut-Befehle** ein, Befehle für mehrere Entitäten in **Gruppenbefehle**.
   - Was in welches Feld gehört, steht in der **Panel-Anleitung** unten.
   - Der **Live-Sprachtester** im Panel testet Phrasen als Probelauf oder echt.

### Optional: die erzeugten YAML-Automatisierungen
Wenn du die erzeugten `trigger: conversation`-Automatisierungen auch in die Automatisierungs-Engine von Home Assistant laden willst, füge diese Zeile in `configuration.yaml` ein:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Hinweis:** Bei mittleren und großen Setups (1.000+ Kombinationen) empfehlen wir **LexiAssist als Konversationsagenten** ohne `!include` der YAML-Datei (siehe Leistung unten).

---

## Panel-Anleitung: was in jeden Bereich gehört

LexiAssist rät keine Grammatik. Es erkennt nur die Wortformen, die du einträgst. In Sprachen mit Fällen (Slowakisch, Tschechisch, Polnisch, Kroatisch, Russisch, Ukrainisch, teilweise Deutsch) sagt man dieselbe Sache je nach Satz unterschiedlich: *der Spiegel* / *den Spiegel* / *vom Spiegel*. **Trage jede Form ein, die du wirklich sagst.** Die Beispiele unten zeigen dieselbe Einrichtung in mehreren Sprachen, damit sichtbar wird, welche Form in welches Feld gehört.

Allgemeine Regeln für alle Bereiche:

- Phrasen und Aliase durch Kommas trennen.
- Groß-/Kleinschreibung und Akzente werden beim Vergleich ignoriert, und Füllwörter aus **Befehle → ⚙ Engine- & Fallback-Einstellungen** (*bitte*, *mal*, *die*, *den*…) werden vor dem Vergleich entfernt.
- Leere Sprachantwort = stille Ausführung.
- Nichts ist aktiv, bevor du oben auf **Speichern & neu erstellen** klickst. Ungespeicherte Änderungen markiert ein **•** auf der Schaltfläche, und der Browser warnt, wenn du die Seite vor dem Speichern schließt oder neu lädst.
- Jeder Bereich funktioniert gleich: links die Liste der gespeicherten Einträge (nur sie scrollt), rechts der Editor. Neue Einträge entstehen direkt in der Liste und sind mit **neu** markiert — keine Pop-up-Fenster.
- **Die Entitätssuche** überall (Feld Entity ID, Suche, Ziele von Gruppenbefehlen) nimmt Wörter in beliebiger Reihenfolge, ignoriert Groß-/Kleinschreibung und Akzente und verträgt andere Endungen: *natasha big* und *Natasi* finden beide `light.big_natasha_light` mit dem Namen *Svetlo u Natasi*. Durchsucht werden Name, Aliase, Bereich und Entity-ID; Treffer im Namen stehen oben.

### Entitäten

Klicke auf **+ Neue Entität**: In der Liste erscheint ein neuer Eintrag mit **neu**, rechts öffnet sich der Editor. Tippe ein paar Wörter in **Entity ID** und wähle die Entität aus deinem Home Assistant; der Modus wird nach Domäne vorgewählt (Skripte und Szenen → ganze Phrase, Sensoren → passiver Sensor) und lässt sich in **Verhaltensmodus** ändern.

**Aktive Steuerung (Verb + Entität)** — die Verben kommen aus **Befehle**, die Namen der Entität von hier. LexiAssist verbindet sie in beiden Reihenfolgen (*Lampe an*, *an Lampe*).

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Gesprochener Name | die Schlafzimmerlampe | spálňovú lampu | lampu v ložnici | lampę w sypialni | bedroom lamp |
| Gebeugte Aliase | Schlafzimmerlampe, Lampe im Schlafzimmer | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | bedroom lamp, lamp |
| Optionale Sprachantwort | Ich schalte {spoken_label} ein. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Turning on {spoken_label}. |
| **Du sagst** | *Schlafzimmerlampe an* | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *turn on bedroom lamp* |

> Deutsche Artikel (*die*, *den*, *der*) sind Füllwörter, deshalb genügt *Schlafzimmerlampe*. Sagst du die Entität in einem anderen Fall (*im Schlafzimmer*, *vom Spiegel*), trage diese Form zusätzlich ein. Im Slowakischen reicht der Nominativ *spálňová lampa* für *zažni spálňovú lampu* nicht — nach dem Verb steht der Akkusativ.

**Direkte ganze Phrase (Skript / Szene / eigener Befehl)** — ganze Sätze eintragen; ein Verb aus Befehle wird nicht hinzugefügt.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Ganze Sprachphrasen | Küche saugen, sauge die Küche | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | vacuum the kitchen, clean the kitchen |
| Optionale Sprachantwort | Ich sauge die Küche. | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Cleaning the kitchen. |

**Passiver Sensor (direkte Antwort mit {state})** — die Phrase allein liest den Sensor, kein Verb nötig. `{state}` ist der aktuelle Wert.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Auslösephrasen | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | bedroom temperature, how warm is the bedroom |
| Sprachantwort | Im Schlafzimmer sind es {state} Grad. | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | The bedroom is at {state} degrees. |

LexiAssist setzt vor jede Phrase auch die Fragewörter aus **Befehle** (*wie ist die Temperatur im Schlafzimmer*). Eine Phrase, die schon eine Frage ist (sie beginnt mit einem Fragewort wie *wie* oder enthält *wie ist*), bekommt keines, sodass *wie ist wie ist die Temperatur* nie entsteht. Sind alle deine Phrasen ganze Fragen, entferne den Haken bei **Auch mit den Fragewörtern aus Befehle fragen**.

Weitere Werkzeuge in diesem Bereich: Suche (*Entität oder Alias suchen*), **Sortieren**, der Modus-Filter und **Duplizieren** — kopiert eine Entität mit allen Einstellungen; wähle dann in der Kopie eine andere Entität in *Entity ID* und passe die Aliase an. Eine unveränderte Kopie zu speichern zeigt eine Duplikat-Warnung.

### Gruppenbefehle

Eine Phrase für mehrere Entitäten gleichzeitig — ohne HA-Gruppen, und die Ziele können Domänen mischen: Lichter, Schalter, Ventilatoren, `input_boolean`, Mediaplayer, Klima, Luftbefeuchter, Warmwasserbereiter, Fernbedienungen, Sirenen, Kameras, Automatisierungen und Skripte. Klicke auf **+ Neuer Gruppenbefehl**.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Befehlsphrasen | alles aus, gute Nacht | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | all off, good night |
| Aktion | Ausschalten | Ausschalten | Ausschalten | Ausschalten | Ausschalten |
| Ziel-Entitäten | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |
| Optionale Sprachantwort | Alles ist aus. | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Everything is off. |

LexiAssist ruft für jede Domäne ihren eigenen Dienst auf (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …), alles auf einmal. **Umschalten** wird nur für Domänen angeboten, die es unterstützen; Entitäten, die die gewählte Aktion nicht können, sind in der Liste ausgegraut und, falls schon gewählt, in einer Warnung aufgeführt. Eine `automation` auszuschalten deaktiviert sie (Warnung wird angezeigt). Szenen lassen sich nicht ausschalten und werden daher nicht angeboten — nutze für eine Szene eine Entität im Modus ganze Phrase. Die Domänen-Schaltflächen über der Liste zeigen nur eine Domäne; die Suche funktioniert nach Name, Bereich oder Entity-ID in beliebiger Reihenfolge. Gruppenbefehle aus älteren Versionen (Licht / Schalter an/aus) werden automatisch umgewandelt.

### Attribut-Befehle

Befehle, die einen **Wert** setzen: Farbe, Helligkeit, Effekt, Klima-Modus / Preset / Lüfter, Temperatur, Rollladenposition, Quelle des Mediaplayers… Klicke auf **+ Neuer Attribut-Befehl**, wähle die Entität und ein unterstütztes Attribut.

> **Sprachphrasen sind ganze Phrasen mit dem Namen der Entität.** Nur *Helligkeit* genügt nicht — schreibe *Spiegel Helligkeit*, *Helligkeit vom Spiegel*, … in jeder Form, die du sagst. Den Wert (Zahl oder Listeneintrag) fügt LexiAssist hinzu.

**Zahlen-Attribute** (Helligkeit %, Temperatur, Position) — die Zahl kann überall im Satz stehen, mit oder ohne `%` / *Prozent* / *Grad*.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entität / Attribut | `light.mirror` · Helligkeit | `light.mirror` · Helligkeit | `light.mirror` · Helligkeit | `light.mirror` · Helligkeit | `light.mirror` · Helligkeit |
| Sprachphrasen | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | mirror brightness, set mirror brightness to, mirror light |
| Sprachantwort | Spiegel auf {number} %. | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Mirror set to {number} %. |
| **Du sagst** | *Spiegel Helligkeit 60* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *set mirror brightness to 70 percent* |

**Listen-Attribute** (Farbe, Effekt, Modi) — den Wert sagst du nach oder vor der Phrase. Für die Mitte schreibst du `{value}` in die Phrase. Werte kommen von der Entität (z. B. ihre `effect_list`), aus der eingebauten Datenbank (Farben, Modi…) oder werden von Hand ergänzt; jeder Wert kann eigene gebeugte Aliase haben.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entität / Attribut | `light.tree` · Farbe | `light.tree` · Farbe | `light.tree` · Farbe | `light.tree` · Farbe | `light.tree` · Farbe |
| Sprachphrasen | Baumfarbe, Farbe vom Baum, mach den Baum {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | tree colour, colour of the tree, make the tree {value} |
| Wert `green` → Aliase | grün | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | green |
| Sprachantwort | Der Baum leuchtet {option}. | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | The tree is now {option}. |
| **Du sagst** | *Baumfarbe grün* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *make the tree green* |

Die Antwort schreibst du selbst als ganzen Satz: `{number}` = die gesagte Zahl, `{option}` = der Wert, wie du ihn gesagt hast. Der Kasten **Beispielsätze:** unter dem Editor zeigt einige Sätze, die der Befehl versteht.

**Fernbedienungstasten** (`remote.*`, z. B. Android TV) — wähle das Attribut **Fernbedienung (send_command)**. Es ruft `remote.send_command` mit dem Wert als `command` auf. Klicke auf **📚 Aus Datenbank laden**, um gängige Tasten mit Aliasen in deiner Sprache hinzuzufügen (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, Pfeile, OK, PLAY / PAUSE), oder ergänze die Tastennamen deiner Fernbedienung von Hand. Die Antwort ist standardmäßig leer (still).

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| Entität / Attribut | `remote.android_tv` · Fernbedienung | `remote.android_tv` · Fernbedienung | `remote.android_tv` · Fernbedienung | `remote.android_tv` · Fernbedienung | `remote.android_tv` · Fernbedienung |
| Sprachphrasen | Fernseher | televízor, telku, android tv | televize, televizi | telewizor | tv, the tv |
| Wert `MUTE` → Aliase | stumm, Ton aus | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | mute, sound off |
| Wert `VOLUME_UP` → Aliase | lauter | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | volume up, louder |
| **Du sagst** | *Fernseher stumm* | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *mute the tv*, *tv louder* |

### Befehle

Gesprochene Verben für Ein/Aus-artige Befehle je Domäne, verwendet von Entitäten im Modus **Aktive Steuerung**. Die Domänen stehen links mit einer Vorschau ihrer Verben; klicke eine an und bearbeite sie rechts. **+ Neuer Befehl** fügt der geöffneten Domäne einen eigenen Befehl hinzu; **+ Andere Domain** öffnet jede andere Domäne aus deinem Home Assistant.

| Feld | 🇩🇪 Deutsch | 🇸🇰 Slowakisch | 🇨🇿 Tschechisch | 🇵🇱 Polnisch | 🇬🇧 Englisch |
|---|---|---|---|---|---|
| `light.turn_on` Aliase | an, einschalten, mach an | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | turn on, switch on |
| `light.turn_off` Aliase | aus, ausschalten, mach aus | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | turn off, switch off |
| `cover.close_cover` Aliase | zu, schließen | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | close, shut |
| Standard-Sprachantwort | Ich schalte {spoken_label} ein. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Turning on {spoken_label}. |

Verben stehen im Imperativ und ändern sich nicht mit der Entität; den Fall tragen die Aliase der Entität. Eine Antwort bei der Entität in **Entitäten** hat Vorrang vor der Standardantwort. Ein eigener Befehl fügt jeden anderen Home-Assistant-Dienst mit JSON-Datenvorlage hinzu. **⚙ Engine- & Fallback-Einstellungen** (Sprachpaket, KI-Fallback-Agent, Füllwörter, Systemantworten, Akzente ignorieren, unscharfe Suche) ist der erste Eintrag der Liste.

### Kombinationen

Übersicht aller Phrasen, die LexiAssist erzeugt hat (Phrase → Entität → Aktion → Typ → Antwort), und die erzeugte `lexi_assist_automations.yaml` mit der Schaltfläche **YAML kopieren**. Hier prüfst du, ob die Form, die du sagst, in der Liste steht.

- **Suche** in Phrase, Entität, Aktion und Antwort (Wörter in beliebiger Reihenfolge, ohne Akzente).
- **Quellen**-Filter: alle, Entitäten, Gruppenbefehle oder Attribut-Befehle. **Nur Kollisionen** zeigt Phrasen, die auf mehr als ein Ziel zeigen — benenne eine davon um. Ein Klick auf **Index-Kollisionen** oben öffnet diesen Filter direkt.
- **Ausschalten** neben einer Phrase markiert sie als unsinnig (z. B. falsche Wortstellung). Nach **Speichern & neu erstellen** erkennt LexiAssist sie nicht mehr und lässt sie im YAML weg. **Ausgeschaltet (N)** zeigt diese Phrasen; **Wiederherstellen** holt eine zurück.
- **Sortieren** nach Phrase A–Z / Z–A, Entität, Aktion / Domäne, Treffertyp oder neueste / älteste zuerst (nach Erstellungszeit der Entität bzw. des Befehls).
- Die Zeile unter der Leiste zeigt, wie viele Phrasen von wie vielen Treffern und insgesamt angezeigt werden; der Tabellenkopf bleibt beim Scrollen stehen.

### Live-Sprachtester

Tippe einen Satz genau so, wie Whisper ihn schreiben würde. **Probelauf** zeigt, was erkannt würde (Treffertyp, Entität, Dienstdaten, Antwort), ohne Geräte anzufassen; **In HA ausführen** führt ihn aus. *Kein lokaler Treffer* heißt, dass die getippte Form nicht in **Kombinationen** steht — ergänze die fehlende Form in den Aliasen oder Phrasen.

---

## Hybridmodus: zuerst das lokale Lexikon → dann der KI-Agent

LexiAssist ist als **sehr schneller lokaler Router vor deinem KI-Agenten** gedacht (OpenAI, Google Gemini, Ollama, Claude oder der eingebaute Home Assistant Assist):

```text
Stimme → Whisper (STT) → LexiAssist (< 1 ms lokale Prüfung)
                           ├── TREFFER     → führt HA-Dienst aus / liest Sensor → Piper antwortet sofort (KI wird NICHT aufgerufen)
                           └── KEIN TREFFER → gibt die ganze Anfrage an den KI-Fallback-Agenten → Piper spricht die KI-Antwort
```

### Hybridmodus einrichten

1. **Lass deinen KI-Agenten in Home Assistant installiert** (z. B. *OpenAI Conversation*, *Google Generative AI*, *Ollama* oder der Standardagent *Home Assistant*) — wähle ihn **nicht** direkt in der Assist-Pipeline.
2. **LexiAssist als Konversationsagenten der Pipeline setzen:** **Einstellungen → Sprachassistenten**, Pipeline öffnen und **Konversationsagent** auf **LexiAssist** setzen.
3. **KI-Fallback-Agenten in LexiAssist wählen:**
   - Öffne **LexiAssist** in der Seitenleiste.
   - **Befehle → ⚙ Engine- & Fallback-Einstellungen**.
   - Wähle im Feld **Optionaler KI-Fallback-Agent (wenn lokal nichts passt)** deinen KI-Agenten (z. B. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` oder `conversation.ollama_conversation`).
   - Klicke auf **Speichern & neu erstellen**.
   - *(Den Fallback-Agenten kannst du auch beim Hinzufügen der Integration oder unter **Einstellungen → Geräte & Dienste → LexiAssist → Konfigurieren** setzen.)*

Ab dann läuft jeder Alltagsbefehl aus deinem Lexikon lokal in **< 1 ms** ohne KI-Wartezeit und ohne Token-Kosten, während offene Fragen oder unbekannte Befehle nahtlos beim KI-Agenten landen.

---

## Leistung, Skalierung und Stabilität von Home Assistant

Eine häufige Frage: Bremsen Tausende erzeugte Kombinationen Home Assistant aus? Kurze Antwort: **In einem normalen Zuhause hat LexiAssist praktisch keinen Einfluss auf Home Assistant.**

### 1. Drei verschiedene Zeiten — und welche du bemerkst

| Was | Wann es läuft | Wovon es abhängt |
| :--- | :--- | :--- |
| **Neuaufbau beim Speichern** (Index kompilieren) | Nur wenn du auf **Speichern & neu erstellen** klickst oder Home Assistant startet | Von der Zahl der Kombinationen — das ist die Meldung *„Gespeichert — 491 Kombinationen, Index in 40 ms kompiliert“* |
| **Exakter Treffer / ohne Füllwörter / mit Zahl** | Bei jedem Sprachbefehl | Praktisch von nichts: eine `O(1)`-Hash-Suche |
| **Unscharfe Suche** | Nur wenn ein Satz keinen exakten Treffer hat (Tippfehler, KI-Frage) und die unscharfe Suche an ist | Von der Zahl der Kombinationen |

Die nach dem Speichern angezeigte Zeit ist also **nicht** die Dauer eines Sprachbefehls — es sind die einmaligen Kosten für den Aufbau des Index. Ein Sprachbefehl aus dem Lexikon wird in wenigen Mikrosekunden gefunden.

### 2. Messwerte

Gemessen mit LexiAssist 1.3.4 auf einem Desktop-PC (Python 3.11), Entitätsnamen aus Silben, unscharfe Suche an. Ein Raspberry Pi 4 oder ein kleiner Celeron-Rechner ist typischerweise **3–5× langsamer** (bei ausgelastetem System bis ~8×) — als Schätzung angegeben.

| Kombinationen | Neuaufbau beim Speichern — PC | Neuaufbau — Pi 4 (Schätzung) | Exakter Treffer | Unscharfe Suche (Tippfehler) — PC | Unscharf — Pi 4 (Schätzung) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Ein Satz, der gar nicht im Lexikon steht (z. B. eine Frage an den KI-Agenten), wird dank einer schnellen Vorprüfung selbst bei 30.000 Kombinationen in ~1–2 ms abgewiesen. Version 1.3.4 hat die unscharfe Suche gegenüber 1.3.3 um das 5–9-Fache und den Neuaufbau um etwa das 2-Fache beschleunigt, bei identischen Ergebnissen.

### 3. Wann große Lexika eine Rolle spielen
- **Unscharfe Suche:** über ~15.000 Kombinationen auf einem Raspberry Pi kann ein Tippfehler einige Hundert Millisekunden kosten. Stört das, deaktiviere *Lokale unscharfe Suche für kleine Whisper-Tippfehler aktivieren* — exakte Treffer bleiben sofort.
- **Manuelles `!include` von `lexi_assist_automations.yaml`:** Home Assistant kompiliert beim Neustart/Neuladen jede `trigger: conversation`-Regel; mehr als 2.000–5.000 davon verlangsamen Neustarts. Nutze stattdessen **LexiAssist als Konversationsagenten** (Standardmodus).

### So bleibt dein Lexikon schlank und schnell
- **Füge nur Entitäten hinzu, die du wirklich per Sprache steuerst** — die 400 Diagnose-Entitäten aus HA brauchst du nicht.
- **Vermeide unnötige `{area}`-Kombinationen**, wenn deine Aliase den Raum schon enthalten (z. B. Alias *„Schlafzimmerlampe“* — Bereichsfeld leer lassen).
- **Nutze LexiAssist als Konversationsagenten**, statt Tausende Trigger über `lexi_assist_automations.yaml` zu laden.

## Symbol der Integration

LexiAssist bringt transparente PNG-Symbole in `custom_components/lexi_assist/brand/` mit (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) für die lokale Symbolunterstützung benutzerdefinierter Integrationen in Home Assistant. Für ältere Home-Assistant-Versionen, die Symbole von `brands.home-assistant.io` laden, kannst du `assets/icon.png` und `assets/icon@2x.png` bei `home-assistant/brands` unter `custom_integrations/lexi_assist/` einreichen.

---

## Paketübersicht

- **Modus:** sauberes HACS-Release (keine vorinstallierten Entitäten, automatische Sprachwahl)
- **Startsprachen:** Slowakisch (`sk`), Tschechisch (`cs`), Polnisch (`pl`), Deutsch (`de`), Ungarisch (`hu`), Kroatisch (`hr`), Niederländisch (`nl`), Italienisch (`it`), Französisch (`fr`), Englisch (`en`), Russisch (`ru`), Ukrainisch (`uk`), Spanisch (`es`), Portugiesisch (`pt`) und Eigenes (`custom`)
- **Vorinstallierte Befehlsgruppen:** 10
- **Vorinstallierte Entitäten:** 0
- **Kombinationen:** werden beim Speichern kompiliert (wenige ms in einem normalen Zuhause), sobald du Entitäten hinzufügst
