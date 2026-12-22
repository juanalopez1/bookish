// Fechas, duraciones y números escritos para leer.
import { getLang, getLocale, tr } from "../i18n/index.tsx";

export const decimal = (n: number | string) => (getLang() === "es" ? String(n).replace(".", ",") : String(n));

// "Hoy", "Hace 3 días" o la fecha.
export function when(d?: string) {
  if (!d) return "";
  const date = new Date(d),
    now = new Date(),
    days = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (days === 0) return tr("Hoy");
  if (days === 1) return tr("Ayer");
  if (days < 7) return tr("Hace {n} días", { n: days });
  return date.toLocaleDateString(getLocale(), {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}
// Para usar la fecha en medio de una oración: "hoy", "hace 3 días".
export const whenMid = (d?: string) => when(d).replace(/^(Hoy|Ayer|Hace|Today|Yesterday)/, (w) => w.toLowerCase());

// Días como "2026-12-21", en la hora de este dispositivo.
export const localDay = (iso: string) =>
  new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const today = () => localDay(new Date().toISOString());
export const fmtDay = (d?: string) =>
  d
    ? new Date(d.length > 10 ? d : d + "T12:00:00").toLocaleDateString(getLocale(), { day: "numeric", month: "long" })
    : "";

// Duración de la lectura en años, meses y días de calendario.
export function readingSpan(start?: string, end?: string) {
  if (!start || !end || end < start) return "";
  const [y, m, d] = start.split("-").map(Number),
    to = new Date(end + "T12:00:00"),
    plus = (n: number) => new Date(y, m - 1 + n, Math.min(d, new Date(y, m + n, 0).getDate()), 12);
  let n = (to.getFullYear() - y) * 12 + to.getMonth() - (m - 1);
  if (plus(n) > to) n--;
  const days = Math.round((to.getTime() - plus(n).getTime()) / 86400000),
    unit = (v: number, one: string, many: string) => (v ? `${v} ${v === 1 ? one : many}` : ""),
    parts = [
      unit(Math.floor(n / 12), tr("año"), tr("años")),
      unit(n % 12, tr("mes"), tr("meses")),
      unit(days, tr("día"), tr("días")),
    ].filter(Boolean);
  return parts.length ? parts.join(", ").replace(/, ([^,]*)$/, " " + tr("y") + " $1") : tr("el mismo día");
}
export const spanText = (s: string) => (s === tr("el mismo día") ? s : tr("en {span}", { span: s }));
