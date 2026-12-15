<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — lexique vocal pour Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 [Polski](README.pl.md) · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 **Français**

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** est une intégration personnalisée avec son propre panneau dans la barre latérale de Home Assistant. Elle rend l’**Assist local de Home Assistant (Whisper + Piper)** rapide et fiable dans **n’importe quelle langue** — en particulier les langues à déclinaisons et conjugaisons comme le slovaque, le tchèque, le polonais, l’allemand, le hongrois, le croate et d’autres.

> Cette traduction suit le [README.md](README.md) anglais, qui est la version principale. Le journal des modifications ([CHANGELOG.md](CHANGELOG.md)) est en anglais.

---

## Pourquoi LexiAssist existe

L’assistant vocal intégré de Home Assistant fonctionne bien en anglais, où les noms changent peu de forme (*« turn on bedroom lamp »*). Dans d’autres langues, on se retrouve face à un choix pénible :

1. **Les intentions locales intégrées butent sur les déclinaisons et le langage naturel :** les mots changent de forme (en slovaque *lampa → lampu*), les verbes ont plusieurs synonymes courants (*allume, active, mets*) et les appareils ont des entity ID techniques (comme `switch.christmas_tree` ou `light.pc_lamp_zb`) qui ne correspondent pas à la façon dont on parle chez soi.
2. **Tout confier à un agent IA / LLM est trop lent :** un LLM règle la grammaire, mais ajoute **2 à 6 secondes d’attente** rien que pour allumer une lampe ou demander la température de la chambre — et demande souvent des API cloud ou un GPU local puissant.

**LexiAssist supprime ce compromis.** Chacun construit son propre dictionnaire de commandes, d’alias d’entités et de réponses vocales pour sa langue et sa maison. Les commandes du quotidien s’exécutent **à 100 % en local en moins d’une milliseconde**, et les questions inconnues peuvent être transmises à un agent IA si on le souhaite.

---

## Combien de temps et d’argent il fait gagner

En **mode hybride**, LexiAssist traite les commandes du quotidien qu’il connaît ; seul le reste part vers votre agent IA. Chaque commande traitée en local économise le temps de réflexion de l’IA et les tokens d’une requête. Home Assistant envoie à l’IA, à **chaque** requête, les instructions, les outils et la liste des entités exposées : même *« allume la lampe »* coûte des milliers de tokens.

| Foyer | Commandes par jour | Temps gagné par jour | Temps gagné par mois | Tokens économisés par jour | Tokens économisés par mois | Coût IA économisé par mois* |
|---|---|---|---|---|---|---|
| Petit (appartement, ~30 entités) | 15 | ~45 s | ~23 min | ~75 000 | ~2,3 M | ~0,20–3,40 $ |
| Moyen (maison, ~100 entités) | 40 | ~2 min | ~1 h | ~200 000 | ~6 M | ~0,60–9 $ |
| Grand (maison connectée, 200+ entités) | 100 | ~5 min | ~2,5 h | ~500 000 | ~15 M | ~1,50–22,50 $ |

**Ce sont des estimations, pas des mesures.** Hypothèses :

- les commandes du tableau sont connues de LexiAssist (les autres vont toujours à l’IA) ;
- un agent IA met environ **3 s** à répondre, LexiAssist moins de 1 ms (la reconnaissance et la synthèse vocales prennent le même temps dans les deux cas) ;
- une requête IA compte environ **5 000 tokens d’entrée** — ce que signalent les utilisateurs de Home Assistant avec une centaine d’entités exposées ; moins d’entités, moins de tokens, plus d’entités, beaucoup plus ;
- *coût : **0,10–1,50 $ par million de tokens d’entrée**, la fourchette courante des petits et moyens modèles cloud en 2026 (tokens de sortie non comptés). Les prix changent : vérifiez chez votre fournisseur. Avec un modèle local (Ollama, llama.cpp), vous économisez du temps GPU et de l’électricité plutôt que de l’argent.

Au-delà des chiffres : les commandes locales fonctionnent même quand internet ou le service IA tombe, et rien de ce que vous dites chez vous ne quitte la maison.

---

## Ce que fait LexiAssist

- **Alias de commandes par domaine :** vos propres verbes pour n’importe quel service Home Assistant, par exemple :
  - `light.turn_on` → *allume, active*
  - `light.turn_off` → *éteins, coupe*
  - `lock.unlock` → *déverrouille, ouvre*
  - `cover.close_cover` → *ferme, baisse*
