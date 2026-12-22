// Libros: identificarlos y saber en qué estado están.
import type { Book, Format, Reading, ShelfBook } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";

export const bookKey = (b: Book) => b.key || b.id || "";
export const bookOf = (r: Reading): Book => ({
  key: r.bookId,
  title: r.book?.title,
  author: r.book?.author,
  cover: r.book?.cover,
});
export const booksCount = (n: number) => tr(n === 1 ? "{n} libro" : "{n} libros", { n });
// Para comparar textos sin que importen mayúsculas ni tildes.
export const norm = (s?: string) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// ---- Formatos ----
export const fmtKind = (b: { format?: string }): Format =>
  b.format === "audio" ? "audio" : b.format === "ebook" || b.format === "digital" ? "ebook" : "paper";
export const fmtName = (f: string) => (f === "audio" ? tr("Audiolibro") : f === "ebook" ? tr("Ebook") : tr("Papel"));

// ---- Lecturas ----
export const isOpen = (r: Reading) => !r.finishedAt && !r.abandonedAt;
export const readingsOf = (readings: Reading[], key: string) => readings.filter((r) => r.bookId === key);
// La lectura abandonada desde la que se puede volver a empezar: la última, si no hay otra en curso.
export const canRestart = (readings: Reading[], r: Reading) =>
  !!r.abandonedAt &&
  !readingsOf(readings, r.bookId).some((x) => x.id !== r.id && (isOpen(x) || x.createdAt > r.createdAt));
export type ShelfStatus = "read" | "left" | "unread";
export const shelfStatus = (readings: Reading[], b: ShelfBook): ShelfStatus =>
  b.physicalStatus === "read" ? "read" : readingsOf(readings, b.id)[0]?.abandonedAt ? "left" : "unread";
export const finishedThisYear = (readings: Reading[]) =>
  readings.filter((r) => (r.finishedAt || "").startsWith(String(new Date().getFullYear()))).length;
