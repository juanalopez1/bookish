// Resultados de Open Library, con sus tapas en fila.
import type { ReactNode } from "react";
import type { Book } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { searchBooks } from "../lib/openLibrary.ts";
import { Cover } from "./Cover.tsx";
import { PlusMark } from "./PlusButton.tsx";

export type Results = Book[] | "searching" | "failed" | null;

// Busca y va avisando en qué está. isCurrent evita mostrar una búsqueda vieja que llegó tarde.
export async function runSearch(q: string, limit: number, show: (r: Results) => void, isCurrent = () => true) {
  show("searching");
  try {
    const books = await searchBooks(q, limit);
    if (isCurrent()) show(books);
  } catch {
    if (isCurrent()) show("failed");
  }
}

export function BookResults({
  results,
  searching = tr("Buscando…"),
  onPick,
}: {
  results: Results;
  searching?: string;
  onPick: (book: Book) => void;
}): ReactNode {
  if (!results) return null;
  if (results === "searching") return <small>{searching}</small>;
  if (results === "failed") return <small>{tr("No pudimos conectar con Open Library.")}</small>;
  if (!results.length) return <small>{tr("No encontramos títulos.")}</small>;
  return results.map((b) => (
    <div className="search-result" key={b.key} onClick={() => onPick(b)}>
      <Cover book={b} />
      <strong>{b.title}</strong>
      <small>{b.author}</small>
    </div>
  ));
}

// Un resultado con tilde, para sumar y sacar libros de una lista o de los favoritos.
export function TickResult({
  book,
  on,
  onText,
  offText,
  onClick,
}: {
  book: Book;
  on: boolean;
  onText: string;
  offText: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={"search-result lb-res" + (on ? " added" : "")} aria-pressed={on} onClick={onClick}>
      <Cover book={book} />
      <strong>{book.title}</strong>
      <small>{book.author}</small>
      <span className="lb-tick" title={on ? undefined : offText}>
        {on ? (
          onText
        ) : (
          <>
            <PlusMark />
            <span className="sr-only">{offText}</span>
          </>
        )}
      </span>
    </button>
  );
}