- **Alias d’entités :** choisissez une vraie entité directement dans votre Home Assistant et saisissez exactement les formes que vous dites (p. ex. `light.pc_lamp_zb` → *lampe de la chambre, lampe* ; `switch.christmas_tree` → *sapin de Noël, sapin*).
- **Contrôle actif, phrases complètes, commandes de groupe et capteurs passifs :**
  - **Contrôle actif :** associe les verbes du domaine aux alias de l’entité (`action + entité`), appelle le service Home Assistant et prononce une réponse facultative (ou rien si elle est vide).
  - **Commandes de groupe :** d’abord la commande vocale, puis *Allumer*, *Éteindre* ou *Basculer* et les entités cibles — mélangeant lumières, interrupteurs, ventilateurs, lecteurs multimédias, climatisation, scripts et autres domaines marche/arrêt. Pas besoin de groupes HA.
  - **Phrase complète directe (scripts, scènes) :** des phrases entières directement pour un script, une scène, un bouton ou une entité, sans verbe (p. ex. `script.vacuum_kitchen` → *« aspire la cuisine »*).
  - **Capteur passif :** la phrase **sans verbe** lit le capteur (p. ex. *« température de la chambre »* donne la valeur actuelle de `sensor.bedroom_temperature`).
- **Commandes d’attribut (couleur, luminosité, effets, modes, température…) :** une section dédiée aux commandes vocales complètes qui modifient un attribut d’une entité. Choisissez l’entité et un attribut pris en charge, écrivez des phrases entières (avec le nom de l’entité) et choisissez les valeurs :
  - *couleur du sapin vert* → `light.turn_on` avec `color_name: green`
  - *effet du sapin let it snow* → `light.turn_on` avec `effect: Let it snow` (p. ex. guirlandes Govee)
  - *règle la luminosité du miroir à 50 %* → `light.turn_on` avec `brightness_pct: 50`
  - *chauffage cuisine chauffe* → `climate.set_hvac_mode` avec `hvac_mode: heat`
  - Couvre les modes et la température de climatisation, la couleur/l’effet/la luminosité des lumières, la source et le mode audio des lecteurs, la puissance de l’aspirateur, la position des volets, la vitesse et le préréglage du ventilateur, les humidificateurs, les chauffe-eau, `select` / `input_select`, `number` / `input_number` — plus un **service personnalisé** pour tout le reste.
  - La valeur se dit après ou avant la phrase ; pour la mettre au milieu, utilisez `{value}` (*allume le sapin en {value}*). Les nombres peuvent se trouver n’importe où dans la phrase.
  - Les valeurs viennent **de l’entité elle-même** (sa `effect_list`, `hvac_modes`, `source_list`, `options`…), de la **base intégrée** (modes, couleurs, touches de télécommande avec alias en 12 langues) ou sont **ajoutées à la main**. Chaque valeur peut avoir ses propres alias.
  - Vous écrivez vous-même la réponse entière ; utilisez `{option}` (la valeur telle que dite) ou `{number}`.
- **Touches de télécommande :** envoyez des touches comme *MUTE* ou *VOLUME_UP* aux entités `remote.*` (p. ex. Android TV) avec des phrases comme *coupe le son télé*.
- **Recherche intelligente, duplication et contrôle des doublons :** trouvez les entités par nom, pièce, alias ou entity ID avec des mots dans n’importe quel ordre (sans tenir compte des accents ni des terminaisons), dupliquez une entité ou une commande en un clic et recevez un avertissement avant d’enregistrer des phrases en conflit.
- **Commandes personnalisées pour tout domaine :** n’importe quel service Home Assistant avec un modèle de données JSON.
- **Panneau traduit :** anglais, slovaque, tchèque, polonais, croate, allemand, néerlandais, français, italien, russe et ukrainien (suit la langue de votre profil Home Assistant, modifiable dans la barre du haut).
- **Mises à jour sans perte de données :** tout ce que vous configurez est stocké dans `.storage/lexi_assist_workspace` et conservé à chaque mise à jour via HACS.
- **Panneau natif dans la barre latérale :** ajoutez, modifiez et testez des phrases directement dans Home Assistant — les changements s’appliquent tout de suite, **sans redémarrage**.

---

## Fonctionnement

### 1. Composition automatique des phrases
Inutile d’écrire à la main des dizaines d’automatisations. À l’enregistrement, LexiAssist génère toutes les combinaisons pertinentes :

