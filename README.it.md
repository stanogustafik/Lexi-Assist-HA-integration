<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — lessico vocale per Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 **Italiano** · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** è un’integrazione personalizzata con un proprio pannello nella barra laterale di Home Assistant. Rende l’**Assist locale di Home Assistant (Whisper + Piper)** veloce e affidabile in **qualsiasi lingua** — soprattutto nelle lingue con declinazioni e coniugazioni come slovacco, ceco, polacco, tedesco, ungherese, croato e altre.

> Questa traduzione segue il [README.md](README.md) inglese, che è la versione principale. L’elenco delle modifiche ([CHANGELOG.md](CHANGELOG.md)) è in inglese.

---

## Perché è nato LexiAssist

L’assistente vocale integrato di Home Assistant funziona bene in inglese, dove i nomi cambiano poco forma (*„turn on bedroom lamp”*). In altre lingue però si presenta una scelta scomoda:

1. **Gli intent locali integrati non reggono declinazioni e linguaggio naturale:** le parole cambiano forma (in slovacco *lampa → lampu*), i verbi hanno diversi sinonimi quotidiani (*accendi, attiva, metti*) e i dispositivi hanno entity ID tecnici (come `switch.christmas_tree` o `light.pc_lamp_zb`) che non corrispondono a come si parla in casa.
2. **Delegare tutto a un agente IA / LLM è troppo lento:** un LLM risolve la grammatica, ma aggiunge **2–6 secondi di attesa** solo per accendere una lampada o chiedere la temperatura in camera — e spesso richiede API cloud o una GPU locale potente.

**LexiAssist elimina questo compromesso.** Ognuno costruisce un proprio dizionario di comandi, alias delle entità e risposte vocali per la propria lingua e casa. I comandi quotidiani vengono eseguiti **al 100 % in locale in meno di 1 millisecondo**, mentre le domande sconosciute possono passare facoltativamente a un agente IA.

---

## Quanto tempo e denaro fa risparmiare

In **modalità ibrida** LexiAssist gestisce i comandi quotidiani che conosce; all’agente IA arriva solo il resto. Ogni comando gestito in locale fa risparmiare il tempo di ragionamento dell’IA e i token di una richiesta. Home Assistant invia all’IA a **ogni** richiesta istruzioni, strumenti e l’elenco delle entità esposte, quindi anche *“accendi la lampada”* costa migliaia di token.

| Abitazione | Comandi al giorno | Tempo risparmiato al giorno | Tempo risparmiato al mese | Token risparmiati al giorno | Token risparmiati al mese | Costo IA risparmiato al mese* |
|---|---|---|---|---|---|---|
| Piccola (appartamento, ~30 entità) | 15 | ~45 s | ~23 min | ~75.000 | ~2,3 mln | ~0,20–3,40 $ |
| Media (casa, ~100 entità) | 40 | ~2 min | ~1 h | ~200.000 | ~6 mln | ~0,60–9 $ |
| Grande (casa smart, 200+ entità) | 100 | ~5 min | ~2,5 h | ~500.000 | ~15 mln | ~1,50–22,50 $ |

**Sono stime, non misurazioni.** Ipotesi:

- i comandi della tabella sono quelli che LexiAssist conosce (gli altri vanno comunque all’IA);
- un agente IA impiega circa **3 s** a rispondere, LexiAssist meno di 1 ms (riconoscimento vocale e sintesi vocale richiedono lo stesso tempo in entrambi i casi);
- una richiesta all’IA conta circa **5.000 token di input** — quanto riportano gli utenti di Home Assistant con circa 100 entità esposte; meno entità significano meno token, più entità molti di più;
- *costo: **0,10–1,50 $ per milione di token di input**, la fascia comune dei modelli cloud piccoli e medi nel 2026 (token di output esclusi). I prezzi cambiano: verifica con il tuo fornitore. Con un modello locale (Ollama, llama.cpp) risparmi tempo GPU ed elettricità invece di denaro.

Oltre ai numeri: i comandi locali funzionano anche quando cade internet o il servizio IA, e nulla di ciò che dici in casa esce di casa.

---

