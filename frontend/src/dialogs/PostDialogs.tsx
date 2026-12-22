// Guardar una frase, editar una publicación y repostear.
import type { Book, Post } from "../../../shared/types.ts";
import { Cover } from "../components/Cover.tsx";
import { Dialog, DialogActions, DialogBook, DialogForm } from "../components/Dialog.tsx";
import { PostCard } from "../components/PostCard.tsx";
import { tr } from "../i18n/index.tsx";
import { api } from "../lib/api.ts";
import { bookKey, bookOf, isOpen } from "../lib/books.ts";
import { useApp } from "../state/app.ts";
import { BookSearchDialog } from "./BookSearchDialog.tsx";

// Abre el formulario para guardar una frase. Sin libro, usa el que estás leyendo o pregunta cuál es.
export function useSaveQuote() {
  const { readings, openModal } = useApp();
  return function saveQuote(book?: Book, after?: () => void) {
    const reading = readings.filter(isOpen);
    if (!book && reading.length === 1) book = bookOf(reading[0]);
    const search = () =>
      openModal(<BookSearchDialog label={tr("¿De qué libro es la frase?")} onPick={(b) => saveQuote(b, after)} />);
    if (book) openModal(<QuoteDialog book={book} after={after} />);
    else if (!reading.length) search();
    else
      openModal(
        <Dialog title={tr("¿De qué libro es la frase?")} eyebrow={tr("NUEVA FRASE")}>
          <div className="pick-list">
            {reading.map((r) => (
              <button type="button" className="g-item" key={r.id} onClick={() => saveQuote(bookOf(r), after)}>
                <Cover book={bookOf(r)} />
                <div>
                  <strong>{r.book.title}</strong>
                  <small>{r.book.author}</small>
                </div>
              </button>
            ))}
            <button type="button" className="g-item" onClick={search}>
              <div>
                <strong>{tr("Otro libro…")}</strong>
              </div>
            </button>
          </div>
        </Dialog>,
      );
  };
}

function QuoteDialog({ book, after }: { book: Book; after?: () => void }) {
  const { loadOwn, refresh, toast } = useApp();
  const save = async (data: FormData) => {
    const text = String(data.get("text")).trim();
    if (!text) throw Error(tr("Escribí la frase."));
    await api("/api/posts", {
      method: "POST",
      body: {
        kind: "quote",
        text,
        page: data.get("page"),
        spoilers: data.has("spoilers"),
        book: { key: bookKey(book), title: book.title, author: book.author, cover: book.cover },
      },
    });
    await loadOwn();
    toast(tr("Frase guardada en tu diario"));
    return after || refresh;
  };
  return (
    <Dialog title={tr("Guardar una frase")} eyebrow={tr("TU DIARIO DE LECTURA")}>
      <DialogBook book={book} />
      <DialogForm onSubmit={save}>
        <div className="field">
          <label htmlFor="q-text">{tr("La frase")}</label>
          <textarea
            id="q-text"
            name="text"
            required
            autoFocus
            maxLength={1600}
            placeholder={tr("La frase que te marcó…")}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") e.currentTarget.form?.requestSubmit();
            }}
          />
        </div>
        <PageAndSpoilers />
        <DialogActions submit={tr("Guardar frase")} />
      </DialogForm>
    </Dialog>
  );
}

function PageAndSpoilers({ post }: { post?: Post }) {
  return (
    <div className="form-row">
      <div className="field">
        <label htmlFor="q-page">{tr("Página (opcional)")}</label>
        <input
          id="q-page"
          name="page"
          inputMode="numeric"
          maxLength={6}
          placeholder={post ? undefined : tr("Ej. 120")}
          defaultValue={post?.page}
        />
      </div>
      <div className="field">
        <label>
          <input type="checkbox" name="spoilers" defaultChecked={post?.spoilers} /> {tr("Tiene spoilers")}
        </label>
      </div>
    </div>
  );
}

export function EditPostDialog({ post: p, after }: { post: Post; after?: () => void }) {
  const { loadOwn, refresh, toast } = useApp();
  const isQuote = p.kind === "quote";
  const save = async (data: FormData) => {
    const quote = isQuote ? { page: data.get("page"), spoilers: data.has("spoilers") } : {};
    await api("/api/posts/" + p.id, { method: "PATCH", body: { text: data.get("text"), ...quote } });
    await loadOwn();
    toast(tr("Publicación actualizada"));
    return after || refresh;
  };
  return (
    <Dialog
      title={p.kind === "repost" ? tr("Editar tu nota") : isQuote ? tr("Editar frase") : tr("Editar publicación")}
      eyebrow={tr("TU PUBLICACIÓN")}
    >
      <DialogForm onSubmit={save}>
        <div className="field">
          <label htmlFor="f-post">{tr("Texto")}</label>
          <textarea id="f-post" name="text" maxLength={1600} required={p.kind !== "repost"} defaultValue={p.text} />
        </div>
        {isQuote && <PageAndSpoilers post={p} />}
        <DialogActions submit={tr("Guardar")} />
      </DialogForm>
    </Dialog>
  );
}

export function RepostDialog({ post }: { post: Post }) {
  const { loadOwn, refresh, toast } = useApp();
  const save = async (data: FormData) => {
    // Repostear un reposteo comparte la publicación original.
    const originalPostId = post.kind === "repost" && post.original ? post.original.id : post.id;
    await api("/api/posts", { method: "POST", body: { kind: "repost", originalPostId, text: data.get("text") } });
    toast(tr("Reposteado en tu perfil ✨"));
    await loadOwn();
    return refresh;
  };
  return (
    <Dialog title={tr("Repostear")} eyebrow={tr("COMPARTIR CON TU GENTE")}>
      <div className="repost-preview">{post.original && <PostCard post={post.original} />}</div>
      <DialogForm onSubmit={save}>
        <div className="field">
          <label htmlFor="f-repost">{tr("Sumá un comentario (opcional)")}</label>
          <textarea id="f-repost" name="text" maxLength={1600} placeholder={tr("¿Qué te gustaría agregar?")} />
        </div>
        <DialogActions submit={tr("Repostear")} />
      </DialogForm>
    </Dialog>
  );
}