| Commande du domaine (`light.turn_on`) | × | Alias de l’entité (`light.pc_lamp_zb`) | → | Commandes vocales générées |
| :--- | :-: | :--- | :-: | :--- |
| `allume`, `active` | × | `lampe de la chambre`, `lampe` | → | *allume lampe de la chambre*, *allume lampe*, *active lampe de la chambre*, *lampe allume*, … (8 phrases exactes dans les deux ordres) |

### 2. Reconnaissance locale en quatre étapes, sous la milliseconde
Quand Whisper transcrit votre voix et envoie le texte à **LexiAssist**, le moteur le résout localement en **< 1 ms** en quatre étapes :

1. **Recherche exacte O(1) dans une table de hachage** (facultativement sans accents).
2. **Suppression des mots de politesse et de remplissage** (*s’il te plaît, le, la, les…* — à définir vous-même), si bien que *« allume s’il te plaît la lampe de la chambre »* correspond quand même exactement.
3. **Extraction des nombres** (pourcentage de luminosité, température du thermostat).
4. **Correspondance approximative facultative** (rattrape les petites fautes de Whisper selon un seuil réglable).

Si une phrase **n’est pas** dans votre lexique (p. ex. *« À quelle distance est la Lune ? »*), LexiAssist peut la transmettre à un **agent IA de repli facultatif** — vous pilotez la maison instantanément en local et avez l’IA pour tout le reste.

### 3. Double exécution dans Home Assistant
- **Principale (sans configuration) :** LexiAssist enregistre une `ConversationEntity` native. Choisie dans le pipeline Assist, elle appelle les services et lit l’état des capteurs directement.
- **Secondaire (synchronisation YAML automatique) :** au démarrage et à chaque **Enregistrer et reconstruire**, LexiAssist écrit aussi des automatisations natives `trigger: conversation` (avec `set_conversation_response`) dans `/config/lexi_assist_automations.yaml`.

---

## Fonctionne dans toutes les langues

LexiAssist déclare la prise en charge `MATCH_ALL` et une normalisation Unicode complète ; il fonctionne donc dans **toute langue** gérée par votre Whisper/STT et Piper/TTS :

- **Choix automatique de la langue :** à l’ajout de l’intégration, LexiAssist regarde la langue de votre **pipeline Assist (STT/TTS)** (sinon la langue système de HA) et présélectionne le pack linguistique correspondant.
- **Packs de départ fournis :** **slovaque, tchèque, polonais, allemand, hongrois, croate, néerlandais, italien, français, anglais, russe, ukrainien, espagnol et portugais**, plus **Personnalisé / vide** pour toute autre langue. Chaque pack contient les verbes du quotidien (lumières, interrupteurs, serrures, volets, questions aux capteurs), des mots de remplissage y compris les articles (*de, het, een* · *il, la, l’* · *le, la, les, l’*) et des réponses vocales.
- **Contributions faciles :** tous les packs sont dans `custom_components/lexi_assist/language_presets.json` — une nouvelle langue n’est qu’une nouvelle entrée JSON.

---

## Installation

