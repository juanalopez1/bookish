// Elegir y ordenar tus 4 libros favoritos.
import { useMemo, useRef, useState } from "react";
import type { Book, Reading, ShelfBook } from "../../../shared/types.ts";
import { TickResult } from "../components/BookResults.tsx";
import { Cover } from "../components/Cover.tsx";
import { CloseButton, Dialog } from "../components/Dialog.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookKey, bookOf, norm } from "../lib/books.ts";
import { searchBooks } from "../lib/openLibrary.ts";
import { useApp } from "../state/app.ts";

export const FAVORITES_MAX = 4;

// Libros tuyos para sugerir: primero los leídos con mejor puntaje, después el resto de la biblioteca.
function ownBooks(readings: Reading[], shelf: ShelfBook[]) {
  const books = [
    ...readings
      .filter((r) => r.finishedAt)
      .toSorted((a, b) => (b.rating || 0) - (a.rating || 0))
      .map(bookOf),
    ...shelf
      .filter((b) => b.ownership !== "wishlist")
      .map((b): Book => ({ key: b.id, title: b.title, author: b.author, cover: b.cover })),
  ];
  // Un libro leído y también en la biblioteca aparece una sola vez.
  const unique = new Map<string, Book>();
  for (const b of books) if (b.key && !unique.has(b.key)) unique.set(b.key, b);
  return [...unique.values()];
}

export function FavoritesDialog({ favorites }: { favorites: Book[] }) {
  const { readings, shelf, closeModal, refresh, toast } = useApp();
  const [chosen, setChosen] = useState(favorites);
  const own = useMemo(() => ownBooks(readings, shelf), [readings, shelf]);
  const [results, setResults] = useState(own);
  const [note, setNote] = useState(own.length ? "" : tr("Escribí para buscar en Open Library."));
  const timer = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const onType = (text: string) => {
    clearTimeout(timer.current);
    const q = text.trim(),
      mine = q ? own.filter((b) => norm(b.title + " " + b.author).includes(norm(q))) : own;
    setResults(mine);
    setNote(q.length < 2 ? "" : tr("Buscando…"));
    if (q.length < 2) return;
    timer.current = window.setTimeout(async () => {
      const found = await searchBooks(q, 10).catch(() => null);
      if (input.current?.value.trim() !== q) return;
      const all = [...mine, ...(found || []).filter((b) => !mine.some((x) => x.key === b.key))];
      setResults(all);
      setNote(!found ? tr("No pudimos conectar con Open Library.") : all.length ? "" : tr("No encontramos títulos."));
    }, 350);
  };
  const isChosen = (b: Book) => chosen.some((x) => x.key === b.key);
  const toggle = (b: Book) => {
    if (isChosen(b)) setChosen(chosen.filter((x) => x.key !== b.key));
    else if (chosen.length >= FAVORITES_MAX) toast(tr("Ya elegiste 4. Quitá uno para cambiarlo."));
    else setChosen([...chosen, b]);
  };
  const move = (i: number, step: number) => {
    const next = [...chosen];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    setChosen(next);
  };
  const save = async () => {
    try {
      await api("/api/favorites", { method: "PUT", body: { books: chosen } });
      closeModal();
      toast(tr("Favoritos guardados"));
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };

  return (
    <Dialog title={tr("Tus 4 favoritos")} eyebrow={tr("TU PERFIL")}>
      <div className="fav-row fav-edit">
        {Array.from({ length: FAVORITES_MAX }, (_, i) => {
          const b = chosen[i];
          if (!b)
            return (
              <div className="fav-slot fav-empty" key={i} aria-label={tr("Lugar {n} libre", { n: i + 1 })}>
                {i + 1}
              </div>
            );
          return (
            <div className="fav-slot" key={bookKey(b)}>
              <Cover book={b} />
              <button
                type="button"
                className="fav-rm"
                aria-label={tr("Quitar {title}", { title: b.title })}
                onClick={() => toggle(b)}
              >
                ×
              </button>
              <div className="lb-ctl">
                <button
                  type="button"
                  aria-label={tr("Mover {title} a la izquierda", { title: b.title })}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={tr("Mover {title} a la derecha", { title: b.title })}
                  disabled={i === chosen.length - 1}
                  onClick={() => move(i, 1)}
                >
                  →
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="field">
        <label htmlFor="fav-q">{tr("Agregar un libro")}</label>
        <input
          id="fav-q"
          ref={input}
          type="search"
          placeholder={tr("Buscá un título o autoría")}
          autoComplete="off"
          onChange={(e) => onType(e.target.value)}
        />
      </div>
      <div className="lb-out fav-out">
        {results.map((b) => (
          <TickResult
            key={bookKey(b)}
            book={b}
            on={isChosen(b)}
            onText={tr("✓ Favorito")}
            offText={tr("＋ Elegir")}
            onClick={() => toggle(b)}
          />
        ))}
        {note && <small className="quiet">{note}</small>}
      </div>
      <div className="modal-actions">
        <CloseButton>{tr("Cancelar")}</CloseButton>
        <button type="button" className="button primary" onClick={save}>
          {tr("Guardar favoritos")}
        </button>
      </div>
    </Dialog>
  );
}