## Cosa fa LexiAssist

- **Alias dei comandi per dominio:** verbi pronunciati propri per qualsiasi servizio di Home Assistant, ad esempio:
  - `light.turn_on` → *accendi, attiva*
  - `light.turn_off` → *spegni, disattiva*
  - `lock.unlock` → *sblocca, apri*
  - `cover.close_cover` → *chiudi, abbassa*
- **Alias delle entità:** scegli un’entità reale direttamente dal tuo Home Assistant e inserisci esattamente le forme che usi (es. `light.pc_lamp_zb` → *lampada della camera, lampada*; `switch.christmas_tree` → *albero di Natale, albero*).
- **Controllo attivo, frasi complete, comandi di gruppo e sensori passivi:**
  - **Controllo attivo:** unisce i verbi del dominio agli alias dell’entità (`azione + entità`), chiama il servizio di Home Assistant e pronuncia una risposta facoltativa (o niente, se è vuota).
  - **Comandi di gruppo:** prima il comando vocale, poi *Accendi*, *Spegni* o *Commuta* e le entità di destinazione — miste tra luci, interruttori, ventilatori, lettori multimediali, clima, script e altri domini on/off. Non servono gruppi HA.
  - **Frase completa diretta (script, scene):** frasi intere direttamente per uno script, una scena, un pulsante o un’entità, senza verbo (es. `script.vacuum_kitchen` → *„pulisci la cucina”*).
  - **Sensore passivo:** la frase **senza verbo** legge il sensore (es. *„temperatura in camera”* dice il valore attuale di `sensor.bedroom_temperature`).
- **Comandi attributo (colore, luminosità, effetti, modalità, temperatura…):** una sezione dedicata ai comandi vocali completi che cambiano un attributo di un’entità. Scegli l’entità e un attributo supportato, scrivi frasi intere (con il nome dell’entità) e scegli i valori:
  - *colore dell’albero verde* → `light.turn_on` con `color_name: green`
  - *effetto albero let it snow* → `light.turn_on` con `effect: Let it snow` (es. catene luminose Govee)
  - *imposta la luminosità dello specchio a 50 %* → `light.turn_on` con `brightness_pct: 50`
  - *riscaldamento cucina caldo* → `climate.set_hvac_mode` con `hvac_mode: heat`
  - Copre modalità e temperatura del clima, colore/effetto/luminosità delle luci, sorgente e modalità audio dei lettori, potenza dell’aspirapolvere, posizione delle tapparelle, velocità e preset del ventilatore, umidificatori, scaldacqua, `select` / `input_select`, `number` / `input_number` — più un **servizio personalizzato** per tutto il resto.
  - Il valore si dice dopo o prima della frase; per metterlo in mezzo usa `{value}` (*accendi l’albero {value}*). I numeri possono stare ovunque nella frase.
  - I valori arrivano **dall’entità stessa** (la sua `effect_list`, `hvac_modes`, `source_list`, `options`…), dal **database integrato** (modalità, colori, tasti del telecomando con alias in 12 lingue) oppure li **aggiungi a mano**. Ogni valore può avere i propri alias.
  - L’intera risposta la scrivi tu; usa `{option}` (il valore come l’hai detto) o `{number}`.
- **Tasti del telecomando:** invia tasti come *MUTE* o *VOLUME_UP* alle entità `remote.*` (es. Android TV) con frasi come *tv muto*.
- **Ricerca intelligente, duplicazione e controllo dei duplicati:** trova le entità per nome, stanza, alias o entity ID con parole in qualsiasi ordine (accenti e desinenze non contano), duplica un’entità o un comando con un clic e ricevi un avviso prima di salvare frasi in conflitto.
- **Comandi personalizzati per qualsiasi dominio:** qualsiasi servizio di Home Assistant con un modello di dati in JSON.
- **Pannello tradotto:** inglese, slovacco, ceco, polacco, croato, tedesco, olandese, francese, italiano, russo e ucraino (segue la lingua del tuo profilo Home Assistant, modificabile nella barra in alto).
- **Aggiornamenti senza perdita di dati:** tutto ciò che configuri è salvato in `.storage/lexi_assist_workspace` e resta a ogni aggiornamento tramite HACS.
- **Pannello nativo nella barra laterale:** aggiungi, modifica e prova frasi direttamente in Home Assistant — le modifiche valgono subito, **senza riavvio**.

