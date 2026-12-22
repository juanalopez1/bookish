// Una lista por dentro: sus libros, me gusta y comentarios. Si es tuya, también se ordena y se edita.
import { type FormEvent, useState } from "react";
import type { Book, BookList } from "../../../shared/types.ts";
import { Avatar, PersonName } from "../components/Avatar.tsx";
import { Cover } from "../components/Cover.tsx";
import { Empty } from "../components/Heading.tsx";
import { Icon } from "../components/Icon.tsx";
import { AddBooksDialog, EditListDialog } from "../dialogs/ListDialogs.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { booksCount } from "../lib/books.ts";
import { when, whenMid } from "../lib/dates.ts";
import { useApp, useMe } from "../state/app.ts";

const keyOf = (b: Book) => b.key || b.id || b.title;

export function ListPage({ list: l }: { list: BookList }) {
  const { goTo, refresh, openModal, openProfile, toast } = useApp();
  const [sorting, setSorting] = useState(false);
  const path = "/api/lists/" + l.id,
    editing = l.mine && sorting;
  // Hace el pedido y vuelve a cargar la lista.
  const run = async (method: string, url: string, body?: object) => {
    try {
      await api(url, { method, body });
      refresh();
      return true;
    } catch (e) {
      toast(errorText(e));
      return false;
    }
  };
  const move = (i: number, step: number) => {
    const order = l.books.map(keyOf);
    [order[i], order[i + step]] = [order[i + step], order[i]];
    return run("PATCH", path, { order });
  };
  const share = async () => {
    const url = location.origin + "/#lista-" + l.id;
    if (navigator.share) return navigator.share({ title: tr("Lista en Bookish"), url }).catch(() => {});
    try {
      await navigator.clipboard?.writeText(url);
      toast(tr("Link copiado"));
    } catch (e) {
      toast(errorText(e));
    }
  };
  const addBooks = () => openModal(<AddBooksDialog list={l} />);
  return (
    <>
      <button className="text-btn back-btn" onClick={() => goTo("lists")}>
        {tr("← Listas")}
      </button>
      <header className="list-head">
        <div className="eyebrow">
          {tr("LISTA")}
          {!l.public && " · " + tr("PRIVADA")}
          {l.ranked && " · " + tr("RANKING")}
        </div>
        <h1>{l.title}</h1>
        <div className="list-by">
          <span className="list-owner open-profile" onClick={() => openProfile(l.owner.username)}>
            <Avatar user={l.owner} />
            <strong>{l.owner.displayName}</strong>
          </span>
          <small>
            {booksCount(l.count)} · {tr("actualizada {when}", { when: whenMid(l.updatedAt) })}
          </small>
        </div>
        {l.description && <p className="list-desc">{l.description}</p>}
        <div className="list-actions">
          <button
            className={"chip-btn" + (l.liked ? " on" : "")}
            aria-pressed={l.liked}
            onClick={() => run("POST", path + "/like")}
          >
            <Icon name={l.liked ? "heartFill" : "heart"} /> {l.likes}
          </button>
          <button className="chip-btn" onClick={() => document.getElementById("list-comments")?.scrollIntoView()}>
            <Icon name="comment" /> {l.comments.length}
          </button>
          <button className="chip-btn" onClick={share}>
            {tr("Compartir")}
          </button>
          {l.mine && (
            <>
              <button className="chip-btn" onClick={addBooks}>
                <Icon name="plus" /> {tr("Agregar libros")}
              </button>
              <button className={"chip-btn" + (editing ? " on" : "")} onClick={() => setSorting(!sorting)}>
                {editing ? tr("Listo") : tr("Ordenar")}
              </button>
              <button className="chip-btn" onClick={() => openModal(<EditListDialog list={l} />)}>
                {tr("Editar")}
              </button>
            </>
          )}
        </div>
      </header>
      {l.books.length ? (
        <div className="list-books">
          {l.books.map((b, i) => (
            <div className="lb-item" key={keyOf(b)}>
              {l.ranked && <span className="lb-n">{i + 1}</span>}
              <Cover book={b} link={!editing} />
              <div className="lb-t">
                <strong>{b.title}</strong>
                <small>{b.author}</small>
              </div>
              {editing && (
                <div className="lb-ctl">
                  <button aria-label={tr("Subir")} disabled={i === 0} onClick={() => move(i, -1)}>
                    ↑
                  </button>
                  <button aria-label={tr("Bajar")} disabled={i === l.books.length - 1} onClick={() => move(i, 1)}>
                    ↓
                  </button>
                  <button
                    aria-label={tr("Quitar de la lista")}
                    onClick={() => run("POST", path + "/books", { book: b })}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          emoji="☷"
          title={tr("Esta lista está vacía")}
          text={l.mine ? tr("Agregá libros para empezar.") : tr("Todavía no tiene libros.")}
        >
          {l.mine && (
            <button className="button primary" onClick={addBooks}>
              {tr("＋ Agregar libros")}
            </button>
          )}
        </Empty>
      )}
      <ListComments list={l} run={run} />
    </>
  );
}

interface CommentsProps {
  list: BookList;
  run: (method: string, url: string, body?: object) => Promise<boolean>;
}
function ListComments({ list: l, run }: CommentsProps) {
  const me = useMe();
  const path = "/api/lists/" + l.id + "/comments";
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run("POST", path, { text: new FormData(form).get("text") })) form.reset();
  };
  return (
    <section className="list-comments" id="list-comments">
      <h2>{tr("Comentarios")}</h2>
      {l.comments.length ? (
        l.comments.map((c) => (
          <div className="lc" key={c.id}>
            <PersonName user={c.user} /> <small className="quiet">{when(c.createdAt)}</small>
            {(c.userId === me.id || l.mine) && (
              <button
                className="comment-del"
                aria-label={tr("Borrar comentario")}
                onClick={() => run("DELETE", path + "/" + c.id)}
              >
                ×
              </button>
            )}
            <p>{c.text}</p>
          </div>
        ))
      ) : (
        <div className="quiet">{tr("Todavía no hay comentarios.")}</div>
      )}
      <form onSubmit={submit}>
        <input
          name="text"
          maxLength={800}
          placeholder={tr("Escribí un comentario…")}
          aria-label={tr("Comentario")}
          required
        />
        <button className="button primary">{tr("Publicar")}</button>
      </form>
    </section>
  );
}
