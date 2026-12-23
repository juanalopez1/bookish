// La ficha de un libro: puntuación, sinopsis, tu lectura, tu copia, tu diario y lo que dijo tu gente.
import { type ReactNode, useEffect, useState } from "react";
import type { Book, BookData, Reading } from "../../../shared/types.ts";
import { Avatar, PersonName } from "../components/Avatar.tsx";
import { BookJournal } from "../components/BookJournal.tsx";
import { Spoiler } from "../components/Comments.tsx";
import { CountUp } from "../components/CountUp.tsx";
import { Cover } from "../components/Cover.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { Icon } from "../components/Icon.tsx";
import { Quote } from "../components/PostCard.tsx";
import { LoveButton, Rating, StarPicker, Stars } from "../components/Stars.tsx";
import { Synopsis } from "../components/Synopsis.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookKey, fmtKind, isOpen, readingsOf } from "../lib/books.ts";
import { today, when } from "../lib/dates.ts";
import { loadWork, type Work } from "../lib/openLibrary.ts";
import { useApp, useMe } from "../state/app.ts";
import { NewListDialog } from "./ListDialogs.tsx";
import { useSaveQuote } from "./PostDialogs.tsx";
import { useReadingActions } from "./useReadingActions.tsx";

const NO_DATA: BookData = {
  quotes: [],
  avg: 0,
  count: 0,
  readers: 0,
  readingNow: 0,
  reviews: [],
  shelf: null,
  lists: [],
};
const loadBook = (key: string) => api<BookData>("/api/book?id=" + encodeURIComponent(key)).catch(() => NO_DATA);

export function BookSheet({ book: given, showLists = false }: { book: Book; showLists?: boolean }) {
  const key = bookKey(given),
    book = { key, title: given.title, author: given.author, cover: given.cover };
  const [data, setData] = useState<BookData | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  useEffect(() => {
    let closed = false;
    Promise.all([loadBook(key), loadWork(key)]).then(([d, w]) => {
      if (closed) return;
      setWork(w);
      setData(d);
    });
    return () => {
      closed = true;
    };
  }, [key]);
  return (
    <Dialog title={book.title || tr("Libro")} eyebrow={tr("FICHA DEL LIBRO")} wide>
      {data ? (
        <Sheet
          book={book}
          data={data}
          work={work}
          showLists={showLists}
          reload={async () => setData(await loadBook(key))}
        />
      ) : (
        <div className="quiet" style={{ padding: "30px 0" }}>
          {tr("Cargando ficha…")}
        </div>
      )}
    </Dialog>
  );
}