---

## Come funziona

### 1. Composizione automatica delle frasi
Non devi scrivere a mano decine di automazioni. Al salvataggio LexiAssist genera tutte le combinazioni sensate:

| Comando del dominio (`light.turn_on`) | × | Alias dell’entità (`light.pc_lamp_zb`) | → | Comandi vocali generati |
| :--- | :-: | :--- | :-: | :--- |
| `accendi`, `attiva` | × | `lampada della camera`, `lampada` | → | *accendi lampada della camera*, *accendi lampada*, *attiva lampada della camera*, *lampada accendi*, … (8 frasi esatte nei due ordini) |

### 2. Riconoscimento locale in quattro fasi, sotto il millisecondo
Quando Whisper trascrive la tua voce e invia il testo a **LexiAssist**, il motore lo risolve in locale in **< 1 ms** in quattro passaggi:

1. **Ricerca esatta O(1) in tabella hash** (facoltativamente senza accenti).
2. **Rimozione delle parole di cortesia e riempitive** (*per favore, la, il, lo…* — impostabili da te), così *„accendi per favore la lampada della camera”* corrisponde comunque esattamente.
3. **Estrazione dei numeri** (luminosità in percentuale, temperatura del termostato).
4. **Corrispondenza approssimativa facoltativa** (intercetta piccoli errori di Whisper secondo una soglia regolabile).

Se una frase **non** è nel tuo lessico (es. *„Quanto dista la Luna?”*), LexiAssist può inoltrarla a un **agente IA di riserva facoltativo** — controlli la casa all’istante in locale e hai l’IA per tutto il resto.

### 3. Doppia esecuzione in Home Assistant
- **Principale (senza configurazione):** LexiAssist registra una `ConversationEntity` nativa. Scelta nella pipeline Assist, chiama i servizi e legge gli stati dei sensori direttamente.
- **Secondaria (sincronizzazione YAML automatica):** all’avvio e a ogni **Salva e ricostruisci** LexiAssist scrive anche automazioni native `trigger: conversation` (con `set_conversation_response`) in `/config/lexi_assist_automations.yaml`.

---

## Funziona in ogni lingua

LexiAssist dichiara il supporto `MATCH_ALL` e la normalizzazione Unicode completa, quindi funziona in **qualsiasi lingua** gestita dal tuo Whisper/STT e Piper/TTS:

- **Scelta automatica della lingua:** quando aggiungi l’integrazione, LexiAssist controlla la lingua della tua **pipeline Assist (STT/TTS)** (altrimenti la lingua di sistema di HA) e preseleziona il pacchetto linguistico adatto.
- **Pacchetti iniziali inclusi:** **slovacco, ceco, polacco, tedesco, ungherese, croato, olandese, italiano, francese, inglese, russo, ucraino, spagnolo e portoghese**, più **Personalizzato / vuoto** per qualsiasi altra lingua. Ogni pacchetto contiene i verbi di tutti i giorni (luci, interruttori, serrature, tapparelle, domande sui sensori), parole riempitive inclusi gli articoli (*de, het, een* · *il, la, l’* · *le, la, les, l’*) e risposte vocali.
- **Contributi semplici:** tutti i pacchetti sono in `custom_components/lexi_assist/language_presets.json` — una nuova lingua è solo una nuova voce JSON.

---

## Installazione

