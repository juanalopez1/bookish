// Open Library: el catálogo abierto de donde salen los libros, las tapas y las sinopsis.
import type { Book } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
}
export async function searchBooks(q: string, limit: number): Promise<Book[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=${limit}&fields=key,title,author_name,cover_i`;
  const { docs = [] }: { docs?: OpenLibraryDoc[] } = await fetch(url).then((r) => r.json());
  return docs.map((x) => ({
    key: x.key,
    title: x.title || tr("Sin título"),
    author: (x.author_name || []).slice(0, 2).join(", "),
    cover: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg` : "",
  }));
}

// Lo que la ficha muestra de un libro además de lo que hay en Bookish.
export interface Work {
  synopsis: string;
  subjects: string[];
}
interface OpenLibraryWork {
  description?: string | { value?: string };
  subjects?: string[];
}
export async function loadWork(key: string): Promise<Work | null> {
  if (!key.startsWith("/works/")) return null; // cargado a mano: no está en el catálogo
  const data: OpenLibraryWork | null = await fetch("https://openlibrary.org" + key + ".json")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (!data) return null;
  const text = typeof data.description === "string" ? data.description : data.description?.value || "";
  return { synopsis: cleanSynopsis(text), subjects: (data.subjects || []).slice(0, 6) };
}
// Saca los enlaces y las notas que Open Library deja mezclados con el texto.
const cleanSynopsis = (text: string) =>
  text
    .split(/\r?\n-{3,}/)[0]
    .replace(/\[([^\]]+)\]\[\d+\]/g, "$1")
    .replace(/\(\[source\][^)]*\)/gi, "")
    .trim();