interface SheetProps {
  book: Book & { key: string };
  data: BookData;
  work: Work | null;
  showLists: boolean;
  reload: () => Promise<void>;
}
function Sheet({ book, data, work, showLists, reload }: SheetProps) {
  const app = useApp();
  const me = useMe();
  const { register, writeReview, restart, backToWishlist } = useReadingActions();
  const saveQuote = useSaveQuote();
  const [lists, setLists] = useState(showLists);

  // Una acción que cambia algo: al terminar, vuelve a cargar tus libros y la ficha.
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await app.loadOwn();
      await reload();
    } catch (e) {
      app.toast(errorText(e));
    }
  };
  // Los formularios se abren en lugar de la ficha: al guardar, se vuelve a ella.
  const backToSheet = () => app.openModal(<BookSheet book={book} showLists={lists} />);

  const key = book.key,
    mine = readingsOf(app.readings, key),
    open = mine.find(isOpen),
    done = mine.filter((r) => r.finishedAt),
    left = mine.find((r) => r.abandonedAt),
    last: Reading | undefined = done[0] || open; // la lectura que se puntúa
  const drafting = open || mine.find((r) => r.draft); // la lectura cuya reseña se está escribiendo
  const { shelf } = data,
    wish = shelf?.ownership === "wishlist",
    copy = shelf && !wish ? fmtKind(shelf) : "none",
    status = open ? "reading" : wish ? "wish" : done.length ? "read" : left ? "left" : "";

  const createReading = (body: object) =>
    api("/api/readings", { method: "POST", body: { book, format: "paper", medium: "own", ...body } });
  const updateReading = (id: string, body: object) => api("/api/readings/" + id, { method: "PATCH", body });
  const saveOnShelf = (ownership: string, physicalStatus: string, format?: string) => {
    const old = app.shelf.find((x) => x.id === key);
    return api("/api/shelf", {
      method: "POST",
      body: { book, ownership, physicalStatus, format, edition: old?.edition || "", location: old?.location || "" },
    });
  };
  const removeFromShelf = () => api("/api/shelf", { method: "DELETE", body: { id: key } });

  // ---- Puntuación: si todavía no registraste el libro, puntuarlo lo registra como leído hoy ----
  const rate = (rating: number) =>
    run(async () => {
      if (last) return updateReading(last.id, { rating });
      await createReading({ startedAt: "", finishedAt: today(), rating });
      app.toast(tr("Lectura registrada con tu puntuación"));
    });
  const love = (loved: boolean) =>
    run(async () => {
      if (last) return updateReading(last.id, { loved });
      await createReading({ startedAt: "", finishedAt: today(), loved });
      app.toast(tr("Lectura registrada con tu corazón"));
    });

  // ---- Mi lectura ----
  const setWish = async () => {
    if (wish) return run(removeFromShelf);
    if (mine.length) {
      if (await backToWishlist(open || mine[0])) await reload();
      return;
    }
    if (copy !== "none") return app.toast(tr("Ya lo tenés en tu estantería."));
    return run(() => saveOnShelf("wishlist", "unread"));
  };
  const setReading = async () => {
    if (open) return;
    if (mine[0]?.abandonedAt) {
      if (await restart(mine[0])) await reload();
      return;
    }
    if (done.length && !confirm(tr("Ya lo leíste. ¿Empezar una relectura?"))) return;
    return run(async () => {
      await createReading({ startedAt: today(), finishedAt: "", reread: done.length > 0 });
      app.toast(tr("¡A leer! Empezaste hoy"));
    });
  };
  const setRead = () =>
    register(book, { ...(open ? { finish: open } : { status: "finished" as const }), after: backToSheet });
  const setLeft = () =>
    register(book, {
      ...(open ? { leave: open } : mine[0]?.abandonedAt ? { edit: mine[0] } : { status: "left" as const }),
      after: backToSheet,
    });

  // ---- Mi copia ----
  const setCopy = (format: "none" | "paper" | "ebook" | "audio") => {
    if (format === "none") return copy === "none" ? undefined : run(removeFromShelf);
    return run(() =>
      saveOnShelf(
        format === "paper" && shelf?.ownership === "borrowed" ? "borrowed" : "owned",
        done.length || shelf?.physicalStatus === "read" ? "read" : "unread",
        format,
      ),
    );
  };
  const digital = copy === "ebook" || copy === "audio";
  const option = (on: boolean, label: string, action: () => void) => (
    <button type="button" className={on ? "on" : undefined} aria-pressed={on} onClick={action}>
      {label}
    </button>
  );
  const columns = (n: number) => ({ gridTemplateColumns: `repeat(${n},1fr)` });

  const myQuotes = data.quotes.filter((q) => q.userId === me.id),
    otherQuotes = data.quotes.filter((q) => q.userId !== me.id);

  return (
    <div className="bk-sheet">
      <SheetHead book={book} data={data} subjects={work?.subjects || []} />
      {work?.synopsis ? (
        <Synopsis bookKey={key} original={work.synopsis} />
      ) : (
        <p className="quiet" style={{ marginTop: 14 }}>
          {key.startsWith("/works/")
            ? tr("Todavía no hay sinopsis para este libro en Open Library.")
            : tr("Este libro se cargó a mano, así que no tiene sinopsis.")}
        </p>
      )}

      <div className="bk-block">
        <div className="bk-label">{tr("Mi lectura")}</div>
        <div className="seg-btns states" role="group" aria-label={tr("Estado de lectura")}>
          {option(status === "wish", tr("Quiero leerlo"), setWish)}
          {option(status === "reading", tr("Leyendo"), setReading)}
          {option(status === "read", tr("Leído"), setRead)}
          {option(status === "left", tr("Abandonado"), setLeft)}
        </div>
        {status === "left" && (
          <button className="button primary bk-restart" onClick={setReading}>
            {tr("Empezar de nuevo")}
          </button>
        )}
      </div>

      <div className="bk-block">
        <div className="bk-label">{tr("Mi copia")}</div>
        <div className="seg-btns" style={columns(3)} role="group" aria-label={tr("Formato de tu copia")}>
          {option(copy === "none", tr("No la tengo"), () => setCopy("none"))}
          {option(copy === "paper", tr("Papel"), () => setCopy("paper"))}
          {option(digital, tr("Digital"), () => setCopy(copy === "audio" ? "audio" : "ebook"))}
        </div>
        {digital && (
          <div
            className="seg-btns"
            style={{ ...columns(2), marginTop: 6 }}
            role="group"
            aria-label={tr("Tipo de digital")}
          >
            {option(copy === "ebook", tr("Ebook"), () => setCopy("ebook"))}
            {option(copy === "audio", tr("Audiolibro"), () => setCopy("audio"))}
          </div>
        )}
        {copy === "paper" && (
          <label className="chk">
            <input
              type="checkbox"
              checked={shelf!.ownership === "borrowed"}
              onChange={(e) => {
                const ownership = e.target.checked ? "borrowed" : "owned";
                run(() => saveOnShelf(ownership, shelf!.physicalStatus || "unread"));
              }}
            />{" "}
            {tr("Me lo prestaron")}
          </label>
        )}
      </div>

      <div className="bk-tools">
        <button className="button" onClick={() => setLists(!lists)}>
          <Icon name="list" /> {tr("Agregar a lista")}
        </button>
        <button className="button" onClick={() => saveQuote(book, backToSheet)}>
          <Icon name="quote" /> {tr("Guardar una frase")}
        </button>
        {drafting && (
          <button className="button" onClick={() => writeReview(drafting, backToSheet)}>
            <Icon name="pencil" /> {drafting.draft ? tr("Seguir reseña") : tr("Empezar reseña")}
          </button>
        )}
      </div>
      {lists && (
        <div className="bk-lists">
          {data.lists.length ? (
            data.lists.map((l) => (
              <button
                className={"chip-btn" + (l.has ? " on" : "")}
                key={l.id}
                onClick={() => run(() => api(`/api/lists/${l.id}/books`, { method: "POST", body: { book } }))}
              >
                {l.has ? "✓" : "＋"} {l.title}
              </button>
            ))
          ) : (
            <span className="quiet">{tr("Todavía no tenés listas.")}</span>
          )}
          <button className="chip-btn" onClick={() => app.openModal(<NewListDialog />)}>
            {tr("＋ Nueva lista")}
          </button>
        </div>
      )}

      {/* Un libro abandonado no se puntúa. */}
      {(last || !left) && (
        <div className="field">
          <label>{tr("Tu puntuación")}</label>
          <div className="rate-row">
            <StarPicker value={last?.rating || 0} onPick={rate} />
            <LoveButton loved={!!last?.loved} onToggle={love} />
          </div>
        </div>
      )}

      <BookJournal
        readings={mine}
        quotes={myQuotes}
        onBack={backToSheet}
        onDeleteQuote={(id) => run(() => api("/api/posts/" + id, { method: "DELETE" }))}
      />
      {otherQuotes.length > 0 && (
        <>
          <h3 className="bk-section">{tr("Frases de otros lectores")}</h3>
          {otherQuotes.map((q) => (
            <article className="bk-review" key={q.id}>
              <Avatar user={q.user} />
              <div>
                <PersonName user={q.user} /> <small className="quiet">{q.page && tr("pág. {n}", { n: q.page })}</small>
                <Quote post={q} />
              </div>
            </article>
          ))}
        </>
      )}
      <h3 className="bk-section">{tr("Reseñas")}</h3>
      {data.reviews.length ? (
        data.reviews.map((r) => <Review key={r.id} reading={r} />)
      ) : (
        <p className="quiet">{tr("Todavía no hay reseñas de este libro.")}</p>
      )}
    </div>
  );
}