### Opzione A: tramite HACS (consigliato)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Oppure a mano in HACS:
1. In Home Assistant apri **HACS → Integrations**.
2. Clicca **⋮** in alto a destra e scegli **Custom repositories**.
3. Incolla `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, categoria **Integration**, clicca **Add**.
4. Cerca **LexiAssist Voice Lexicon**, clicca **Download** e **riavvia Home Assistant**.

### Opzione B: installazione manuale

1. Copia la cartella `custom_components/lexi_assist` nella cartella di configurazione di Home Assistant:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Riavvia Home Assistant**.

---

## Prima configurazione e collegamento ad Assist

1. **Aggiungi l’integrazione:**
   - **Impostazioni → Dispositivi e servizi → + Aggiungi integrazione**, cerca **LexiAssist Voice Lexicon**.
   - Conferma o cambia la **lingua iniziale dei comandi vocali** preselezionata (rilevata dalla pipeline Assist — oppure **Custom / Empty Starter** per partire da zero).
   - Facoltativamente inserisci un agente IA di riserva (es. `conversation.openai_conversation`) o lascia vuoto per la modalità 100 % locale.
2. **Collega alla pipeline vocale:**
   - **Impostazioni → Assistenti vocali**.
   - Apri la tua pipeline con Whisper + Piper (o creane una).
   - Imposta l’**Agente di conversazione** su **LexiAssist** e salva.
3. **Configura i comandi e scegli le entità:**
   - Nella barra laterale di Home Assistant clicca **LexiAssist**.
   - In **Comandi** clicca un dominio nell’elenco o **+ Nuovo comando** e imposta i verbi per dominio (`light`, `switch`, `lock`, `cover`, `climate`…). Lascia vuota la risposta se preferisci l’esecuzione silenziosa.
   - In **Entità** clicca **+ Nuova entità**, cerca l’entità, scegli **Controllo attivo**, **Frase diretta** (automatico per `script.*`, `scene.*`, `button.*` e `automation.*`) o **Sensore passivo**, aggiungi alias/frasi e una risposta facoltativa e clicca **Salva e ricostruisci** nella barra in alto.
   - Colori, luminosità, effetti e modalità si impostano in **Comandi attributo**, i comandi per più entità in **Comandi di gruppo**.
   - Cosa scrivere in ogni campo è spiegato nella **Guida al pannello** qui sotto.
   - Il **Tester vocale dal vivo** nel pannello prova le frasi a vuoto o davvero.

### Facoltativo: le automazioni YAML generate
Se vuoi caricare le automazioni `trigger: conversation` generate anche nel motore di automazione di Home Assistant, aggiungi questa riga a `configuration.yaml`:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Nota:** per configurazioni medie e grandi (1.000+ combinazioni) consigliamo **LexiAssist come agente di conversazione** senza `!include` del file YAML (vedi Prestazioni più sotto).

---

## Guida al pannello: cosa scrivere in ogni sezione

LexiAssist non indovina la grammatica. Riconosce solo le forme che scrivi. Se dici la stessa cosa in modi diversi (*la lampada*, *lampada*, *della lampada*), **scrivi ogni forma che usi davvero.** Nelle lingue con i casi (slovacco, ceco, polacco, croato, russo, ucraino, in parte tedesco) è ancora più importante — gli esempi qui sotto mostrano la stessa configurazione in più lingue, così si vede quale forma va in quale campo.

Regole generali per tutte le sezioni:

- Separa frasi e alias con virgole.
- Maiuscole e accenti vengono ignorati nel confronto, e le parole riempitive di **Comandi → ⚙ Impostazioni motore e fallback** (*per favore*, *il*, *la*… — da aggiungere tu) vengono tolte prima del confronto.
- Risposta vocale vuota = esecuzione silenziosa.
- Nulla è attivo finché non clicchi **Salva e ricostruisci** nella barra in alto. Le modifiche non salvate sono segnate con **•** sul pulsante, e il browser avvisa se chiudi o ricarichi la pagina prima di salvare.
- Ogni sezione funziona allo stesso modo: a sinistra l’elenco degli elementi salvati (scorre solo quello), a destra l’editor. I nuovi elementi nascono direttamente nell’elenco e sono segnati con **nuova** — nessuna finestra pop-up.
- **La ricerca delle entità** ovunque (campo Entity ID, ricerca, destinazioni dei comandi di gruppo) accetta parole in qualsiasi ordine, ignora maiuscole e accenti e tollera desinenze diverse: *natasha big* e *Natasi* trovano entrambe `light.big_natasha_light` con nome *Svetlo u Natasi*. Si cerca in nome, alias, stanza ed entity ID; le corrispondenze nel nome vengono prima.

### Entità

Clicca **+ Nuova entità**: nell’elenco compare un nuovo elemento segnato **nuova** e a destra si apre l’editor. Scrivi qualche parola in **Entity ID** e scegli l’entità dal tuo Home Assistant; la modalità è preselezionata in base al dominio (script e scene → frase completa, sensori → sensore passivo) e si cambia in **Modalità di funzionamento**.

**Controllo attivo (verbo + entità)** — i verbi vengono da **Comandi**, i nomi dell’entità da qui. LexiAssist li unisce nei due ordini (*accendi lampada*, *lampada accendi*).

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Nome pronunciato | la lampada della camera | spálňovú lampu | lampu v ložnici | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Alias pronunciati | lampada della camera, lampada | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Risposta vocale facoltativa | Accendo {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Dici** | *accendi lampada della camera* | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Aggiungi gli articoli (*il*, *lo*, *la*, *l’*) alle parole riempitive: così basta *lampada della camera* e *accendi la lampada della camera* funziona lo stesso. In slovacco il nominativo *spálňová lampa* non basta per *zažni spálňovú lampu* — dopo il verbo si usa l’accusativo, ed è quella la forma da scrivere.

**Frase completa diretta (script / scena / comando personale)** — scrivi frasi intere; nessun verbo di Comandi viene aggiunto.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Frasi vocali complete | pulisci la cucina, aspira la cucina | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Risposta vocale facoltativa | Pulisco la cucina. | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Sensore passivo (risposta diretta con {state})** — la frase da sola legge il sensore, niente verbo. `{state}` è il valore attuale.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Frasi di attivazione | temperatura in camera, quanti gradi ci sono in camera | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Risposta vocale | In camera ci sono {state} gradi. | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist mette davanti a ogni frase anche le domande di **Comandi** (*qual è la temperatura in camera*). Una frase che è già una domanda (inizia con una parola interrogativa come *qual* o contiene *qual è*) non ne riceve nessuna, quindi *qual è qual è la temperatura* non viene mai creata. Se tutte le tue frasi sono domande complete, togli la spunta da **Chiedi anche con le domande di Comandi**.

Altri strumenti di questa sezione: ricerca (*Cerca entità o alias*), **Ordina per**, il filtro della modalità e **Duplica** — copia un’entità con tutte le impostazioni; nella copia scegli poi un’altra entità in *Entity ID* e adatta gli alias. Salvare una copia invariata mostra un avviso di duplicato.

### Comandi di gruppo

Una frase per più entità insieme — senza gruppi HA, e le destinazioni possono mescolare domini: luci, interruttori, ventilatori, `input_boolean`, lettori multimediali, clima, umidificatori, scaldacqua, telecomandi, sirene, telecamere, automazioni e script. Clicca **+ Nuovo comando di gruppo**.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Frasi del comando | spegni tutto, buonanotte | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Azione | Spegni | Spegni | Spegni | Spegni | Spegni | Spegni |
| Entità di destinazione | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |  |
| Risposta vocale facoltativa | Ho spento tutto. | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist chiama per ogni dominio il suo servizio (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …), tutto in una volta. **Commuta** è offerto solo per i domini che lo supportano; le entità che non possono eseguire l’azione scelta sono grigie nell’elenco e, se già selezionate, elencate in un avviso. Spegnere un’`automation` la disattiva (viene mostrato un avviso). Le scene non si possono spegnere, quindi non sono offerte — per una scena usa un’entità in modalità frase completa. I pulsanti dei domini sopra l’elenco mostrano un solo dominio; la ricerca funziona per nome, stanza o entity ID in qualsiasi ordine. I comandi di gruppo delle versioni precedenti (luci / interruttori on/off) vengono convertiti automaticamente.

### Comandi attributo

Comandi che impostano un **valore**: colore, luminosità, effetto, modalità del clima / preset / ventilatore, temperatura, posizione delle tapparelle, sorgente del lettore… Clicca **+ Nuovo comando attributo**, scegli l’entità e un attributo supportato.

> **Le frasi vocali sono frasi intere con il nome dell’entità.** Solo *luminosità* non basta — scrivi *luminosità specchio*, *luminosità dello specchio*, … in ogni forma che usi. Il valore (numero o voce dell’elenco) lo aggiunge LexiAssist.

**Attributi numerici** (luminosità %, temperatura, posizione) — il numero può stare ovunque nella frase, con o senza `%` / *percento* / *gradi*.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entità / Attributo | `light.mirror` · Luminosità | `light.mirror` · Luminosità | `light.mirror` · Luminosità | `light.mirror` · Luminosità | `light.mirror` · Luminosità | `light.mirror` · Luminosità |
| Frasi vocali | luminosità specchio, luminosità dello specchio, imposta la luminosità dello specchio a | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Risposta vocale | Specchio al {number} %. | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Dici** | *imposta la luminosità dello specchio a 50 %* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Attributi a elenco** (colore, effetto, modalità) — il valore si dice dopo o prima della frase. Per metterlo in mezzo scrivi `{value}` nella frase. I valori arrivano dall’entità (es. la sua `effect_list`), dal database integrato (colori, modalità…) o li aggiungi a mano; ogni valore può avere i propri alias.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entità / Attributo | `light.tree` · Colore | `light.tree` · Colore | `light.tree` · Colore | `light.tree` · Colore | `light.tree` · Colore | `light.tree` · Colore |
| Frasi vocali | colore dell’albero, albero colore, accendi l’albero {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Valore `green` → alias | verde | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | grün | green |
| Risposta vocale | L’albero è {option}. | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Dici** | *colore dell’albero verde* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

La risposta la scrivi tu come frase intera: `{number}` = il numero pronunciato, `{option}` = il valore come l’hai detto. Il riquadro **Frasi di esempio:** sotto l’editor mostra alcune frasi che il comando capisce.

**Tasti del telecomando** (`remote.*`, es. Android TV) — scegli l’attributo **Telecomando (send_command)**. Chiama `remote.send_command` con il valore come `command`. Clicca **📚 Carica dal database** per aggiungere i tasti comuni con alias nella tua lingua (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, frecce, OK, PLAY / PAUSE), oppure scrivi a mano i nomi dei tasti del tuo telecomando. La risposta è vuota per impostazione predefinita (silenzioso).

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| Entità / Attributo | `remote.android_tv` · Telecomando | `remote.android_tv` · Telecomando | `remote.android_tv` · Telecomando | `remote.android_tv` · Telecomando | `remote.android_tv` · Telecomando | `remote.android_tv` · Telecomando |
| Frasi vocali | tv, televisore | televízor, telku, android tv | televize, televizi | telewizor | Fernseher | tv, the tv |
| Valore `MUTE` → alias | muto, togli l’audio | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Valore `VOLUME_UP` → alias | alza il volume, più forte | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | lauter | volume up, louder |
| **Dici** | *tv muto*, *alza il volume tv* | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Comandi

Verbi pronunciati per i comandi di tipo accendi / spegni per dominio, usati dalle entità in modalità **Controllo attivo**. I domini sono a sinistra con un’anteprima dei verbi; clicca un dominio e modificalo a destra. **+ Nuovo comando** aggiunge un comando personalizzato al dominio aperto; **+ Altro dominio** apre qualsiasi altro dominio del tuo Home Assistant.

| Campo | 🇮🇹 italiano | 🇸🇰 slovacco | 🇨🇿 ceco | 🇵🇱 polacco | 🇩🇪 tedesco | 🇬🇧 inglese |
|---|---|---|---|---|---|---|
| alias `light.turn_on` | accendi, attiva | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| alias `light.turn_off` | spegni, disattiva | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| alias `cover.close_cover` | chiudi, abbassa | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | zu, schließen | close, shut |
| Risposta vocale predefinita | Accendo {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

I verbi sono all’imperativo e non cambiano con l’entità. Una risposta impostata sull’entità in **Entità** ha la precedenza su quella predefinita. Un comando personalizzato aggiunge qualsiasi altro servizio di Home Assistant con un modello di dati in JSON. **⚙ Impostazioni motore e fallback** (pacchetto linguistico, agente IA di riserva, parole riempitive, risposte di sistema, ignorare gli accenti, corrispondenza approssimativa) è la prima voce dell’elenco.

### Combinazioni

Panoramica di tutte le frasi generate da LexiAssist (frase → entità → azione → tipo → risposta) e il file `lexi_assist_automations.yaml` generato con il pulsante **Copia YAML**. Qui controlli che la forma che dici sia nell’elenco.

- **Ricerca** in frase, entità, azione e risposta (parole in qualsiasi ordine, senza accenti).
- Filtro per **fonte**: tutto, entità, comandi di gruppo o comandi attributo. **Solo collisioni** mostra le frasi che portano a più di una destinazione — rinominane una. Un clic su **Collisioni nell'indice** in alto apre direttamente questo filtro.
- **Disattiva** accanto a una frase la segna come senza senso (ad es. un ordine delle parole sbagliato). Dopo **Salva e ricostruisci** LexiAssist non la riconosce più e la esclude dallo YAML. **Disattivate (N)** mostra queste frasi; **Ripristina** ne riporta indietro una.
- **Ordina per** frase A–Z / Z–A, entità, azione / dominio, tipo di corrispondenza o più recenti / più vecchie (in base a quando l’entità o il comando sono stati creati).
- La riga sotto la barra mostra quante frasi sono visualizzate su quante corrispondenze e sul totale; l’intestazione della tabella resta ferma durante lo scorrimento.

### Tester vocale dal vivo

Scrivi una frase esattamente come la scriverebbe Whisper. **Prova a vuoto** mostra cosa verrebbe riconosciuto (tipo di corrispondenza, entità, dati del servizio, risposta) senza toccare i dispositivi; **Esegui in HA** la esegue. *Nessuna corrispondenza locale* significa che la forma scritta non è in **Combinazioni** — aggiungi la forma mancante agli alias o alle frasi.

---

## Modalità ibrida: prima il lessico locale → poi l’agente IA

LexiAssist è pensato come **router locale velocissimo davanti al tuo agente IA** (OpenAI, Google Gemini, Ollama, Claude o l’Assist integrato di Home Assistant):

```text
Voce → Whisper (STT) → LexiAssist (< 1 ms di controllo locale)
                          ├── TROVATO     → esegue il servizio HA / legge il sensore → Piper risponde subito (l’IA NON viene chiamata)
                          └── NON TROVATO → inoltra l’intera richiesta all’agente IA di riserva → Piper pronuncia la risposta dell’IA