### Option A : via HACS (recommandé)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Ou manuellement dans HACS :
1. Dans Home Assistant, ouvrez **HACS → Integrations**.
2. Cliquez sur **⋮** en haut à droite et choisissez **Custom repositories**.
3. Collez `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, catégorie **Integration**, cliquez sur **Add**.
4. Cherchez **LexiAssist Voice Lexicon**, cliquez sur **Download** et **redémarrez Home Assistant**.

### Option B : installation manuelle

1. Copiez le dossier `custom_components/lexi_assist` dans le dossier de configuration de Home Assistant :
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Redémarrez Home Assistant**.

---

## Première configuration et connexion à Assist

1. **Ajoutez l’intégration :**
   - **Paramètres → Appareils et services → + Ajouter une intégration**, cherchez **LexiAssist Voice Lexicon**.
   - Confirmez ou changez la **langue de départ des commandes vocales** présélectionnée (détectée depuis le pipeline Assist — ou **Custom / Empty Starter** pour partir de zéro).
   - Saisissez éventuellement un agent IA de repli (p. ex. `conversation.openai_conversation`) ou laissez vide pour un mode 100 % local.
2. **Connectez-la au pipeline vocal :**
   - **Paramètres → Assistants vocaux**.
   - Ouvrez votre pipeline avec Whisper + Piper (ou créez-en un).
   - Réglez l’**Agent de conversation** sur **LexiAssist** et enregistrez.
3. **Configurez les commandes et choisissez les entités :**
   - Dans la barre latérale de Home Assistant, cliquez sur **LexiAssist**.
   - Dans **Commandes**, cliquez sur un domaine de la liste ou sur **+ Nouvelle commande** et définissez les verbes par domaine (`light`, `switch`, `lock`, `cover`, `climate`…). Laissez la réponse vide pour une exécution silencieuse.
   - Dans **Entités**, cliquez sur **+ Nouvelle entité**, cherchez l’entité, choisissez **Contrôle actif**, **Phrase directe** (automatique pour `script.*`, `scene.*`, `button.*` et `automation.*`) ou **Capteur passif**, ajoutez alias/phrases et une réponse facultative, puis cliquez sur **Enregistrer et reconstruire** dans la barre du haut.
   - Couleurs, luminosité, effets et modes se règlent dans **Commandes d’attribut**, les commandes pour plusieurs entités dans **Commandes de groupe**.
   - Ce qu’il faut écrire dans chaque champ est expliqué dans le **Guide du panneau** ci-dessous.
   - Le **Testeur vocal en direct** du panneau teste les phrases à blanc ou pour de vrai.

### Facultatif : les automatisations YAML générées
Pour charger aussi les automatisations `trigger: conversation` générées dans le moteur d’automatisation de Home Assistant, ajoutez cette ligne à `configuration.yaml` :

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Remarque :** pour les installations moyennes et grandes (1 000+ combinaisons), nous recommandons **LexiAssist comme agent de conversation** sans `!include` du fichier YAML (voir Performances plus bas).

---

## Guide du panneau : quoi écrire dans chaque section

LexiAssist ne devine pas la grammaire. Il reconnaît seulement les formes que vous saisissez. Si vous dites la même chose de plusieurs façons (*la lampe*, *lampe*, *de la lampe*), **saisissez chaque forme que vous dites réellement.** Dans les langues à cas (slovaque, tchèque, polonais, croate, russe, ukrainien, en partie allemand), c’est encore plus important — les exemples ci-dessous montrent la même configuration dans plusieurs langues pour voir quelle forme va dans quel champ.

Règles générales pour toutes les sections :

- Séparez phrases et alias par des virgules.
- Les majuscules et les accents sont ignorés lors de la comparaison, et les mots de remplissage de **Commandes → ⚙ Réglages du moteur et du repli** (*s’il te plaît*, *le*, *la*… — à ajouter vous-même) sont retirés avant la comparaison.
- Réponse vocale vide = exécution silencieuse.
- Rien n’est actif tant que vous n’avez pas cliqué sur **Enregistrer et reconstruire** dans la barre du haut. Les modifications non enregistrées sont signalées par **•** sur le bouton, et le navigateur vous avertit si vous fermez ou rechargez la page avant d’enregistrer.
- Chaque section fonctionne de la même façon : à gauche la liste des éléments enregistrés (seule elle défile), à droite l’éditeur. Les nouveaux éléments sont créés directement dans la liste et marqués **nouvelle** — pas de fenêtres pop-up.
- **La recherche d’entités** partout (champ Entity ID, recherche, cibles des commandes de groupe) accepte les mots dans n’importe quel ordre, ignore majuscules et accents et tolère d’autres terminaisons : *natasha big* et *Natasi* trouvent toutes deux `light.big_natasha_light` nommée *Svetlo u Natasi*. La recherche porte sur le nom, les alias, la pièce et l’entity ID ; les correspondances sur le nom passent en premier.

### Entités

Cliquez sur **+ Nouvelle entité** : un nouvel élément marqué **nouvelle** apparaît dans la liste et l’éditeur s’ouvre à droite. Tapez quelques mots dans **Entity ID** et choisissez l’entité dans votre Home Assistant ; le mode est présélectionné selon le domaine (scripts et scènes → phrase complète, capteurs → capteur passif) et se change dans **Mode de fonctionnement**.

**Contrôle actif (verbe + entité)** — les verbes viennent de **Commandes**, les noms de l’entité d’ici. LexiAssist les associe dans les deux ordres (*allume lampe*, *lampe allume*).

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Nom prononcé | la lampe de la chambre | spálňovú lampu | lampu v ložnici | lampę w sypialni | die Schlafzimmerlampe | bedroom lamp |
| Alias prononcés | lampe de la chambre, lampe | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | lampę w sypialni, lampę | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Réponse vocale facultative | J’allume {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Vous dites** | *allume lampe de la chambre* | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *włącz lampę w sypialni* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Ajoutez les articles (*le*, *la*, *les*, *l’*) aux mots de remplissage : *lampe de la chambre* suffit alors et *allume la lampe de la chambre* fonctionne aussi. En slovaque, le nominatif *spálňová lampa* ne suffit pas pour *zažni spálňovú lampu* — après le verbe vient l’accusatif, c’est cette forme qu’il faut saisir.

**Phrase complète directe (script / scène / commande perso)** — saisissez des phrases entières ; aucun verbe de Commandes n’est ajouté.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Phrases vocales complètes | aspire la cuisine, nettoie la cuisine | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | posprzątaj kuchnię, odkurz kuchnię | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Réponse vocale facultative | J’aspire la cuisine. | Upratujem kuchyňu. | Uklízím kuchyň. | Sprzątam kuchnię. | Ich sauge die Küche. | Cleaning the kitchen. |

**Capteur passif (réponse directe avec {state})** — la phrase seule lit le capteur, pas besoin de verbe. `{state}` est la valeur actuelle.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Phrases déclencheuses | température de la chambre, quelle est la température de la chambre | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | temperatura w sypialni, jaka jest temperatura w sypialni | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Réponse vocale | Il fait {state} degrés dans la chambre. | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | W sypialni jest {state} stopni. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist place aussi devant chaque phrase les questions de **Commandes** (*quelle est la température de la chambre*). Une phrase qui est déjà une question (elle commence par un mot interrogatif comme *quelle* ou contient *quelle est*) n’en reçoit aucune : *quelle est quelle est la température* n’est jamais créée. Si toutes vos phrases sont des questions complètes, décochez **Interroger aussi avec les questions de Commandes**.

Autres outils de cette section : recherche (*Chercher une entité ou un alias*), **Trier par**, le filtre de mode et **Dupliquer** — copie une entité avec tous ses réglages ; dans la copie, choisissez ensuite une autre entité dans *Entity ID* et adaptez les alias. Enregistrer une copie inchangée affiche un avertissement de doublon.

### Commandes de groupe

Une phrase pour plusieurs entités à la fois — sans groupes HA, et les cibles peuvent mélanger les domaines : lumières, interrupteurs, ventilateurs, `input_boolean`, lecteurs multimédias, climatisation, humidificateurs, chauffe-eau, télécommandes, sirènes, caméras, automatisations et scripts. Cliquez sur **+ Nouvelle commande de groupe**.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Phrases de commande | éteins tout, bonne nuit | zhasni všetko, idem spať | zhasni všechno, jdu spát | zgaś wszystko, idę spać | alles aus, gute Nacht | all off, good night |
| Action | Éteindre | Éteindre | Éteindre | Éteindre | Éteindre | Éteindre |
| Entités cibles | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |  |
| Réponse vocale facultative | Tout est éteint. | Zhasínam všetko. | Zhasínám všechno. | Gaszę wszystko. | Alles ist aus. | Everything is off. |

LexiAssist appelle pour chaque domaine son propre service (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …), le tout en une fois. **Basculer** n’est proposé que pour les domaines qui le prennent en charge ; les entités qui ne savent pas faire l’action choisie sont grisées dans la liste et, si elles sont déjà choisies, listées dans un avertissement. Éteindre une `automation` la désactive (un avertissement s’affiche). Les scènes ne peuvent pas être éteintes et ne sont donc pas proposées — pour une scène, utilisez une entité en mode phrase complète. Les boutons de domaine au-dessus de la liste n’affichent qu’un domaine ; la recherche fonctionne par nom, pièce ou entity ID dans n’importe quel ordre. Les commandes de groupe des anciennes versions (lumières / interrupteurs marche/arrêt) sont converties automatiquement.

### Commandes d’attribut

Commandes qui règlent une **valeur** : couleur, luminosité, effet, mode de climatisation / préréglage / ventilation, température, position des volets, source du lecteur… Cliquez sur **+ Nouvelle commande d’attribut**, choisissez l’entité et un attribut pris en charge.

> **Les phrases vocales sont des phrases entières avec le nom de l’entité.** *Luminosité* seul ne suffit pas — écrivez *luminosité du miroir*, *miroir luminosité*, … sous chaque forme que vous dites. La valeur (nombre ou élément de la liste) est ajoutée par LexiAssist.

**Attributs numériques** (luminosité %, température, position) — le nombre peut se trouver n’importe où dans la phrase, avec ou sans `%` / *pour cent* / *degrés*.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entité / Attribut | `light.mirror` · Luminosité | `light.mirror` · Luminosité | `light.mirror` · Luminosité | `light.mirror` · Luminosité | `light.mirror` · Luminosité | `light.mirror` · Luminosité |
| Phrases vocales | luminosité du miroir, miroir luminosité, règle la luminosité du miroir à | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Réponse vocale | Miroir à {number} %. | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Jasność lustra: {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Vous dites** | *luminosité du miroir 60* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *ustaw jasność lustra na 30 %* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Attributs à liste** (couleur, effet, modes) — la valeur se dit après ou avant la phrase. Pour la mettre au milieu, écrivez `{value}` dans la phrase. Les valeurs viennent de l’entité (p. ex. sa `effect_list`), de la base intégrée (couleurs, modes…) ou sont ajoutées à la main ; chaque valeur peut avoir ses propres alias.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entité / Attribut | `light.tree` · Couleur | `light.tree` · Couleur | `light.tree` · Couleur | `light.tree` · Couleur | `light.tree` · Couleur | `light.tree` · Couleur |
| Phrases vocales | couleur du sapin, sapin couleur, allume le sapin en {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | kolor choinki, choinka kolor, zaświeć choinkę {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Valeur `green` → alias | vert | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | zielony, na zielono | grün | green |
| Réponse vocale | Le sapin est {option}. | Stromček svieti {option}. | Stromeček svítí {option}. | Choinka świeci {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Vous dites** | *allume le sapin en vert* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *zaświeć choinkę na zielono* | *Baumfarbe grün* | *make the tree green* |

Vous écrivez la réponse vous-même, en phrase entière : `{number}` = le nombre prononcé, `{option}` = la valeur telle que vous l’avez dite. Le cadre **Exemples de phrases :** sous l’éditeur montre quelques phrases que la commande comprend.

**Touches de télécommande** (`remote.*`, p. ex. Android TV) — choisissez l’attribut **Télécommande (send_command)**. Il appelle `remote.send_command` avec la valeur comme `command`. Cliquez sur **📚 Charger depuis la base** pour ajouter les touches courantes avec des alias dans votre langue (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, flèches, OK, PLAY / PAUSE), ou saisissez à la main les noms de touches de votre télécommande. La réponse est vide par défaut (silencieux).

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| Entité / Attribut | `remote.android_tv` · Télécommande | `remote.android_tv` · Télécommande | `remote.android_tv` · Télécommande | `remote.android_tv` · Télécommande | `remote.android_tv` · Télécommande | `remote.android_tv` · Télécommande |
| Phrases vocales | télé, la télé | televízor, telku, android tv | televize, televizi | telewizor | Fernseher | tv, the tv |
| Valeur `MUTE` → alias | muet, coupe le son | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | wycisz, wyłącz dźwięk | stumm, Ton aus | mute, sound off |
| Valeur `VOLUME_UP` → alias | plus fort, monte le son | hlasnejšie, zosilni | hlasitěji, zesil | głośniej, podgłośnij | lauter | volume up, louder |
| **Vous dites** | *télé muet*, *monte le son télé* | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *wycisz telewizor* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Commandes

Verbes prononcés pour les commandes de type allumer / éteindre par domaine, utilisés par les entités en mode **Contrôle actif**. Les domaines sont à gauche avec un aperçu de leurs verbes ; cliquez sur un domaine et modifiez-le à droite. **+ Nouvelle commande** ajoute une commande personnalisée au domaine ouvert ; **+ Autre domaine** ouvre tout autre domaine de votre Home Assistant.

| Champ | 🇫🇷 français | 🇸🇰 slovaque | 🇨🇿 tchèque | 🇵🇱 polonais | 🇩🇪 allemand | 🇬🇧 anglais |
|---|---|---|---|---|---|---|
| alias `light.turn_on` | allume, active | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | włącz, zapal, zaświeć | an, einschalten, mach an | turn on, switch on |
| alias `light.turn_off` | éteins, coupe | zhasni, vypni | zhasni, vypni | wyłącz, zgaś | aus, ausschalten, mach aus | turn off, switch off |
| alias `cover.close_cover` | ferme, baisse | zatvor, zavri, zatiahni | zavři, zatáhni | zamknij, zasłoń | zu, schließen | close, shut |
| Réponse vocale par défaut | J’allume {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Włączam {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Les verbes sont à l’impératif et ne changent pas avec l’entité. Une réponse définie sur l’entité dans **Entités** prime sur la réponse par défaut. Une commande personnalisée ajoute n’importe quel autre service Home Assistant avec un modèle de données JSON. **⚙ Réglages du moteur et du repli** (pack linguistique, agent IA de repli, mots de remplissage, réponses système, ignorer les accents, correspondance approximative) est le premier élément de la liste.

### Combinaisons

Vue d’ensemble de toutes les phrases générées par LexiAssist (phrase → entité → action → type → réponse) et le fichier `lexi_assist_automations.yaml` généré, avec le bouton **Copier le YAML**. C’est ici que vous vérifiez que la forme que vous dites figure dans la liste.

- **Recherche** dans la phrase, l’entité, l’action et la réponse (mots dans n’importe quel ordre, sans accents).
- Filtre de **source** : tout, entités, commandes de groupe ou commandes d’attribut. **Collisions uniquement** affiche les phrases qui mènent à plus d’une cible — renommez-en une. Un clic sur **Collisions d'index** en haut ouvre directement ce filtre.
- **Désactiver** à côté d’une phrase la marque comme absurde (par ex. un mauvais ordre des mots). Après **Enregistrer et reconstruire**, LexiAssist ne la reconnaît plus et l’exclut du YAML. **Désactivées (N)** liste ces phrases ; **Restaurer** en rétablit une.
- **Trier par** phrase A–Z / Z–A, entité, action / domaine, type de correspondance, ou plus récentes / plus anciennes (selon la date de création de l’entité ou de la commande).
- La ligne sous la barre indique combien de phrases sont affichées sur combien de résultats et au total ; l’en-tête du tableau reste en place pendant le défilement.

### Testeur vocal en direct

Tapez une phrase exactement comme Whisper l’écrirait. **Test à blanc** montre ce qui serait reconnu (type de correspondance, entité, données du service, réponse) sans toucher aux appareils ; **Exécuter dans HA** l’exécute. *Aucune correspondance locale* signifie que la forme tapée n’est pas dans **Combinaisons** — ajoutez la forme manquante aux alias ou aux phrases.

---

## Mode hybride : d’abord le lexique local → ensuite l’agent IA

LexiAssist est conçu comme un **routeur local ultra-rapide placé devant votre agent IA** (OpenAI, Google Gemini, Ollama, Claude ou l’Assist intégré de Home Assistant) :

```text
Voix → Whisper (STT) → LexiAssist (< 1 ms de vérification locale)
                          ├── TROUVÉ     → exécute le service HA / lit le capteur → Piper répond aussitôt (l’IA n’est PAS appelée)
                          └── PAS TROUVÉ → transmet toute la requête à l’agent IA de repli → Piper prononce la réponse de l’IA
