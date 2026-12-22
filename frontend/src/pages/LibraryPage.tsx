// Mi biblioteca: los libros que tenés, con filtros, orden y dos vistas.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Format, ShelfBook } from "../../../shared/types.ts";
import { Empty, Heading } from "../components/Heading.tsx";
import { Icon } from "../components/Icon.tsx";
import { PlusButton } from "../components/PlusButton.tsx";
import { BooksTabs, ShelfCard, ShelfRow } from "../components/ShelfCards.tsx";
import { BookSearchDialog, type ShelfSpot } from "../dialogs/BookSearchDialog.tsx";
import { getLang, tr } from "../i18n/index.tsx";
import { booksCount, fmtKind, shelfStatus, type ShelfStatus } from "../lib/books.ts";
import { filterBooks, type Filters, NO_FILTERS, type Sort, sortBooks } from "../lib/libraryFilters.ts";
import { readPref, savePref } from "../lib/storage.ts";
import { useApp } from "../state/app.ts";

type View = "grid" | "list";
// El orden elegido dura hasta que se cierra la app; los filtros, hasta que salís de la página.
let lastSort: Sort = "recent";

// Un libro nuevo entra según lo que estás viendo: si filtraste audiolibros, se agrega como audiolibro.
function spotFor(f: Filters): ShelfSpot {
  const digital = f.scope === "digital",
    onlyAudio = f.formats.includes("audio") && !f.formats.includes("ebook");
  return {
    ownership: f.borrowed && !digital ? "borrowed" : "owned",
    physicalStatus: f.status === "read" ? "read" : "unread",
    format: digital ? (onlyAudio ? "audio" : "ebook") : "paper",
  };
}

