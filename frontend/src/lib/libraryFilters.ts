// Los filtros de "Mi biblioteca".
import type { Format, Reading, ShelfBook } from "../../../shared/types.ts";
import { fmtKind, norm, shelfStatus, type ShelfStatus } from "./books.ts";

export interface Filters {
  query: string;
  scope: "all" | "paper" | "digital";
  status: ShelfStatus | "";
  borrowed: boolean;
  formats: Format[];
}
export const NO_FILTERS: Filters = { query: "", scope: "all", status: "", borrowed: false, formats: [] };

// Los libros que pasan los filtros. Con "skip" se saltea uno, para contar cuántos habría en cada opción de ese filtro.
export function filterBooks(books: ShelfBook[], readings: Reading[], f: Filters, skip?: keyof Filters) {
  const checks: Record<keyof Filters, (b: ShelfBook) => boolean> = {
    query: (b) => !f.query || norm(b.title + " " + (b.author || "")).includes(norm(f.query)),
    scope: (b) => f.scope === "all" || (fmtKind(b) === "paper") === (f.scope === "paper"),
    status: (b) => !f.status || shelfStatus(readings, b) === f.status,
    borrowed: (b) => !f.borrowed || b.ownership === "borrowed",
    formats: (b) => !f.formats.length || f.formats.includes(fmtKind(b)),
  };
  if (skip) checks[skip] = () => true;
  return books.filter((b) => Object.values(checks).every((passes) => passes(b)));
}

export type Sort = "recent" | "title" | "author";
export function sortBooks(books: ShelfBook[], sort: Sort, lang: string) {
  if (sort === "recent") return books.toReversed();
  const byAuthor = (a: ShelfBook, b: ShelfBook) =>
    sort === "author" ? (a.author || "").localeCompare(b.author || "", lang) : 0;
  return books.toSorted((a, b) => byAuthor(a, b) || a.title.localeCompare(b.title, lang));
}