```

### Configurer le mode hybride

1. **Gardez votre agent IA installé** dans Home Assistant (p. ex. *OpenAI Conversation*, *Google Generative AI*, *Ollama* ou l’agent par défaut *Home Assistant*) — **ne le choisissez pas** directement dans le pipeline Assist.
2. **Définissez LexiAssist comme agent de conversation du pipeline :** **Paramètres → Assistants vocaux**, ouvrez le pipeline et réglez l’**Agent de conversation** sur **LexiAssist**.
3. **Choisissez l’agent IA de repli dans LexiAssist :**
   - Ouvrez **LexiAssist** dans la barre latérale.
   - **Commandes → ⚙ Réglages du moteur et du repli**.
   - Dans le champ **Agent IA de repli facultatif (si rien ne correspond localement)**, choisissez votre agent IA (p. ex. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` ou `conversation.ollama_conversation`).
   - Cliquez sur **Enregistrer et reconstruire**.
   - *(L’agent de repli peut aussi être défini à l’ajout de l’intégration ou dans **Paramètres → Appareils et services → LexiAssist → Configurer**.)*

Dès lors, chaque commande quotidienne de votre lexique s’exécute en local en **< 1 ms**, sans attente de l’IA ni coût de jetons, tandis que les questions ouvertes ou commandes inconnues passent sans accroc à votre agent IA.