export function LibraryPage() {
  const { shelf, readings, openModal } = useApp();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState(lastSort);
  const [view, setView] = useState<View>(readPref<View>("view", ["grid", "list"]));
  const searchBox = useRef<HTMLInputElement>(null);
  const f = filters,
    change = (some: Partial<Filters>) => setFilters({ ...f, ...some }),
    clear = () => setFilters({ ...NO_FILTERS, scope: f.scope });

  // La tecla "/" lleva al buscador.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
      e.preventDefault();
      searchBox.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const mine = shelf.filter((b) => b.ownership !== "wishlist"),
    books = sortBooks(filterBooks(mine, readings, f), sort, getLang()),
    count = (skip: keyof Filters, matches: (b: ShelfBook) => boolean) =>
      filterBooks(mine, readings, f, skip).filter(matches).length,
    filtering = f.query || f.status || f.borrowed || f.formats.length > 0;
  const add = () => openModal(<BookSearchDialog label={tr("Sumar a mis libros")} shelf={spotFor(f)} />);
  const changeView = (next: View) => {
    setView(next);
    savePref("view", next);
  };

  const scopeTab = (scope: Filters["scope"], label: string, matches: (b: ShelfBook) => boolean) => (
    <button
      className={"lib-tab" + (f.scope === scope ? " active" : "")}
      aria-pressed={f.scope === scope}
      onClick={() =>
        change({
          scope,
          formats: scope === "paper" ? [] : f.formats,
          borrowed: scope === "digital" ? false : f.borrowed,
        })
      }
    >
      {label} · {count("scope", matches)}
    </button>
  );
  const chip = (label: string, n: number, on: boolean, toggle: () => void) => (
    <button className={"shelf-tab" + (on ? " active" : "")} aria-pressed={on} onClick={toggle}>
      {label} · {n}
    </button>
  );
  const statusChip = (status: ShelfStatus, label: string) =>
    chip(
      label,
      count("status", (b) => shelfStatus(readings, b) === status),
      f.status === status,
      () => change({ status: f.status === status ? "" : status }),
    );
  const formatChip = (format: Format, label: string) =>
    chip(
      label,
      count("formats", (b) => fmtKind(b) === format),
      f.formats.includes(format),
      () =>
        change({
          formats: f.formats.includes(format) ? f.formats.filter((x) => x !== format) : [...f.formats, format],
        }),
    );
  const viewButton = (name: View, label: string, icon: ReactNode) => (
    <button aria-pressed={view === name} aria-label={label} onClick={() => changeView(name)}>
      {icon}
    </button>
  );

  return (
    <>
      <Heading kicker={tr("MIS LIBROS")} title={tr("Mi biblioteca")} />
      <BooksTabs page="shelf" />
      <div className="lib-bar">
        <label className="lib-search">
          <Icon name="search" />
          <span className="sr-only">{tr("Buscar en tu biblioteca")}</span>
          <input
            ref={searchBox}
            type="search"
            placeholder={tr("Buscar por título o autor")}
            value={f.query}
            onChange={(e) => change({ query: e.target.value })}
            autoComplete="off"
          />
        </label>
        <label className="lib-sort">
          <span className="sr-only">{tr("Ordenar")}</span>
          <select
            aria-label={tr("Ordenar")}
            value={sort}
            onChange={(e) => setSort((lastSort = e.target.value as Sort))}
          >
            <option value="recent">{tr("Más recientes")}</option>
            <option value="title">{tr("Título A–Z")}</option>
            <option value="author">{tr("Autor A–Z")}</option>
          </select>
        </label>
        <div className="lib-view" role="group" aria-label={tr("Vista")}>
          {viewButton("grid", tr("Cuadrícula"), <Icon name="grid" />)}
          {viewButton("list", tr("Lista"), <Icon name="rows" />)}
        </div>
      </div>
      <div className="lib-scope">
        <div className="lib-tabs" role="group" aria-label={tr("Dónde están")}>
          {scopeTab("all", tr("Todos"), () => true)}
          {scopeTab("paper", tr("Papel"), (b) => fmtKind(b) === "paper")}
          {scopeTab("digital", tr("Digital"), (b) => fmtKind(b) !== "paper")}
        </div>
      </div>
      <div className="lib-chips">
        {statusChip("read", tr("Leídos"))}
        {statusChip("unread", tr("Sin leer"))}
        {statusChip("left", tr("Abandonados"))}
        {f.scope !== "digital" &&
          chip(
            tr("Me lo prestaron"),
            count("borrowed", (b) => b.ownership === "borrowed"),
            f.borrowed,
            () => change({ borrowed: !f.borrowed }),
          )}
        {f.scope !== "paper" && formatChip("ebook", tr("Ebook"))}
        {f.scope !== "paper" && formatChip("audio", tr("Audiolibro"))}
        {filtering && (
          <button className="text-btn lib-clear" onClick={clear}>
            {tr("Limpiar filtros")}
          </button>
        )}
      </div>
      <div className="lib-summary" aria-live="polite">
        {books.length === mine.length
          ? booksCount(mine.length)
          : tr("{n} de {total} libros", { n: books.length, total: mine.length })}
      </div>
      <div className="lib-results">
        {books.length ? (
          view === "list" ? (
            <div className="lib-list">
              {books.map((b) => (
                <ShelfRow key={b.id} book={b} />
              ))}
            </div>
          ) : (
            <div className="book-grid">
              {books.map((b) => (
                <ShelfCard key={b.id} book={b} />
              ))}
              {!f.query && (
                <div className="shelf-add">
                  <PlusButton label={tr("Agregar libro")} onClick={add} />
                </div>
              )}
            </div>
          )
        ) : mine.length ? (
          <Empty
            emoji="▥"
            title={tr("No hay libros con esos filtros")}
            text={tr("Probá sacando algún filtro o cambiando la búsqueda.")}
          >
            <button className="button" onClick={clear}>
              {tr("Limpiar filtros")}
            </button>
          </Empty>
        ) : (
          <Empty emoji="▥" title={tr("Todavía no hay libros")} text={tr("Agregá los que tenés, en papel o digitales.")}>
            <button className="button primary" onClick={add}>
              {tr("Buscar libros")}
            </button>
          </Empty>
        )}
      </div>
    </>
  );
}
