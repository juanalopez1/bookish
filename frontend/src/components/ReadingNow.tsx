// Lo que estás leyendo ahora, con el lugar para guardar una frase rápido.
import type { FormEvent } from "react";
import type { Reading } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookOf, isOpen } from "../lib/books.ts";
import { fmtDay } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { BookTitle, Cover } from "./Cover.tsx";
import { SectionHeading } from "./Heading.tsx";
import { Icon } from "./Icon.tsx";
import { OpenReadingButtons } from "./ReadingCard.tsx";

export function ReadingNow({ withHeading }: { withHeading?: boolean }) {
  const { readings } = useApp();
  const open = readings.filter(isOpen);
  if (!open.length) return null;
  return (
    <>
      {withHeading && <SectionHeading title={tr("Leyendo ahora")} />}
      <div className="now-row">
        {open.map((r) => (
          <NowCard key={r.id} reading={r} />
        ))}
      </div>
    </>
  );
}

function NowCard({ reading: r }: { reading: Reading }) {
  const { posts, loadOwn, refresh, toast } = useApp();
  const book = { ...bookOf(r), title: r.book?.title || tr("Libro") },
    lastQuote = posts.find((p) => p.kind === "quote" && p.book?.key === r.bookId && p.page);
  const saveQuote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form),
      text = String(data.get("text")).trim();
    if (!text) return;
    try {
      await api("/api/posts", {
        method: "POST",
        body: { kind: "quote", text, page: data.get("page"), spoilers: data.has("spoilers"), book: bookOf(r) },
      });
      form.reset();
      await loadOwn();
      toast(tr("Frase guardada en tu diario"));
      refresh();
    } catch (err) {
      toast(errorText(err));
    }
  };
  return (
    <div className="now-card">
      <div className="now-top">
        <Cover book={book} link />
        <div className="now-info">
          <BookTitle book={book} />
          <small>{book.author}</small>
          <small>
            {tr("Desde el {date}", { date: fmtDay(r.startedAt || r.createdAt) })}
            {lastQuote && " · " + tr("última frase en la pág. {n}", { n: lastQuote.page! })}
          </small>
          <OpenReadingButtons reading={r} />
        </div>
      </div>
      <form className="quick-quote" onSubmit={saveQuote}>
        <input
          name="text"
          placeholder={tr("Guardar una frase…")}
          maxLength={1600}
          aria-label={tr("Frase de {title}", { title: book.title })}
        />
        <input
          name="page"
          className="qp"
          inputMode="numeric"
          maxLength={6}
          placeholder={tr("pág.")}
          aria-label={tr("Página")}
        />
        <label className="qs">
          <input type="checkbox" name="spoilers" /> {tr("spoiler")}
        </label>
        <button className="button primary small" aria-label={tr("Guardar frase")}>
          <Icon name="plus" />
        </button>
      </form>
    </div>
  );
}