---

## Performances, montée en charge et stabilité de Home Assistant

Question fréquente : des milliers de combinaisons générées ralentissent-elles Home Assistant ? Réponse courte : **dans une maison normale, LexiAssist n’a pratiquement aucun impact sur Home Assistant.**

### 1. Trois temps différents — et celui que vous remarquez

| Quoi | Quand cela s’exécute | De quoi cela dépend |
| :--- | :--- | :--- |
| **Reconstruction à l’enregistrement** (compilation de l’index) | Seulement quand vous cliquez sur **Enregistrer et reconstruire** ou au démarrage de Home Assistant | Du nombre de combinaisons — c’est le message *« Enregistré — 491 combinaisons, index compilé en 40 ms »* |
| **Correspondance exacte / sans mots de remplissage / avec nombre** | À chaque commande vocale | Pratiquement de rien : une recherche de hachage `O(1)` |
| **Correspondance approximative** | Seulement quand une phrase n’a pas de correspondance exacte (faute, question pour l’IA) et que la correspondance approximative est activée | Du nombre de combinaisons |

Le temps affiché après l’enregistrement **n’est donc pas** la durée d’une commande vocale — c’est le coût ponctuel de construction de l’index. Une commande vocale présente dans le lexique est trouvée en quelques microsecondes.

