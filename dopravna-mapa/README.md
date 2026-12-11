# Dopravná mapa – administrácia kamier

Server, ktorý periodicky sťahuje zábery z verejných dopravných kamier, nechá ich vyhodnotiť AI
(Claude Haiku) a ukladá výsledok: hustotu dopravy po smeroch, nehody, počasie a stav vozovky.
Tento krok obsahuje **chránenú administráciu** (`/admin`). Verejná mapa, API a integrácia
do Home Assistanta prídu neskôr a budú čítať tie isté dáta.

## Čo administrácia vie

- prihlásenie heslom, iba pre administrátora (podpísaná cookie, obmedzenie počtu neúspešných pokusov, `noindex`)
- karta pre každú kameru:
  - **Živý obraz** priamo zo zdroja (obrázok sa obnovuje každých 15 s, HLS stream sa prehrá cez hls.js)
  - **Záber pre AI**, teda presne ten obrázok, ktorý dostal model (zmenšený na šírku 1024 px)
  - **prompt** s popisom kamery a smerov, ktorý si AI prečíta pri každom vyhodnotení
  - výsledok: stav každého smeru, nehoda, počasie, vozovka, istota, cena vyhodnotenia
  - história vyhodnotení
- tlačidlá **Otestovať záber** (stiahne obrázok bez AI) a **Vyhodnotiť teraz** (zavolá AI)
- hlavný vypínač **automatického vyhodnocovania** (predvolene vypnutý, aby sa neminuli peniaze skôr, než nastavíš kamery)
- prehľad nákladov za 24 hodín a 30 dní

### Šetrenie nákladov

- Ak sa obrázok nezmenil (rovnaký SHA-256 hash), AI sa nevolá.
- Ak sa obrázok nezmení dlhšie ako `STALE_AFTER_MIN` minút alebo sa nedá stiahnuť, kamera sa označí ako **porucha**.
- Model beží s `effort: low` a vracia štruktúrovaný JSON (pevná schéma, žiadne parsovanie textu).

### Stavy kamier (farby na budúcej mape)

| stav | význam |
|---|---|
| `volno` | plynulá premávka |
| `zvysena` | viac áut, stále plynulo |
| `husta` | hustá, spomalená premávka |
| `kolona` | kolóna, autá stoja |
| `neznamy` | AI to nevie určiť (tma, hmla, zlý obraz) |
| `porucha` | záber sa nedá stiahnuť alebo je zamrznutý |

## Spustenie

Potrebuješ Python 3.11 alebo novší a `ffmpeg` (na streamy a zmenšovanie obrázkov).

```bash
cd dopravna-mapa
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

V súbore `.env` vyplň:

- `ADMIN_PASSWORD`: heslo do administrácie
- `ANTHROPIC_API_KEY`: kľúč z [Claude Console](https://platform.claude.com) (Settings → API keys)

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Administrácia beží na <http://127.0.0.1:8000/admin>.

Dáta (SQLite databáza, posledné zábery, tajný kľúč pre cookies) sa ukladajú do `data/`.

### Nasadenie na server

- Aplikáciu spusti za reverznou proxy s HTTPS (napr. Caddy alebo nginx + Let's Encrypt) a v `.env` nastav `COOKIE_SECURE=true`.
- Pusti ju ako systemd službu s **jedným** workerom (plánovač beží v rámci procesu).
- Súbor `.env` nesmie byť verejne dostupný a nepatrí do gitu (je v `.gitignore`).

## Ako nájsť priamu adresu kamery

1. Otvor stránku kamery (napr. na windy.com, kamery.slovanet.sk…).
2. Stlač F12 → karta **Network** → obnov stránku.
3. Nájdi požiadavku na obrázok (`.jpg`) alebo stream (`.m3u8`).
4. Skopíruj jej URL do poľa **Priama adresa obrázka / streamu** a zvoľ typ zdroja.
5. Klikni **Otestovať záber**.

Pri adresách s dočasným tokenom (platnosť niekoľko minút) bude kamera po čase hlásiť poruchu.
Takéto zdroje vyriešime samostatne.

## Štruktúra

```
app/
  main.py       – FastAPI server, prihlásenie, admin API
  scheduler.py  – plánovač, stav kamier, šetrenie volaní AI
  capture.py    – sťahovanie obrázka / snímka zo streamu (ffmpeg)
  evaluator.py  – volanie Claude API, systémový prompt, JSON schéma výsledku
  db.py         – SQLite (kamery, vyhodnotenia, nastavenia)
  auth.py       – heslo + podpísaná session cookie
  static/       – login.html, admin.html
```

## Právne poznámky

- Zábery sa sťahujú iba na vyhodnotenie a ukladá sa len posledný záber každej kamery (pre náhľad v administrácii).
- Verejnosti sa budú zobrazovať iba výsledky AI a odkaz na pôvodnú stránku kamery.
- Pred použitím kamery si skontroluj podmienky používania jej webu a `robots.txt`.