```

### Come configurare la modalità ibrida

1. **Lascia installato il tuo agente IA** in Home Assistant (es. *OpenAI Conversation*, *Google Generative AI*, *Ollama* o l’agente predefinito *Home Assistant*) — **non** sceglierlo direttamente nella pipeline Assist.
2. **Imposta LexiAssist come agente di conversazione della pipeline:** **Impostazioni → Assistenti vocali**, apri la pipeline e imposta l’**Agente di conversazione** su **LexiAssist**.
3. **Scegli l’agente IA di riserva in LexiAssist:**
   - Apri **LexiAssist** nella barra laterale.
   - **Comandi → ⚙ Impostazioni motore e fallback**.
   - Nel campo **Agente IA di riserva facoltativo (se non c'è corrispondenza locale)** scegli il tuo agente IA (es. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` o `conversation.ollama_conversation`).
   - Clicca **Salva e ricostruisci**.
   - *(L’agente di riserva si può impostare anche quando aggiungi l’integrazione o in **Impostazioni → Dispositivi e servizi → LexiAssist → Configura**.)*

Da quel momento ogni comando quotidiano del tuo lessico gira in locale in **< 1 ms**, senza attese dell’IA e senza costi di token, mentre domande aperte o comandi sconosciuti passano senza interruzioni all’agente IA.