### 2. Valeurs mesurées

Mesurées avec LexiAssist 1.3.4 sur un PC de bureau (Python 3.11), noms d’entités composés de syllabes, correspondance approximative activée. Un Raspberry Pi 4 ou un petit PC Celeron est en général **3 à 5× plus lent** (jusqu’à ~8× sur un système chargé) — indiqué comme estimation.

| Combinaisons | Reconstruction à l’enregistrement — PC | Reconstruction — Pi 4 (est.) | Correspondance exacte | Approximative (faute) — PC | Approximative — Pi 4 (est.) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Une phrase absente du lexique (p. ex. une question pour l’agent IA) est rejetée grâce à un contrôle préalable rapide en ~1–2 ms, même avec 30 000 combinaisons. La version 1.3.4 a rendu la correspondance approximative 5 à 9 fois plus rapide et la reconstruction environ 2 fois plus rapide que la 1.3.3, avec des résultats identiques.

### 3. Quand un grand lexique compte
- **Correspondance approximative :** au-delà de ~15 000 combinaisons sur un Raspberry Pi, une faute peut coûter quelques centaines de millisecondes. Si cela gêne, décochez *Activer la correspondance approximative locale pour les petites fautes de Whisper* — les correspondances exactes restent instantanées.
- **`!include` manuel de `lexi_assist_automations.yaml` :** Home Assistant compile chaque règle `trigger: conversation` au redémarrage/rechargement ; au-delà de 2 000–5 000, les redémarrages ralentissent. Utilisez plutôt **LexiAssist comme agent de conversation** (mode par défaut).

