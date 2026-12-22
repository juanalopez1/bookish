// La barra de arriba: busca libros y personas a la vez, y tiene el botón "Agregar".
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Book, PublicProfile } from "../../../shared/types.ts";
import { Avatar } from "../components/Avatar.tsx";
import { Cover } from "../components/Cover.tsx";
import { Icon } from "../components/Icon.tsx";
import { tr } from "../i18n/index.tsx";
import { api } from "../lib/api.ts";
import { searchBooks } from "../lib/openLibrary.ts";
import { useApp } from "../state/app.ts";
import { AddMenu } from "./AddMenu.tsx";

interface Found {
  books: Book[] | null; // null: no se pudo conectar con Open Library
  people: PublicProfile[];
}

export function TopSearch() {
  const [found, setFound] = useState<Found | "searching" | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const turn = useRef(0);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const search = async (q: string) => {
    const mine = ++turn.current;
    setFound("searching");
    setOpen(true);
    const [books, people] = await Promise.all([
      searchBooks(q, 6).catch(() => null),
      api<{ users: PublicProfile[] }>("/api/users?q=" + encodeURIComponent(q)).then(
        (d) => d.users,
        () => [],
      ),
    ]);
    if (mine === turn.current) setFound({ books, people });
  };
  const onType = (text: string) => {
    clearTimeout(timer.current);
    const q = text.trim();
    if (q.length < 2) setOpen(false);
    else timer.current = window.setTimeout(() => search(q), 350); // espera a que dejes de escribir
  };

  return (
    <div className="topsearch" ref={box}>
      <input
        type="search"
        placeholder={tr("Buscar libros o personas…")}
        aria-label={tr("Buscar libros o personas")}
        autoComplete="off"
        onChange={(e) => onType(e.target.value)}
      />
      <div
        className={"search-drop" + (open ? " open" : "")}
        onClickCapture={(e) => (e.target as Element).closest(".g-item") && setOpen(false)}
      >
        {found === "searching" ? (
          <div className="quiet" style={{ padding: 12 }}>
            {tr("Buscando…")}
          </div>
        ) : (
          found && <FoundItems found={found} />
        )}
      </div>
      <AddMenu className="add-wrap" buttonClass="button primary add-btn">
        <Icon name="plus" /> {tr("Agregar")}
      </AddMenu>
    </div>
  );
}

function FoundItems({ found: { books, people } }: { found: Found }) {
  const { openBook, openProfile } = useApp();
  const note = (text: ReactNode) => (
    <div className="quiet" style={{ padding: "8px 10px" }}>
      {text}
    </div>
  );
  return (
    <>
      <div className="g-title">{tr("LIBROS")}</div>
      {!books
        ? note(tr("No pudimos conectar con Open Library."))
        : books.length
          ? books.map((b) => (
              <button className="g-item open-book" key={b.key} onClick={() => openBook(b)}>
                <Cover book={b} />
                <div>
                  <strong>{b.title}</strong>
                  <small>{b.author?.split(", ")[0]}</small>
                </div>
              </button>
            ))
          : note(tr("Sin resultados."))}
      <div className="g-title">{tr("PERSONAS")}</div>
      {people.length
        ? people.slice(0, 5).map((u) => (
            <button className="g-item open-profile" key={u.id} onClick={() => openProfile(u.username)}>
              <Avatar user={u} />
              <div>
                <strong>{u.displayName}</strong>
                <small>@{u.username}</small>
              </div>
            </button>
          ))
        : note(tr("Sin resultados."))}
    </>
  );
}