---

## Prestazioni, scalabilità e stabilità di Home Assistant

Una domanda frequente: migliaia di combinazioni generate rallentano Home Assistant? Risposta breve: **in una casa normale LexiAssist non ha praticamente alcun impatto su Home Assistant.**

### 1. Tre tempi diversi — e quale noti

| Cosa | Quando viene eseguito | Da cosa dipende |
| :--- | :--- | :--- |
| **Ricostruzione al salvataggio** (compilazione dell’indice) | Solo quando clicchi **Salva e ricostruisci** o all’avvio di Home Assistant | Dal numero di combinazioni — è il messaggio *„Salvato — 491 combinazioni, indice compilato in 40 ms”* |
| **Corrispondenza esatta / senza riempitivi / con numero** | A ogni comando vocale | Praticamente da nulla: una ricerca hash `O(1)` |
| **Corrispondenza approssimativa** | Solo quando una frase non ha corrispondenza esatta (errore, domanda per l’IA) e la corrispondenza approssimativa è attiva | Dal numero di combinazioni |

Il tempo mostrato dopo il salvataggio **non** è quindi la durata di un comando vocale — è il costo una tantum della costruzione dell’indice. Un comando vocale presente nel lessico viene trovato in pochi microsecondi.

### 2. Valori misurati

