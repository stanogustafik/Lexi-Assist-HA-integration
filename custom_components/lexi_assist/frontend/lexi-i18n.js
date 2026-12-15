/**
 * LexiAssist panel translations.
 * UI strings use %{name} for variables; {spoken_label}, {state}, {number}, {option} are
 * LexiAssist reply placeholders and are kept verbatim.
 * "ex.*" and "reply.*" keys are spoken examples / default replies and follow the VOICE language.
 * Missing keys fall back to English.
 */
const _ver = new URL(import.meta.url).searchParams.get("v");
const _q = _ver ? "?v=" + encodeURIComponent(_ver) : "";
const [EN, SK, CS, PL, HR, DE, NL, FR, IT, RU, UK] = await Promise.all(
  ["en", "sk", "cs", "pl", "hr", "de", "nl", "fr", "it", "ru", "uk"].map((code) =>
    import("./i18n/" + code + ".js" + _q).then((m) => m[code.toUpperCase()])
  )
);

export const STRINGS = { en: EN, sk: SK, cs: CS, pl: PL, hr: HR, de: DE, nl: NL, fr: FR, it: IT, ru: RU, uk: UK };

export const UI_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "sk", label: "Slovenčina" },
  { code: "cs", label: "Čeština" },
  { code: "pl", label: "Polski" },
  { code: "hr", label: "Hrvatski" },
  { code: "de", label: "Deutsch" },
  { code: "nl", label: "Nederlands" },
  { code: "fr", label: "Français" },
  { code: "it", label: "Italiano" },
  { code: "ru", label: "Русский" },
  { code: "uk", label: "Українська" },
];

const ALIASES = { cz: "cs", ua: "uk", sr: "hr", bs: "hr" };

function baseCode(code) {
  const c = String(code || "").toLowerCase().split(/[-_]/)[0];
  return ALIASES[c] || c;
}

export function hasLanguage(code) {
  return Boolean(STRINGS[baseCode(code)]);
}

/** Pick the panel language: explicit user choice, else Home Assistant profile language, else English. */
export function resolveUiLanguage(preference, haLanguage) {
  if (preference && preference !== "auto" && hasLanguage(preference)) return baseCode(preference);
  return hasLanguage(haLanguage) ? baseCode(haLanguage) : "en";
}

const _pluralRules = {};

/** Plural category ("one", "few", "many", "other") of a number in the given language. */
export function pluralCategory(lang, n) {
  const code = baseCode(lang);
  try {
    _pluralRules[code] = _pluralRules[code] || new Intl.PluralRules(code);
    return _pluralRules[code].select(Number(n));
  } catch (e) {
    return Number(n) === 1 ? "one" : "other";
  }
}

/**
 * A translation is either a string or an object of plural forms, e.g.
 * { one: "%{count} entity", other: "%{count} entities" } (Slavic languages also use few/many).
 * The form is chosen by vars.count.
 */
function pickForm(lang, value, vars) {
  if (!value || typeof value !== "object") return value;
  const n = vars && vars.count !== undefined ? vars.count : 0;
  return value[pluralCategory(lang, n)] ?? value.other ?? value.many ?? Object.values(value)[0];
}

export function translate(lang, key, vars) {
  const table = STRINGS[baseCode(lang)] || EN;
  const own = table[key];
  let text = own !== undefined ? pickForm(lang, own, vars) : EN[key] !== undefined ? pickForm("en", EN[key], vars) : key;
  if (vars) {
    text = text.replace(/%\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
  }
  return text;
}