function SheetHead({ book, data, subjects }: { book: Book; data: BookData; subjects: string[] }) {
  return (
    <div className="bk-head">
      <Cover book={{ ...book, title: book.title || tr("Libro") }} />
      <div>
        <h1>{book.title}</h1>
        <div className="bk-author">{book.author || tr("Autoría desconocida")}</div>
        <div
          className="big-rating tip"
          tabIndex={0}
          data-tip={tr("Promedio calculado solo con las puntuaciones de Bookish. No incluye otras plataformas.")}
        >
          {data.count ? (
            <>
              <CountUp value={+data.avg.toFixed(2)} decimals={1} />
              <div>
                <Stars value={Math.round(data.avg * 2) / 2} />
                <small>
                  {tr(data.count === 1 ? "{n} puntuación en Bookish ⓘ" : "{n} puntuaciones en Bookish ⓘ", {
                    n: data.count,
                  })}
                </small>
              </div>
            </>
          ) : (
            <small>{tr("Todavía sin puntuaciones en Bookish ⓘ")}</small>
          )}
        </div>
        <small className="quiet">
          {tr(data.readers === 1 ? "{n} persona lo leyó" : "{n} personas lo leyeron", { n: data.readers })} ·{" "}
          {tr("{n} leyéndolo ahora", { n: data.readingNow })}
        </small>
        {subjects.length > 0 && (
          <div className="chips">
            {subjects.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Review({ reading: r }: { reading: Reading }) {
  const me = useMe();
  let text: ReactNode = <p>{r.review}</p>;
  if (r.spoilers && r.userId !== me.id)
    text = (
      <Spoiler summary={tr("Reseña con spoilers · tocá para verla")}>
        <div>{r.review}</div>
      </Spoiler>
    );
  return (
    <article className="bk-review">
      <Avatar user={r.user} />
      <div>
        <div>
          <PersonName user={r.user} /> <Rating rating={r.rating} loved={r.loved} />{" "}
          <small className="quiet">{when(r.finishedAt || r.createdAt)}</small>
        </div>
        {text}
      </div>
    </article>
  );
}