Misurati con LexiAssist 1.3.4 su un PC desktop (Python 3.11), nomi delle entità composti da sillabe, corrispondenza approssimativa attiva. Un Raspberry Pi 4 o un piccolo PC Celeron è di solito **3–5× più lento** (fino a ~8× su un sistema carico) — indicato come stima.

| Combinazioni | Ricostruzione al salvataggio — PC | Ricostruzione — Pi 4 (stima) | Corrispondenza esatta | Approssimativa (errore) — PC | Approssimativa — Pi 4 (stima) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Una frase che non è affatto nel lessico (es. una domanda per l’agente IA) viene scartata grazie a un rapido controllo preliminare in ~1–2 ms anche con 30.000 combinazioni. La versione 1.3.4 ha reso la corrispondenza approssimativa 5–9 volte più veloce e la ricostruzione circa 2 volte più veloce rispetto alla 1.3.3, con risultati identici.

### 3. Quando conta un lessico grande
- **Corrispondenza approssimativa:** oltre ~15.000 combinazioni su un Raspberry Pi, un errore può costare qualche centinaio di millisecondi. Se dà fastidio, disattiva *Abilita la corrispondenza approssimativa locale per piccoli errori di Whisper* — le corrispondenze esatte restano immediate.
- **`!include` manuale di `lexi_assist_automations.yaml`:** Home Assistant compila a ogni riavvio/ricaricamento ogni regola `trigger: conversation`; oltre 2.000–5.000 rallentano i riavvii. Usa invece **LexiAssist come agente di conversazione** (modalità predefinita).

