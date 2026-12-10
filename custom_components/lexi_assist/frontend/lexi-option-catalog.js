/**
 * LexiAssist option database ("databáza možností").
 * Spoken aliases for common Home Assistant option values, per voice language.
 * CATALOG[catalogKey][languageCode] = [[haValue, [spoken aliases...]], ...]
 * Missing languages fall back to English. Contributions welcome.
 */
export const OPTION_CATALOG = {
  hvac_mode: {
    en: [["off", ["off"]], ["heat", ["heat", "heating"]], ["cool", ["cool", "cooling"]], ["heat_cool", ["heat and cool", "heat cool"]], ["auto", ["auto", "automatic"]], ["dry", ["dry", "dehumidify"]], ["fan_only", ["fan only", "fan"]]],
    sk: [["off", ["vypnuté"]], ["heat", ["kúrenie", "vykurovanie"]], ["cool", ["chladenie"]], ["heat_cool", ["kúrenie a chladenie"]], ["auto", ["automatika", "automatický režim"]], ["dry", ["sušenie", "odvlhčovanie"]], ["fan_only", ["ventilátor", "ventilácia"]]],
    cs: [["off", ["vypnuto"]], ["heat", ["topení", "vytápění"]], ["cool", ["chlazení"]], ["heat_cool", ["topení a chlazení"]], ["auto", ["automatika", "automatický režim"]], ["dry", ["sušení", "odvlhčování"]], ["fan_only", ["ventilátor", "větrání"]]],
    pl: [["off", ["wyłączony"]], ["heat", ["grzanie", "ogrzewanie"]], ["cool", ["chłodzenie"]], ["heat_cool", ["grzanie i chłodzenie"]], ["auto", ["automatyczny", "auto"]], ["dry", ["osuszanie"]], ["fan_only", ["wentylator", "wentylacja"]]],
    de: [["off", ["aus"]], ["heat", ["heizen", "heizung"]], ["cool", ["kühlen", "kühlung"]], ["heat_cool", ["heizen und kühlen"]], ["auto", ["automatik", "auto"]], ["dry", ["entfeuchten", "trocknen"]], ["fan_only", ["lüften", "ventilator"]]],
    hu: [["off", ["kikapcsolva"]], ["heat", ["fűtés", "fűtésre"]], ["cool", ["hűtés", "hűtésre"]], ["heat_cool", ["fűtés és hűtés"]], ["auto", ["automata", "automatikus"]], ["dry", ["szárítás", "párátlanítás"]], ["fan_only", ["ventilátor"]]],
    hr: [["off", ["isključeno"]], ["heat", ["grijanje"]], ["cool", ["hlađenje"]], ["heat_cool", ["grijanje i hlađenje"]], ["auto", ["automatski", "auto"]], ["dry", ["sušenje", "odvlaživanje"]], ["fan_only", ["ventilator", "ventilacija"]]],
    ru: [["off", ["выключено"]], ["heat", ["обогрев", "нагрев"]], ["cool", ["охлаждение"]], ["heat_cool", ["обогрев и охлаждение"]], ["auto", ["авто", "автоматический режим"]], ["dry", ["осушение"]], ["fan_only", ["вентиляция", "вентилятор"]]],
    uk: [["off", ["вимкнено"]], ["heat", ["обігрів", "нагрів"]], ["cool", ["охолодження"]], ["heat_cool", ["обігрів і охолодження"]], ["auto", ["авто", "автоматичний режим"]], ["dry", ["осушення"]], ["fan_only", ["вентиляція", "вентилятор"]]],
    nl: [["off", ["uit"]], ["heat", ["verwarmen", "verwarming"]], ["cool", ["koelen", "koeling"]], ["heat_cool", ["verwarmen en koelen"]], ["auto", ["automatisch", "auto"]], ["dry", ["drogen", "ontvochtigen"]], ["fan_only", ["ventilator", "ventileren"]]],
    fr: [["off", ["arrêt", "éteint"]], ["heat", ["chauffage", "chauffer"]], ["cool", ["climatisation", "refroidissement"]], ["heat_cool", ["chaud et froid"]], ["auto", ["automatique", "auto"]], ["dry", ["déshumidification", "séchage"]], ["fan_only", ["ventilation", "ventilateur"]]],
    it: [["off", ["spento"]], ["heat", ["riscaldamento", "caldo"]], ["cool", ["raffrescamento", "freddo"]], ["heat_cool", ["caldo e freddo"]], ["auto", ["automatico", "auto"]], ["dry", ["deumidificazione", "secco"]], ["fan_only", ["ventilazione", "ventilatore"]]],
  },
  fan_mode: {
    en: [["auto", ["auto"]], ["low", ["low"]], ["medium", ["medium"]], ["high", ["high"]]],
    sk: [["auto", ["automatika", "auto"]], ["low", ["nízky", "nízku"]], ["medium", ["stredný", "strednú"]], ["high", ["vysoký", "vysokú"]]],
    cs: [["auto", ["automatika", "auto"]], ["low", ["nízký", "nízké"]], ["medium", ["střední"]], ["high", ["vysoký", "vysoké"]]],
    pl: [["auto", ["automatyczny", "auto"]], ["low", ["niski"]], ["medium", ["średni"]], ["high", ["wysoki"]]],
    de: [["auto", ["automatik", "auto"]], ["low", ["niedrig", "leise"]], ["medium", ["mittel"]], ["high", ["hoch"]]],
    hu: [["auto", ["automata"]], ["low", ["alacsony"]], ["medium", ["közepes"]], ["high", ["magas"]]],
    hr: [["auto", ["automatski"]], ["low", ["nisko", "niska"]], ["medium", ["srednje", "srednja"]], ["high", ["visoko", "visoka"]]],
    ru: [["auto", ["авто"]], ["low", ["низкий", "низкая"]], ["medium", ["средний", "средняя"]], ["high", ["высокий", "высокая"]]],
    uk: [["auto", ["авто"]], ["low", ["низький", "низька"]], ["medium", ["середній", "середня"]], ["high", ["високий", "висока"]]],
    nl: [["auto", ["automatisch"]], ["low", ["laag"]], ["medium", ["middel", "gemiddeld"]], ["high", ["hoog"]]],
    fr: [["auto", ["automatique"]], ["low", ["bas", "faible"]], ["medium", ["moyen"]], ["high", ["haut", "fort"]]],
    it: [["auto", ["automatico"]], ["low", ["bassa", "basso"]], ["medium", ["media", "medio"]], ["high", ["alta", "alto"]]],
  },
  preset_mode: {
    en: [["eco", ["eco"]], ["comfort", ["comfort"]], ["away", ["away"]], ["home", ["home"]], ["sleep", ["sleep", "night mode"]], ["boost", ["boost", "turbo"]]],
    sk: [["eco", ["eko", "úsporný režim"]], ["comfort", ["komfort"]], ["away", ["neprítomnosť", "preč"]], ["home", ["doma"]], ["sleep", ["spánok", "nočný režim"]], ["boost", ["boost", "turbo"]]],
    cs: [["eco", ["eko", "úsporný režim"]], ["comfort", ["komfort"]], ["away", ["nepřítomnost", "pryč"]], ["home", ["doma"]], ["sleep", ["spánek", "noční režim"]], ["boost", ["boost", "turbo"]]],
    pl: [["eco", ["eko"]], ["comfort", ["komfort"]], ["away", ["nieobecność", "poza domem"]], ["home", ["w domu", "dom"]], ["sleep", ["sen", "tryb nocny"]], ["boost", ["boost", "turbo"]]],
    de: [["eco", ["eco", "sparmodus"]], ["comfort", ["komfort"]], ["away", ["abwesend"]], ["home", ["zuhause"]], ["sleep", ["schlafen", "nachtmodus"]], ["boost", ["boost", "turbo"]]],
    hu: [["eco", ["eco", "takarékos"]], ["comfort", ["komfort"]], ["away", ["távol"]], ["home", ["otthon"]], ["sleep", ["alvás", "éjszakai"]], ["boost", ["boost", "turbó"]]],
    hr: [["eco", ["eko"]], ["comfort", ["komfor", "udobno"]], ["away", ["odsutnost", "odsutan"]], ["home", ["kod kuće"]], ["sleep", ["spavanje", "noćni režim"]], ["boost", ["boost", "turbo"]]],
    ru: [["eco", ["эко"]], ["comfort", ["комфорт"]], ["away", ["нет дома", "отсутствие"]], ["home", ["дома"]], ["sleep", ["сон", "ночной режим"]], ["boost", ["турбо", "буст"]]],
    uk: [["eco", ["еко"]], ["comfort", ["комфорт"]], ["away", ["немає вдома", "відсутність"]], ["home", ["вдома"]], ["sleep", ["сон", "нічний режим"]], ["boost", ["турбо", "буст"]]],
    nl: [["eco", ["eco"]], ["comfort", ["comfort"]], ["away", ["afwezig", "weg"]], ["home", ["thuis"]], ["sleep", ["slapen", "nachtstand"]], ["boost", ["boost", "turbo"]]],
    fr: [["eco", ["éco"]], ["comfort", ["confort"]], ["away", ["absent", "absence"]], ["home", ["maison", "présent"]], ["sleep", ["sommeil", "nuit"]], ["boost", ["boost", "turbo"]]],
    it: [["eco", ["eco"]], ["comfort", ["comfort"]], ["away", ["fuori casa", "assente"]], ["home", ["casa"]], ["sleep", ["notte", "sonno"]], ["boost", ["boost", "turbo"]]],
  },
  color: {
    en: [["red", ["red"]], ["orange", ["orange"]], ["yellow", ["yellow"]], ["green", ["green"]], ["cyan", ["cyan"]], ["blue", ["blue"]], ["purple", ["purple"]], ["pink", ["pink"]], ["white", ["white"]], ["turquoise", ["turquoise"]]],
    sk: [["red", ["červená", "červenú", "červeno"]], ["orange", ["oranžová", "oranžovú", "oranžovo"]], ["yellow", ["žltá", "žltú", "žlto"]], ["green", ["zelená", "zelenú", "zeleno"]], ["cyan", ["azúrová", "azúrovú"]], ["blue", ["modrá", "modrú", "modro"]], ["purple", ["fialová", "fialovú", "fialovo"]], ["pink", ["ružová", "ružovú", "ružovo"]], ["white", ["biela", "bielu", "bielo"]], ["turquoise", ["tyrkysová", "tyrkysovú"]]],
    cs: [["red", ["červená", "červenou", "červeně"]], ["orange", ["oranžová", "oranžovou"]], ["yellow", ["žlutá", "žlutou"]], ["green", ["zelená", "zelenou"]], ["cyan", ["azurová", "azurovou"]], ["blue", ["modrá", "modrou"]], ["purple", ["fialová", "fialovou"]], ["pink", ["růžová", "růžovou"]], ["white", ["bílá", "bílou"]], ["turquoise", ["tyrkysová", "tyrkysovou"]]],
    pl: [["red", ["czerwony", "czerwono"]], ["orange", ["pomarańczowy", "pomarańczowo"]], ["yellow", ["żółty", "żółto"]], ["green", ["zielony", "zielono"]], ["cyan", ["cyjan", "błękitny"]], ["blue", ["niebieski", "niebiesko"]], ["purple", ["fioletowy", "fioletowo"]], ["pink", ["różowy", "różowo"]], ["white", ["biały", "biało"]], ["turquoise", ["turkusowy"]]],
    de: [["red", ["rot"]], ["orange", ["orange"]], ["yellow", ["gelb"]], ["green", ["grün"]], ["cyan", ["cyan"]], ["blue", ["blau"]], ["purple", ["lila", "violett"]], ["pink", ["pink", "rosa"]], ["white", ["weiß"]], ["turquoise", ["türkis"]]],
    hu: [["red", ["piros", "pirosra"]], ["orange", ["narancssárga", "narancssárgára"]], ["yellow", ["sárga", "sárgára"]], ["green", ["zöld", "zöldre"]], ["cyan", ["cián"]], ["blue", ["kék", "kékre"]], ["purple", ["lila", "lilára"]], ["pink", ["rózsaszín", "rózsaszínre"]], ["white", ["fehér", "fehérre"]], ["turquoise", ["türkiz", "türkizre"]]],
    hr: [["red", ["crvena", "crvenu"]], ["orange", ["narančasta", "narančastu"]], ["yellow", ["žuta", "žutu"]], ["green", ["zelena", "zelenu"]], ["cyan", ["cijan"]], ["blue", ["plava", "plavu"]], ["purple", ["ljubičasta", "ljubičastu"]], ["pink", ["ružičasta", "ružičastu", "roza"]], ["white", ["bijela", "bijelu"]], ["turquoise", ["tirkizna", "tirkiznu"]]],
    ru: [["red", ["красный", "красным"]], ["orange", ["оранжевый", "оранжевым"]], ["yellow", ["жёлтый", "жёлтым"]], ["green", ["зелёный", "зелёным"]], ["cyan", ["голубой", "голубым"]], ["blue", ["синий", "синим"]], ["purple", ["фиолетовый", "фиолетовым"]], ["pink", ["розовый", "розовым"]], ["white", ["белый", "белым"]], ["turquoise", ["бирюзовый", "бирюзовым"]]],
    uk: [["red", ["червоний", "червоним"]], ["orange", ["помаранчевий", "помаранчевим"]], ["yellow", ["жовтий", "жовтим"]], ["green", ["зелений", "зеленим"]], ["cyan", ["блакитний", "блакитним"]], ["blue", ["синій", "синім"]], ["purple", ["фіолетовий", "фіолетовим"]], ["pink", ["рожевий", "рожевим"]], ["white", ["білий", "білим"]], ["turquoise", ["бірюзовий", "бірюзовим"]]],
    nl: [["red", ["rood"]], ["orange", ["oranje"]], ["yellow", ["geel"]], ["green", ["groen"]], ["cyan", ["cyaan"]], ["blue", ["blauw"]], ["purple", ["paars"]], ["pink", ["roze"]], ["white", ["wit"]], ["turquoise", ["turquoise"]]],
    fr: [["red", ["rouge"]], ["orange", ["orange"]], ["yellow", ["jaune"]], ["green", ["vert"]], ["cyan", ["cyan"]], ["blue", ["bleu"]], ["purple", ["violet"]], ["pink", ["rose"]], ["white", ["blanc"]], ["turquoise", ["turquoise"]]],
    it: [["red", ["rosso"]], ["orange", ["arancione"]], ["yellow", ["giallo"]], ["green", ["verde"]], ["cyan", ["ciano"]], ["blue", ["blu"]], ["purple", ["viola"]], ["pink", ["rosa"]], ["white", ["bianco"]], ["turquoise", ["turchese"]]],
  },
};

/** Return [{value, phrases}] for a catalog key in the given voice language (English fallback). */
export function getCatalogOptions(catalogKey, lang) {
  const byLang = OPTION_CATALOG[catalogKey];
  if (!byLang) return [];
  const code = String(lang || "en").toLowerCase().split(/[-_]/)[0];
  const list = byLang[code] || byLang.en || [];
  return list.map(([value, phrases]) => ({ value, phrases: [...phrases] }));
}

/** Spoken aliases for one value from the catalog, or []. */
export function getCatalogPhrases(catalogKey, lang, value) {
  const hit = getCatalogOptions(catalogKey, lang).find((o) => o.value === value);
  return hit ? hit.phrases : [];
}
