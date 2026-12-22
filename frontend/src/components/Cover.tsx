// La tapa de un libro. Si no hay imagen, o no carga, muestra el título. Con "link", al tocarla se abre la ficha.
import { useState } from "react";
import type { Book } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";

export function Cover({ book, link = false }: { book: Book; link?: boolean }) {
  const { openBook } = useApp();
  const [broken, setBroken] = useState("");
  const open = link ? () => openBook(book) : undefined,
    cls = link ? " open-book" : "";
  if (!book.cover || broken === book.cover)
    return (
      <div className={"book-cover cover-placeholder" + cls} onClick={open}>
        {book.title}
      </div>
    );
  return (
    <img
      className={"book-cover" + cls}
      loading="lazy"
      src={book.cover}
      alt={tr("Tapa de {title}", { title: book.title })}
      onError={() => setBroken(book.cover!)}
      onClick={open}
    />
  );
}

export function BookTitle({ book }: { book: Book }) {
  const { openBook } = useApp();
  return (
    <strong className="open-book" onClick={() => openBook(book)}>
      {book.title}
    </strong>
  );
}