### Come mantenere il lessico snello e veloce
- **Aggiungi solo le entità che controlli davvero con la voce** — non servono tutte le 400 entità diagnostiche di HA.
- **Evita combinazioni `{area}` inutili** se gli alias contengono già la stanza (es. alias *„lampada della camera”* — lascia vuoto il campo stanza).
- **Usa LexiAssist come agente di conversazione** invece di caricare migliaia di trigger tramite `lexi_assist_automations.yaml`.

## Icona dell’integrazione

LexiAssist include icone PNG trasparenti in `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) per il supporto locale delle icone delle integrazioni personalizzate in Home Assistant. Per le versioni più vecchie di Home Assistant che prendono le icone da `brands.home-assistant.io`, puoi inviare `assets/icon.png` e `assets/icon@2x.png` a `home-assistant/brands` in `custom_integrations/lexi_assist/`.

---

## Riepilogo del pacchetto

- **Modalità:** release HACS pulita (nessuna entità precaricata, scelta automatica della lingua)
- **Lingue iniziali:** slovacco (`sk`), ceco (`cs`), polacco (`pl`), tedesco (`de`), ungherese (`hu`), croato (`hr`), olandese (`nl`), italiano (`it`), francese (`fr`), inglese (`en`), russo (`ru`), ucraino (`uk`), spagnolo (`es`), portoghese (`pt`) e Personalizzato (`custom`)
- **Gruppi di comandi preimpostati:** 10
- **Entità precaricate:** 0
- **Combinazioni:** compilate al salvataggio (pochi ms in una casa normale), appena aggiungi le entità
