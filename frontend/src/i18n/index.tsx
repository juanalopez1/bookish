// Idioma de la app. Los textos se escriben en español, como tr("Mi biblioteca"), y el inglés está en en.ts.
import { Fragment, type ReactNode, useSyncExternalStore } from "react";
import type { Lang } from "../../../shared/types.ts";
import { readPref, savePref } from "../lib/storage.ts";
import { EN } from "./en.ts";

const LANGS: Lang[] = ["es", "en"];
let lang: Lang = readPref("lang", LANGS);
document.documentElement.lang = lang;
const listeners = new Set<() => void>();

export const getLang = () => lang;
export const getLocale = () => (lang === "en" ? "en-US" : "es-UY");
export function setLang(next: Lang) {
  lang = next;
  savePref("lang", next);
  document.documentElement.lang = next;
  listeners.forEach((redraw) => redraw());
}
export const useLang = () =>
  useSyncExternalStore((redraw) => {
    listeners.add(redraw);
    return () => listeners.delete(redraw);
  }, getLang);

const translate = (text: string) => (lang === "en" && Object.hasOwn(EN, text) ? EN[text] : text);

// Traduce un texto. La clave es el texto en español; los datos van como {n}, {title}…
export function tr(text: string, vars?: Record<string, string | number>) {
  const out = translate(text);
  return vars ? out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : out;
}
// Lo mismo, cuando un dato no es texto sino un pedacito de pantalla, como un correo en negrita.
export function trNode(text: string, vars: Record<string, ReactNode>): ReactNode {
  return translate(text)
    .split(/\{(\w+)\}/)
    .map((part, i) => <Fragment key={i}>{i % 2 ? vars[part] : part}</Fragment>);
}
