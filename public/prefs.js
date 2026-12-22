/* Bookish · preferencias de este dispositivo: apariencia e idioma.
   Se carga en el <head> para que el modo nocturno ya esté puesto cuando se dibuja la página. */
const prefs = {
  get(name, options) {
    try {
      const v = localStorage.getItem("bookish." + name);
      return options.includes(v) ? v : options[0];
    } catch {
      return options[0];
    }
  },
  set(name, value) {
    try {
      localStorage.setItem("bookish." + name, value);
    } catch {}
  },
};

// ---- Apariencia: claro, nocturno o según el dispositivo ----
const THEMES = ["light", "dark", "auto"];
const systemDark = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
let THEME = prefs.get("theme", THEMES);
function applyTheme() {
  const dark = THEME === "dark" || (THEME === "auto" && !!systemDark?.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#161b17" : "#f8f9f5");
}
function setTheme(theme) {
  THEME = theme;
  prefs.set("theme", theme);
  applyTheme();
}
systemDark?.addEventListener?.("change", applyTheme);
applyTheme();

// ---- Idioma ----
const LANGS = ["es", "en"];
let LANG, LOCALE;
function setLang(lang) {
  LANG = lang;
  LOCALE = lang === "en" ? "en-US" : "es-UY";
  prefs.set("lang", lang);
  document.documentElement.lang = lang;
}
setLang(prefs.get("lang", LANGS));
// Traduce un texto de la app. La clave es el texto en español; los datos van como {n}, {title}…
function tr(text, vars) {
  const out = LANG === "en" && Object.hasOwn(window.BOOKISH_EN, text) ? window.BOOKISH_EN[text] : text;
  return vars ? out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : out;
}
// Textos fijos de index.html: la primera vez recuerda el original en español y después lo cambia de idioma.
let staticTexts = null;
function translateStatic() {
  if (!staticTexts) {
    staticTexts = [];
    const add = (text, put) => {
      const key = text.trim();
      if (key && Object.hasOwn(window.BOOKISH_EN, key)) staticTexts.push(() => put(text.replace(key, () => tr(key))));
    };
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const node = n;
      add(node.data, (v) => (node.data = v));
    }
    for (const el of document.querySelectorAll("[placeholder],[aria-label],[title]"))
      for (const a of ["placeholder", "aria-label", "title"]) if (el.hasAttribute(a)) add(el.getAttribute(a), (v) => el.setAttribute(a, v));
  }
  staticTexts.forEach((put) => put());
}
