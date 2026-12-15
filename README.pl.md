<p align="center">
  <img src="assets/icon.png" alt="LexiAssist Logo" width="96" height="96" />
</p>

# LexiAssist — słownik głosowy dla Home Assistant

🇬🇧 [English](README.md) · 🇩🇪 [Deutsch](README.de.md) · 🇳🇱 [Nederlands](README.nl.md) · 🇵🇱 **Polski** · 🇨🇿 [Čeština](README.cs.md) · 🇸🇰 [Slovenčina](README.sk.md) · 🇮🇹 [Italiano](README.it.md) · 🇫🇷 [Français](README.fr.md)

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
![Local Execution](https://img.shields.io/badge/Execution-100%25%20Local%20%3C1ms-0284c7.svg)
![Languages](https://img.shields.io/badge/Languages-Any%20Language%20(Inflected%20Ready)-16a34a.svg)

**LexiAssist** to własna integracja i panel w menu bocznym Home Assistant, dzięki którym lokalny **Home Assistant Assist (Whisper + Piper)** działa szybko i niezawodnie w **każdym języku** — zwłaszcza w językach z odmianą przez przypadki i koniugacją, takich jak polski, czeski, słowacki, niemiecki, węgierski, chorwacki i inne.

> To tłumaczenie opiera się na angielskim [README.md](README.md), które jest wersją główną. Lista zmian ([CHANGELOG.md](CHANGELOG.md)) jest po angielsku.

---

## Dlaczego powstał LexiAssist

Wbudowany asystent głosowy Home Assistant dobrze działa po angielsku, gdzie rzeczowniki prawie nie zmieniają formy (*„turn on bedroom lamp”*). W językach z odmianą trzeba jednak wybierać między dwoma złymi opcjami:

1. **Wbudowane lokalne intencje nie radzą sobie z odmianą i naturalną mową:** rzeczowniki zmieniają końcówki zależnie od przypadku (*lampa → lampę, lampa w sypialni → lampę w sypialni*), czasowniki mają kilka codziennych synonimów (*włącz, zapal, zaświeć*), a urządzenia mają techniczne entity ID (np. `switch.christmas_tree` lub `light.pc_lamp_zb`), które nie pasują do tego, jak mówisz w domu.
2. **Przekazywanie wszystkiego agentowi AI / LLM jest zbyt wolne:** LLM poradzi sobie z gramatyką, ale doda **2–6 sekund czekania** tylko po to, by włączyć lampę albo sprawdzić temperaturę w sypialni — i często wymaga API w chmurze lub mocnego lokalnego GPU.

**LexiAssist usuwa ten dylemat.** Każdy tworzy własny słownik poleceń, odmienionych aliasów encji i odpowiedzi głosowych dla swojego języka i domu. Codzienne polecenia wykonują się **w 100% lokalnie w mniej niż 1 milisekundę**, a nieznane pytania mogą opcjonalnie trafić do agenta AI.

---

## Ile czasu i pieniędzy oszczędza

W **trybie hybrydowym** LexiAssist obsługuje codzienne polecenia, które zna, a do agenta AI trafia tylko reszta. Każde polecenie obsłużone lokalnie oszczędza czas myślenia AI i tokeny jednego zapytania. Home Assistant wysyła do AI przy **każdym** zapytaniu instrukcje, narzędzia i listę udostępnionych encji, więc nawet *„włącz lampę”* kosztuje tysiące tokenów.

| Gospodarstwo | Poleceń dziennie | Oszczędność czasu dziennie | Oszczędność czasu miesięcznie | Oszczędzone tokeny dziennie | Oszczędzone tokeny miesięcznie | Oszczędność na AI miesięcznie* |
|---|---|---|---|---|---|---|
| Małe (mieszkanie, ~30 encji) | 15 | ~45 s | ~23 min | ~75 000 | ~2,3 mln | ~0,20–3,40 $ |
| Średnie (dom, ~100 encji) | 40 | ~2 min | ~1 h | ~200 000 | ~6 mln | ~0,60–9 $ |
| Duże (inteligentny dom, 200+ encji) | 100 | ~5 min | ~2,5 h | ~500 000 | ~15 mln | ~1,50–22,50 $ |

**To szacunki, nie pomiary.** Założenia:

- polecenia w tabeli to te, które LexiAssist zna (pozostałe nadal trafiają do AI);
- agent AI odpowiada w około **3 s**, LexiAssist poniżej 1 ms (zamiana mowy na tekst i tekstu na mowę trwa w obu przypadkach tyle samo);
- jedno zapytanie do AI to około **5000 tokenów wejściowych** — tyle zgłaszają użytkownicy Home Assistant przy mniej więcej 100 udostępnionych encjach; mniej encji to mniej tokenów, więcej encji znacznie więcej;
- *koszt: **0,10–1,50 $ za milion tokenów wejściowych**, typowy przedział małych i średnich modeli chmurowych w 2026 r. (bez tokenów wyjściowych). Ceny się zmieniają, sprawdź je u swojego dostawcy. Z modelem lokalnym (Ollama, llama.cpp) zamiast pieniędzy oszczędzasz czas GPU i prąd.

Poza liczbami: lokalne polecenia działają także wtedy, gdy padnie internet lub usługa AI, a nic, co mówisz w domu, nie opuszcza domu.

---

## Co robi LexiAssist

- **Aliasy poleceń dla domen:** własne wypowiadane czasowniki dla dowolnej usługi Home Assistant, na przykład:
  - `light.turn_on` → *włącz, zapal, zaświeć*
  - `light.turn_off` → *wyłącz, zgaś*
  - `lock.unlock` → *otwórz, odblokuj*
  - `cover.close_cover` → *zamknij, zasłoń*
- **Odmienione aliasy encji:** wybierz prawdziwą encję wprost ze swojego Home Assistant i wpisz dokładnie te formy, których używasz (np. `light.pc_lamp_zb` → *lampę w sypialni, lampę*; `switch.christmas_tree` → *choinkę, choinka*).
- **Sterowanie aktywne, pełne frazy, polecenia grupowe i czujniki pasywne:**
  - **Sterowanie aktywne:** łączy czasowniki domeny z aliasami encji (`akcja + encja`), wywołuje usługę Home Assistant i mówi opcjonalną odpowiedź (albo nic, gdy jest pusta).
  - **Polecenia grupowe:** najpierw polecenie głosowe, potem *Włącz*, *Wyłącz* lub *Przełącz* i encje docelowe — mogą to być światła, przełączniki, wentylatory, odtwarzacze, klimatyzacja, skrypty i inne domeny włącz/wyłącz. Grupy HA nie są potrzebne.
  - **Bezpośrednia pełna fraza (skrypty, sceny):** całe zdania wprost dla skryptu, sceny, przycisku czy encji, bez czasownika (np. `script.vacuum_kitchen` → *„posprzątaj kuchnię”*).
  - **Czujnik pasywny:** fraza **bez czasownika** odczytuje stan czujnika (np. *„temperatura w sypialni”* mówi bieżącą wartość `sensor.bedroom_temperature`).
- **Polecenia atrybutów (kolor, jasność, efekty, tryby, temperatura…):** osobna sekcja dla całych poleceń głosowych, które zmieniają jeden atrybut jednej encji. Wybierz encję i obsługiwany atrybut, wpisz całe frazy (z nazwą encji) i wybierz wartości:
  - *kolor choinki zielony* → `light.turn_on` z `color_name: green`
  - *efekt choinki let it snow* → `light.turn_on` z `effect: Let it snow` (np. łańcuchy świetlne Govee)
  - *ustaw jasność lustra na 50 %* → `light.turn_on` z `brightness_pct: 50`
  - *ogrzewanie w kuchni grzanie* → `climate.set_hvac_mode` z `hvac_mode: heat`
  - Obejmuje tryby i temperaturę klimatyzacji, kolor/efekt/jasność świateł, źródło i tryb dźwięku odtwarzaczy, moc odkurzacza, pozycję rolet, prędkość i tryb wentylatora, nawilżacz, podgrzewacz wody, `select` / `input_select`, `number` / `input_number` oraz **własną usługę** do wszystkiego innego.
  - Wartość mówisz po frazie lub przed nią; w środku umieszczasz ją znacznikiem `{value}` (*zaświeć choinkę {value}*). Liczby możesz powiedzieć w dowolnym miejscu zdania.
  - Wartości pochodzą z **samej encji** (jej `effect_list`, `hvac_modes`, `source_list`, `options`…), z **wbudowanej bazy** (tryby, kolory, przyciski pilota z aliasami w 12 językach) albo **dodajesz je ręcznie**. Każda wartość może mieć własne odmienione aliasy.
  - Całą odpowiedź piszesz sam; użyj w niej `{option}` (wartość tak, jak ją powiedziałeś) lub `{number}`.
- **Przyciski pilota:** wysyłaj przyciski takie jak *MUTE* czy *VOLUME_UP* do encji `remote.*` (np. Android TV) frazami typu *wycisz telewizor*.
- **Inteligentne wyszukiwanie, duplikowanie i kontrola duplikatów:** encje znajdziesz po nazwie, pomieszczeniu, aliasie lub entity ID ze słowami w dowolnej kolejności (bez względu na znaki diakrytyczne i końcówki), encję lub polecenie zduplikujesz jednym kliknięciem, a przed zapisaniem kolidujących fraz dostaniesz ostrzeżenie.
- **Własne polecenia dla dowolnej domeny:** dowolna usługa Home Assistant z szablonem danych w JSON.
- **Przetłumaczony panel:** angielski, słowacki, czeski, polski, chorwacki, niemiecki, niderlandzki, francuski, włoski, rosyjski i ukraiński (według języka profilu w Home Assistant, przełączany w górnym pasku).
- **Aktualizacje bez utraty danych:** wszystko, co ustawisz, jest zapisane w `.storage/lexi_assist_workspace` i zostaje zachowane przy każdej aktualizacji przez HACS.
- **Natywny panel w menu bocznym:** dodawaj, edytuj i testuj frazy wprost w Home Assistant — zmiany działają od razu, **bez restartu**.

---

## Jak to działa

### 1. Automatyczne składanie fraz
Nie musisz ręcznie pisać dziesiątek automatyzacji. Przy zapisie LexiAssist generuje wszystkie sensowne kombinacje:

| Polecenie domeny (`light.turn_on`) | × | Aliasy encji (`light.pc_lamp_zb`) | → | Wygenerowane polecenia głosowe |
| :--- | :-: | :--- | :-: | :--- |
| `włącz`, `zapal`, `zaświeć` | × | `lampę w sypialni`, `lampę` | → | *włącz lampę w sypialni*, *włącz lampę*, *zapal lampę w sypialni*, *zaświeć lampę*, … (6 dokładnych fraz) |

### 2. Czterostopniowe lokalne dopasowanie poniżej milisekundy
Gdy Whisper przepisze twój głos i wyśle tekst do **LexiAssist**, silnik rozwiązuje go lokalnie w **< 1 ms** w czterech krokach:

1. **Dokładne wyszukiwanie w tablicy haszującej O(1)** (opcjonalnie bez znaków diakrytycznych, więc *wlacz lampe w sypialni* = *Włącz lampę w sypialni*).
2. **Usuwanie słów grzecznościowych i wypełniających** (*proszę, mi, teraz…*), więc *„Włącz mi proszę lampę w sypialni”* nadal trafia dokładnie.
3. **Wyciąganie liczby** (procent jasności, temperatura termostatu).
4. **Opcjonalne dopasowanie przybliżone** (łapie drobne literówki Whispera według ustawialnego progu).

Jeśli zdania **nie ma** w twoim słowniku (np. *„Jak daleko jest Księżyc?”*), LexiAssist może przekazać je **opcjonalnemu zapasowemu agentowi AI** — dom sterujesz natychmiast lokalnie, a na resztę masz AI.

### 3. Podwójne wykonanie w Home Assistant
- **Główne (bez konfiguracji):** LexiAssist rejestruje natywną `ConversationEntity`. Po wybraniu w Assist pipeline bezpośrednio wywołuje usługi i odczytuje stany czujników.
- **Dodatkowe (automatyczna synchronizacja YAML):** przy starcie i przy każdym **Zapisz i przebuduj** LexiAssist zapisuje też natywne automatyzacje `trigger: conversation` (z `set_conversation_response`) do `/config/lexi_assist_automations.yaml`.

---

## Działa w każdym języku

LexiAssist deklaruje obsługę `MATCH_ALL` i pełną normalizację Unicode, więc działa w **każdym języku**, który obsługuje twój Whisper/STT i Piper/TTS:

- **Automatyczny wybór języka:** przy dodawaniu integracji LexiAssist sprawdza język twojej **Assist pipeline (STT/TTS)** (w przeciwnym razie język systemu HA) i wybiera pasujący pakiet językowy.
- **Dołączone pakiety startowe:** **słowacki, czeski, polski, niemiecki, węgierski, chorwacki, niderlandzki, włoski, francuski, angielski, rosyjski, ukraiński, hiszpański i portugalski**, plus **Własny / pusty** dla dowolnego innego języka. Każdy pakiet zawiera codzienne czasowniki (światła, przełączniki, zamki, rolety, pytania o czujniki), słowa wypełniające łącznie z rodzajnikami (*de, het, een* · *il, la, l’* · *le, la, les, l’*) i odpowiedzi głosowe.
- **Łatwy wkład społeczności:** wszystkie pakiety są w `custom_components/lexi_assist/language_presets.json` — nowy język to tylko nowy wpis w JSON.

---

## Instalacja

### Opcja A: przez HACS (zalecane)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stanogustafik&repository=Lexi-Assist-HA-integration&category=integration)

Albo ręcznie w HACS:
1. W Home Assistant otwórz **HACS → Integrations**.
2. Kliknij **⋮** w prawym górnym rogu i wybierz **Custom repositories**.
3. Wklej `https://github.com/stanogustafik/Lexi-Assist-HA-integration`, kategoria **Integration**, kliknij **Add**.
4. Znajdź **LexiAssist Voice Lexicon**, kliknij **Download** i **uruchom ponownie Home Assistant**.

### Opcja B: instalacja ręczna

1. Skopiuj folder `custom_components/lexi_assist` do folderu konfiguracji Home Assistant:
   ```text
   /config/custom_components/lexi_assist/
   ```
2. **Uruchom ponownie Home Assistant**.

---

## Pierwsza konfiguracja i połączenie z Assist

1. **Dodaj integrację:**
   - **Ustawienia → Urządzenia i usługi → + Dodaj integrację**, wyszukaj **LexiAssist Voice Lexicon**.
   - Potwierdź lub zmień wybrany **startowy język poleceń** (wykryty z Assist pipeline — albo **Custom / Empty Starter**, aby zacząć od zera).
   - Opcjonalnie wpisz zapasowego agenta AI (np. `conversation.openai_conversation`) lub zostaw puste dla trybu w 100% lokalnego.
2. **Połącz z potokiem głosowym:**
   - **Ustawienia → Asystenci głosowi**.
   - Otwórz swój potok z Whisper + Piper (lub utwórz nowy).
   - Jako **Agenta konwersacji** ustaw **LexiAssist** i zapisz.
3. **Skonfiguruj polecenia i wybierz encje:**
   - W menu bocznym Home Assistant kliknij **LexiAssist**.
   - W sekcji **Polecenia** kliknij domenę na liście lub **+ Nowe polecenie** i ustaw czasowniki dla domen (`light`, `switch`, `lock`, `cover`, `climate`…). Jeśli wolisz wykonanie po cichu, zostaw odpowiedź pustą.
   - W sekcji **Encje** kliknij **+ Nowa encja**, wyszukaj encję, wybierz **Sterowanie aktywne**, **Fraza bezpośrednia** (automatycznie dla `script.*`, `scene.*`, `button.*` i `automation.*`) lub **Czujnik pasywny**, dodaj aliasy/frazy i opcjonalną odpowiedź, a potem kliknij **Zapisz i przebuduj** w górnym pasku.
   - Kolory, jasność, efekty i tryby ustawisz w **Polecenia atrybutów**, polecenia dla wielu encji w **Polecenia grupowe**.
   - Co wpisać w poszczególne pola, znajdziesz w **Przewodniku po panelu** poniżej.
   - **Tester głosowy na żywo** wprost w panelu testuje frazy na sucho lub naprawdę.

### Opcjonalnie: wygenerowane automatyzacje YAML
Jeśli chcesz wczytać wygenerowane automatyzacje `trigger: conversation` także do automatyzacji Home Assistant, dodaj do `configuration.yaml` ten wiersz:

```yaml
automation lexi_assist: !include lexi_assist_automations.yaml
```

> **Uwaga:** przy średnich i dużych konfiguracjach (1000+ kombinacji) zalecamy używanie **LexiAssist jako agenta konwersacji** bez `!include` pliku YAML (patrz Wydajność poniżej).

---

## Przewodnik po panelu: co wpisać w każdej sekcji

LexiAssist nie zgaduje gramatyki. Rozpoznaje tylko formy, które wpiszesz. W językach z przypadkami (polski, czeski, słowacki, chorwacki, rosyjski, ukraiński, częściowo niemiecki) ta sama rzecz ma różne formy zależnie od zdania: *lustro* / *jasność lustra* / *nad lustrem*. **Wpisz każdą formę, której naprawdę używasz.** Przykłady poniżej pokazują to samo ustawienie w kilku językach, żeby było widać, która forma trafia do którego pola.

Ogólne zasady dla wszystkich sekcji:

- Frazy i aliasy oddzielaj przecinkami.
- Przy dopasowaniu ignorowane są wielkie litery i znaki diakrytyczne (*lampe w sypialni* = *lampę w sypialni*), a słowa wypełniające z **Polecenia → ⚙ Ustawienia silnika i agenta zapasowego** (*proszę*, *mi*…) są pomijane przed dopasowaniem.
- Pusta odpowiedź głosowa = wykonanie po cichu.
- Nic nie działa, dopóki nie klikniesz **Zapisz i przebuduj** w górnym pasku. Niezapisane zmiany oznacza **•** na przycisku, a przeglądarka ostrzeże cię, jeśli zamykasz lub odświeżasz stronę przed zapisaniem.
- Każda sekcja działa tak samo: po lewej lista zapisanych pozycji (przewija się tylko ona), po prawej edytor. Nowe pozycje powstają wprost na liście i są oznaczone **nowa** — bez wyskakujących okien.
- **Wyszukiwanie encji** wszędzie (pole Entity ID, wyszukiwanie, encje docelowe grup) przyjmuje słowa w dowolnej kolejności, ignoruje wielkość liter i znaki diakrytyczne i toleruje inne końcówki: *natasha big* i *Natasi* znajdą `light.big_natasha_light` o nazwie *Svetlo u Natasi*. Przeszukiwane są nazwa, aliasy, pomieszczenie i entity ID; trafienia w nazwie są pierwsze.

### Encje

Kliknij **+ Nowa encja**: na liście pojawi się nowa pozycja oznaczona **nowa**, a po prawej otworzy się edytor. W polu **Entity ID** wpisz kilka słów i wybierz encję ze swojego Home Assistant; tryb ustawia się według domeny (skrypty i sceny → pełna fraza, czujniki → czujnik pasywny) i zmienisz go w **Tryb działania**.

**Sterowanie aktywne (czasownik + encja)** — czasowniki pochodzą z sekcji **Polecenia**, nazwy encji stąd. LexiAssist łączy je w obu kolejnościach (*włącz lampę*, *lampę włącz*).

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Entity ID | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` | `light.bedroom_lamp` |
| Wypowiadana nazwa | lampę w sypialni | spálňovú lampu | lampu v ložnici | die Schlafzimmerlampe | bedroom lamp |
| Odmienione aliasy | lampę w sypialni, lampę | spálňovú lampu, lampu v spálni, lampu | lampu v ložnici, ložnicovou lampu, lampu | Schlafzimmerlampe, Lampe im Schlafzimmer | bedroom lamp, lamp |
| Opcjonalna odpowiedź głosowa | Włączam {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |
| **Mówisz** | *włącz lampę w sypialni* | *zažni spálňovú lampu* | *rozsviť lampu v ložnici* | *Schlafzimmerlampe an* | *turn on bedroom lamp* |

> Sam polski mianownik *lampa w sypialni* nie wystarczy dla *włącz lampę w sypialni* (co najwyżej złapie go dopasowanie przybliżone) — po czasowniku mówisz biernik, więc to tę formę trzeba wpisać. Niemieckie rodzajniki (*die*, *den*, *der*) są słowami wypełniającymi, więc wystarczy *Schlafzimmerlampe*.

**Bezpośrednia pełna fraza (skrypt / scena / własne polecenie)** — wpisz całe zdania; czasownik z sekcji Polecenia nie jest dodawany.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Entity ID | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` | `script.vacuum_kitchen` |
| Pełne frazy głosowe | posprzątaj kuchnię, odkurz kuchnię | uprac kuchyňu, povysávaj kuchyňu | ukliď kuchyň, vysaj kuchyň | Küche saugen, sauge die Küche | vacuum the kitchen, clean the kitchen |
| Opcjonalna odpowiedź głosowa | Sprzątam kuchnię. | Upratujem kuchyňu. | Uklízím kuchyň. | Ich sauge die Küche. | Cleaning the kitchen. |

**Czujnik pasywny (bezpośrednia odpowiedź ze {state})** — sama fraza odczytuje czujnik, czasownik nie jest potrzebny. `{state}` to bieżąca wartość.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Entity ID | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` | `sensor.bedroom_temperature` |
| Frazy wyzwalające | temperatura w sypialni, jaka jest temperatura w sypialni | teplota v spálni, aká je teplota v spálni | teplota v ložnici, jaká je teplota v ložnici | Temperatur im Schlafzimmer, wie warm ist es im Schlafzimmer | bedroom temperature, how warm is the bedroom |
| Odpowiedź głosowa | W sypialni jest {state} stopni. | V spálni je {state} stupňov. | V ložnici je {state} stupňů. | Im Schlafzimmer sind es {state} Grad. | The bedroom is at {state} degrees. |

LexiAssist dodaje przed każdą frazą także pytania z sekcji **Polecenia** (*jaka jest temperatura w sypialni*). Fraza, która już jest pytaniem (zaczyna się od słowa pytającego, np. *jaka*, albo zawiera *jaka jest*), nie dostaje żadnego, więc *jaka jest jaka jest temperatura* nigdy nie powstanie. Jeśli wszystkie twoje frazy są całymi pytaniami, odznacz **Pytaj też pytaniami z sekcji Polecenia**.

Inne narzędzia w tej sekcji: wyszukiwanie (*Szukaj encji lub aliasu*), **Sortuj**, filtr trybu i **Duplikuj** — kopiuje encję ze wszystkimi ustawieniami; w kopii wybierz potem inną encję w *Entity ID* i popraw aliasy. Zapisanie niezmienionej kopii pokaże ostrzeżenie o duplikacie.

### Polecenia grupowe

Jedna fraza dla wielu encji naraz — bez grup HA, a cele mogą mieszać domeny: światła, przełączniki, wentylatory, `input_boolean`, odtwarzacze, klimatyzację, nawilżacze, podgrzewacze wody, piloty, syreny, kamery, automatyzacje i skrypty. Kliknij **+ Nowe polecenie grupowe**.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Frazy polecenia | zgaś wszystko, idę spać | zhasni všetko, idem spať | zhasni všechno, jdu spát | alles aus, gute Nacht | all off, good night |
| Akcja | Wyłącz | Wyłącz | Wyłącz | Wyłącz | Wyłącz |
| Encje docelowe | `light.kitchen`, `switch.tv_socket`, `fan.bedroom`, `input_boolean.guest_mode` |  |  |  |  |
| Opcjonalna odpowiedź głosowa | Gaszę wszystko. | Zhasínam všetko. | Zhasínám všechno. | Alles ist aus. | Everything is off. |

LexiAssist wywołuje dla każdej domeny jej własną usługę (`light.turn_off`, `switch.turn_off`, `fan.turn_off`, …) za jednym razem. **Przełącz** jest dostępne tylko dla domen, które je obsługują; encje, które nie potrafią wybranej akcji, są na liście wyszarzone, a jeśli już są wybrane, pojawia się ostrzeżenie. Wyłączenie `automation` dezaktywuje ją (pojawia się ostrzeżenie). Sceny nie da się wyłączyć, więc nie są oferowane — dla sceny użyj encji w trybie pełnej frazy. Przyciski domen nad listą pokazują tylko jedną domenę; wyszukiwanie działa po nazwie, pomieszczeniu lub entity ID w dowolnej kolejności. Polecenia grupowe ze starszych wersji (światła / przełączniki wł./wył.) są konwertowane automatycznie.

### Polecenia atrybutów

Polecenia ustawiające **wartość**: kolor, jasność, efekt, tryb klimatyzacji / preset / wentylator, temperaturę, pozycję rolet, źródło odtwarzacza… Kliknij **+ Nowe polecenie atrybutu**, wybierz encję i obsługiwany atrybut.

> **Frazy głosowe to całe frazy z nazwą encji.** Samo *jasność* nie wystarczy — wpisz *lustro jasność*, *jasność lustra*, … we wszystkich formach, których używasz. Wartość (liczbę lub pozycję z listy) dodaje LexiAssist.

**Atrybuty liczbowe** (jasność %, temperatura, pozycja) — liczbę mówisz w dowolnym miejscu zdania, z `%` / *procent* / *stopni* lub bez.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Encja / Atrybut | `light.mirror` · Jasność | `light.mirror` · Jasność | `light.mirror` · Jasność | `light.mirror` · Jasność | `light.mirror` · Jasność |
| Frazy głosowe | lustro jasność, jasność lustra, ustaw jasność lustra na, światło nad lustrem | zrkadlo jas, jas zrkadla, nastav jas zrkadla na, svetlo nad zrkadlom | zrcadlo jas, jas zrcadla, nastav jas zrcadla na, světlo nad zrcadlem | Spiegel Helligkeit, Helligkeit vom Spiegel, Spiegellicht auf | mirror brightness, set mirror brightness to, mirror light |
| Odpowiedź głosowa | Jasność lustra: {number} %. | Jas zrkadla je {number} %. | Jas zrcadla je {number} %. | Spiegel auf {number} %. | Mirror set to {number} %. |
| **Mówisz** | *ustaw jasność lustra na 30 %* | *zrkadlo jas 15*, *nastav jas zrkadla na 50 %* | *jas zrcadla 40 procent* | *Spiegel Helligkeit 60* | *set mirror brightness to 70 percent* |

**Atrybuty z listą** (kolor, efekt, tryby) — wartość mówisz po frazie lub przed nią. W środku umieszczasz ją znacznikiem `{value}` we frazie. Wartości oferuje encja (np. jej `effect_list`), wbudowana baza (kolory, tryby…) albo dodajesz je ręcznie; każda wartość może mieć własne odmienione aliasy.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Encja / Atrybut | `light.tree` · Kolor | `light.tree` · Kolor | `light.tree` · Kolor | `light.tree` · Kolor | `light.tree` · Kolor |
| Frazy głosowe | kolor choinki, choinka kolor, zaświeć choinkę {value} | farba stromčeka, stromček farba, zasvieť stromček {value} | barva stromečku, stromeček barva, rozsviť stromeček {value} | Baumfarbe, Farbe vom Baum, mach den Baum {value} | tree colour, colour of the tree, make the tree {value} |
| Wartość `green` → aliasy | zielony, na zielono | zelená, na zeleno, zelenú | zelená, zeleně, na zeleno | grün | green |
| Odpowiedź głosowa | Choinka świeci {option}. | Stromček svieti {option}. | Stromeček svítí {option}. | Der Baum leuchtet {option}. | The tree is now {option}. |
| **Mówisz** | *zaświeć choinkę na zielono* | *farba stromčeka zelená*, *zasvieť stromček na zeleno* | *barva stromečku zelená* | *Baumfarbe grün* | *make the tree green* |

Odpowiedź piszesz sam jako całe zdanie: `{number}` = wypowiedziana liczba, `{option}` = wartość tak, jak ją powiedziałeś. Ramka **Przykładowe zdania:** pod edytorem pokazuje kilka zdań, które polecenie zrozumie.

**Przyciski pilota** (`remote.*`, np. Android TV) — wybierz atrybut **Pilot (send_command)**. Wywołuje `remote.send_command` z wartością jako `command`. Kliknij **📚 Wczytaj z bazy**, aby dodać typowe przyciski z aliasami w twoim języku (POWER, MUTE, VOLUME_UP, VOLUME_DOWN, CHANNEL_UP / DOWN, HOME, BACK, MENU, strzałki, OK, PLAY / PAUSE), albo dopisz ręcznie nazwy przycisków swojego pilota. Odpowiedź jest domyślnie pusta (po cichu).

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| Encja / Atrybut | `remote.android_tv` · Pilot | `remote.android_tv` · Pilot | `remote.android_tv` · Pilot | `remote.android_tv` · Pilot | `remote.android_tv` · Pilot |
| Frazy głosowe | telewizor | televízor, telku, android tv | televize, televizi | Fernseher | tv, the tv |
| Wartość `MUTE` → aliasy | wycisz, wyłącz dźwięk | stlm, stíš, vypni zvuk | ztlum, ztiš, vypni zvuk | stumm, Ton aus | mute, sound off |
| Wartość `VOLUME_UP` → aliasy | głośniej, podgłośnij | hlasnejšie, zosilni | hlasitěji, zesil | lauter | volume up, louder |
| **Mówisz** | *wycisz telewizor* | *stíš televízor*, *telku hlasnejšie* | *ztlum televizi* | *Fernseher stumm* | *mute the tv*, *tv louder* |

### Polecenia

Wypowiadane czasowniki dla poleceń typu włącz / wyłącz według domen, używane przez encje w trybie **Sterowanie aktywne**. Domeny są po lewej z podglądem czasowników; kliknij domenę i edytuj ją po prawej. **+ Nowe polecenie** dodaje własne polecenie do otwartej domeny; **+ Inna domena** otwiera dowolną inną domenę z twojego Home Assistant.

| Pole | 🇵🇱 polski | 🇸🇰 słowacki | 🇨🇿 czeski | 🇩🇪 niemiecki | 🇬🇧 angielski |
|---|---|---|---|---|---|
| `light.turn_on` aliasy | włącz, zapal, zaświeć | zažni, zasvieť, zapni, rozsvieť | rozsviť, zapni, zažni | an, einschalten, mach an | turn on, switch on |
| `light.turn_off` aliasy | wyłącz, zgaś | zhasni, vypni | zhasni, vypni | aus, ausschalten, mach aus | turn off, switch off |
| `cover.close_cover` aliasy | zamknij, zasłoń | zatvor, zavri, zatiahni | zavři, zatáhni | zu, schließen | close, shut |
| Domyślna odpowiedź głosowa | Włączam {spoken_label}. | Zapínam {spoken_label}. | Rozsvěcím {spoken_label}. | Ich schalte {spoken_label} ein. | Turning on {spoken_label}. |

Czasowniki są w trybie rozkazującym i nie zmieniają się z encją; przypadek niosą aliasy encji. Odpowiedź ustawiona przy encji w **Encje** ma pierwszeństwo przed domyślną. Własne polecenie dodaje dowolną inną usługę Home Assistant z szablonem danych w JSON. **⚙ Ustawienia silnika i agenta zapasowego** (pakiet językowy, zapasowy agent AI, słowa wypełniające, odpowiedzi systemowe, ignorowanie znaków diakrytycznych, dopasowanie przybliżone) to pierwsza pozycja listy.

### Kombinacje

Przegląd wszystkich fraz wygenerowanych przez LexiAssist (fraza → encja → akcja → typ → odpowiedź) oraz wygenerowany `lexi_assist_automations.yaml` z przyciskiem **Kopiuj YAML**. Tu sprawdzisz, czy forma, której używasz, jest na liście.

- **Wyszukiwanie** szuka we frazie, encji, akcji i odpowiedzi (słowa w dowolnej kolejności, bez znaków diakrytycznych).
- Filtr **źródła**: wszystko, encje, polecenia grupowe lub polecenia atrybutów. **Tylko kolizje** pokazuje frazy prowadzące do więcej niż jednego celu — zmień nazwę jednej z nich. Kliknięcie **Kolizje w indeksie** u góry otwiera ten filtr bezpośrednio.
- **Wyłącz** przy frazie oznacza ją jako bezsensowną (np. zła kolejność słów lub *jaki jest temperatura*). Po **Zapisz i przebuduj** LexiAssist już jej nie rozpoznaje i pomija ją w YAML. **Wyłączone (N)** pokazuje te frazy; **Przywróć** przywraca frazę.
- **Sortuj** według frazy A–Z / Z–A, encji, akcji / domeny, typu dopasowania albo od najnowszych / najstarszych (według tego, kiedy encja lub polecenie zostały utworzone).
- Wiersz pod paskiem pokazuje, ile fraz jest wyświetlonych z ilu pasujących i z łącznej liczby; nagłówek tabeli zostaje na miejscu przy przewijaniu.

### Tester głosowy na żywo

Wpisz zdanie dokładnie tak, jak zapisałby je Whisper. **Dopasowanie próbne** pokazuje, co zostałoby dopasowane (typ dopasowania, encja, dane usługi, odpowiedź), bez ruszania urządzeń; **Uruchom w HA** je wykonuje. *Brak lokalnego dopasowania* oznacza, że wpisanej formy nie ma w **Kombinacje** — dodaj brakującą formę do aliasów lub fraz.

---

## Tryb hybrydowy: najpierw lokalny słownik → potem agent AI

LexiAssist jest zaprojektowany jako **bardzo szybki lokalny router przed twoim agentem AI** (OpenAI, Google Gemini, Ollama, Claude lub wbudowany Home Assistant Assist):

```text
Głos → Whisper (STT) → LexiAssist (< 1 ms lokalnego sprawdzenia)
                          ├── TRAFIENIE → wykonuje usługę HA / odczytuje czujnik → Piper odpowiada od razu (AI nie jest wywoływane)
                          └── BRAK      → przekazuje całe zapytanie zapasowemu agentowi AI → Piper mówi odpowiedź AI
```

### Jak skonfigurować tryb hybrydowy

1. **Zostaw swojego agenta AI zainstalowanego** w Home Assistant (np. *OpenAI Conversation*, *Google Generative AI*, *Ollama* lub domyślny agent *Home Assistant*) — **nie wybieraj** go bezpośrednio w Assist pipeline.
2. **Ustaw LexiAssist jako agenta konwersacji potoku:** **Ustawienia → Asystenci głosowi**, otwórz potok i jako **Agenta konwersacji** ustaw **LexiAssist**.
3. **Wybierz zapasowego agenta AI w LexiAssist:**
   - Otwórz **LexiAssist** w menu bocznym.
   - **Polecenia → ⚙ Ustawienia silnika i agenta zapasowego**.
   - W polu **Opcjonalny zapasowy agent AI (gdy brak lokalnego dopasowania)** wybierz swojego agenta AI (np. `conversation.google_generative_ai_conversation`, `conversation.openai_conversation` lub `conversation.ollama_conversation`).
   - Kliknij **Zapisz i przebuduj**.
   - *(Zapasowego agenta możesz też ustawić przy dodawaniu integracji lub w **Ustawienia → Urządzenia i usługi → LexiAssist → Konfiguruj**.)*

Od tej chwili każde codzienne polecenie z twojego słownika działa lokalnie w **< 1 ms** bez czekania na AI i bez kosztów tokenów, a otwarte pytania czy nieznane polecenia płynnie trafiają do agenta AI.

---

## Wydajność, skalowanie i stabilność Home Assistant

Częste pytanie: czy tysiące wygenerowanych kombinacji nie spowolnią Home Assistant? Krótka odpowiedź: **w typowym domu LexiAssist praktycznie nie wpływa na Home Assistant.**

### 1. Trzy różne czasy — i który z nich odczujesz

| Co | Kiedy działa | Od czego zależy |
| :--- | :--- | :--- |
| **Przebudowa przy zapisie** (kompilacja indeksu) | Tylko gdy klikniesz **Zapisz i przebuduj** lub przy starcie Home Assistant | Od liczby kombinacji — to komunikat *„Zapisano — 491 kombinacji, indeks skompilowany w 40 ms”* |
| **Dokładne dopasowanie / bez słów wypełniających / z liczbą** | Przy każdym poleceniu głosowym | Praktycznie od niczego: wyszukiwanie w tablicy haszującej `O(1)` |
| **Dopasowanie przybliżone** | Tylko gdy zdanie nie ma dokładnego dopasowania (literówka, pytanie do AI) i dopasowanie przybliżone jest włączone | Od liczby kombinacji |

Czas pokazany po zapisie **nie jest** więc czasem polecenia głosowego — to jednorazowy koszt budowy indeksu. Polecenie głosowe, które jest w słowniku, zostaje dopasowane w kilka mikrosekund.

### 2. Zmierzone wartości

Zmierzone z LexiAssist 1.3.4 na komputerze stacjonarnym (Python 3.11), nazwy encji z sylab, dopasowanie przybliżone włączone. Raspberry Pi 4 lub mały komputer z Celeronem jest zwykle **3–5× wolniejszy** (przy obciążonym systemie do ~8×) — podane jako szacunek.

| Kombinacje | Przebudowa przy zapisie — PC | Przebudowa — Pi 4 (szac.) | Dokładne dopasowanie | Dopasowanie przybliżone (literówka) — PC | Przybliżone — Pi 4 (szac.) | RAM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 ms | 15–40 ms | < 0.01 ms | 1.4 ms | 5–10 ms | < 1 MB |
| 2,000 | 19 ms | 60–150 ms | < 0.01 ms | 5 ms | 15–40 ms | ~1 MB |
| 6,700 | 65 ms | 0.2–0.5 s | < 0.01 ms | 17 ms | 50–140 ms | ~3 MB |
| 16,800 | 240 ms | 0.7–1.9 s | < 0.01 ms | 43 ms | 130–350 ms | ~8 MB |
| 33,600 | 370 ms | 1.1–3 s | < 0.01 ms | 84 ms | 0.25–0.7 s | ~16 MB |

Zdanie, którego w ogóle nie ma w słowniku (np. pytanie do agenta AI), zostaje odrzucone dzięki szybkiej wstępnej kontroli w ~1–2 ms nawet przy 30 000 kombinacji. Wersja 1.3.4 przyspieszyła dopasowanie przybliżone 5–9×, a przebudowę około 2× względem 1.3.3, z identycznymi wynikami.

### 3. Kiedy duży słownik ma znaczenie
- **Dopasowanie przybliżone:** powyżej ~15 000 kombinacji na Raspberry Pi literówka może kosztować kilkaset milisekund. Jeśli to przeszkadza, wyłącz *Włącz lokalne przybliżone dopasowanie dla drobnych literówek Whispera* — dokładne dopasowanie pozostaje natychmiastowe.
- **Ręczny `!include` pliku `lexi_assist_automations.yaml`:** Home Assistant przy restarcie/przeładowaniu kompiluje każdą regułę `trigger: conversation`; ponad 2000–5000 z nich spowalnia restarty. Zamiast tego używaj **LexiAssist jako agenta konwersacji** (tryb domyślny).

### Jak utrzymać słownik szczupły i szybki
- **Dodawaj tylko encje, którymi naprawdę sterujesz głosem** — nie potrzebujesz wszystkich 400 encji diagnostycznych z HA.
- **Unikaj zbędnych kombinacji z `{area}`**, jeśli aliasy już zawierają pomieszczenie (np. alias *„lampę w sypialni”* — pole pomieszczenia zostaw puste).
- **Używaj LexiAssist jako agenta konwersacji** zamiast wczytywać tysiące wyzwalaczy przez `lexi_assist_automations.yaml`.

## Ikona integracji

LexiAssist zawiera przezroczyste ikony PNG w `custom_components/lexi_assist/brand/` (`icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png`) dla lokalnej obsługi ikon własnych integracji w Home Assistant. Dla starszych wersji Home Assistant, które pobierają ikony z `brands.home-assistant.io`, możesz zgłosić `assets/icon.png` i `assets/icon@2x.png` do `home-assistant/brands` w `custom_integrations/lexi_assist/`.

---

## Podsumowanie pakietu

- **Tryb:** czyste wydanie dla HACS (bez wstępnie dodanych encji, automatyczny wybór języka)
- **Języki startowe:** słowacki (`sk`), czeski (`cs`), polski (`pl`), niemiecki (`de`), węgierski (`hu`), chorwacki (`hr`), niderlandzki (`nl`), włoski (`it`), francuski (`fr`), angielski (`en`), rosyjski (`ru`), ukraiński (`uk`), hiszpański (`es`), portugalski (`pt`) oraz Własny (`custom`)
- **Wstępnie ustawione grupy poleceń:** 10
- **Wstępnie dodane encje:** 0
- **Kombinacje:** kompilowane przy zapisie (kilka ms w typowym domu), gdy tylko dodasz encje