### Garder un lexique léger et rapide
- **N’ajoutez que les entités que vous pilotez vraiment à la voix** — inutile d’importer les 400 entités de diagnostic de HA.
- **Évitez les combinaisons `{area}` inutiles** si vos alias contiennent déjà la pièce (p. ex. alias *« lampe de la chambre »* — laissez le champ pièce vide).
- **Utilisez LexiAssist comme agent de conversation** plutôt que de charger des milliers de déclencheurs via `lexi_assist_automations.yaml`.

## Icône de l’intégration

LexiAssist fournit des icônes PNG transparentes dans `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) pour la prise en charge locale des icônes d’intégrations personnalisées dans Home Assistant. Pour les anciennes versions de Home Assistant qui récupèrent les icônes sur `brands.home-assistant.io`, vous pouvez soumettre `assets/icon.png` et `assets/icon@2x.png` à `home-assistant/brands` dans `custom_integrations/lexi_assist/`.

---

## Résumé du paquet

- **Mode :** version HACS propre (aucune entité préchargée, choix automatique de la langue)
- **Langues de départ :** slovaque (`sk`), tchèque (`cs`), polonais (`pl`), allemand (`de`), hongrois (`hu`), croate (`hr`), néerlandais (`nl`), italien (`it`), français (`fr`), anglais (`en`), russe (`ru`), ukrainien (`uk`), espagnol (`es`), portugais (`pt`) et Personnalisé (`custom`)
- **Groupes de commandes préréglés :** 10
- **Entités préchargées :** 0
- **Combinaisons :** compilées à l’enregistrement (quelques ms dans une maison normale), dès que vous ajoutez des entités
