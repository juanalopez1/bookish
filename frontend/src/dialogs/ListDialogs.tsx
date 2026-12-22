// Crear una lista, editarla y sumarle libros.
import { useEffect, useRef, useState } from "react";
import type { Book, BookList } from "../../../shared/types.ts";
import { type Results, runSearch, TickResult } from "../components/BookResults.tsx";
import { Dialog, DialogForm } from "../components/Dialog.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookKey } from "../lib/books.ts";
import { useApp } from "../state/app.ts";

const FULL_WIDTH = { width: "100%", marginTop: 6 };

function ListFields({ list }: { list?: BookList }) {
  return (
    <>
      <div className="field">
        <label htmlFor="list-title">{tr("Título")}</label>
        <input
          id="list-title"
          name="title"
          required
          maxLength={100}
          defaultValue={list?.title}
          placeholder={tr("Ej. libros para un día lluvioso")}
        />
      </div>
      <div className="field">
        <label htmlFor="list-description">{tr("Descripción")}</label>
        <textarea
          id="list-description"
          name="description"
          maxLength={500}
          placeholder={tr("¿Qué tienen en común estos libros?")}
          defaultValue={list?.description}
        />
      </div>
      <label className="check-row">
        <input type="checkbox" name="ranked" defaultChecked={list?.ranked} /> {tr("Numerar los libros (ranking)")}
      </label>
      <label className="check-row">
        <input type="checkbox" name="public" defaultChecked={list?.public !== false} />{" "}
        {tr("Lista pública: la puede ver cualquier persona")}
      </label>
    </>
  );
}
const fieldsOf = (data: FormData) => ({
  title: data.get("title"),
  description: data.get("description"),
  ranked: data.has("ranked"),
  public: data.has("public"),
});

export function NewListDialog() {
  const { openList, openModal, toast } = useApp();
  const create = async (data: FormData) => {
    const { list } = await api<{ list: BookList }>("/api/lists", {
      method: "POST",
      body: { ...fieldsOf(data), books: [] },
    });
    toast(tr("Lista creada"));
    // Abre la lista nueva y, enseguida, la ventana para sumarle libros.
    return async () => {
      await openList(list.id);
      setTimeout(() => openModal(<AddBooksDialog list={list} />), 350);
    };
  };
  return (
    <Dialog title={tr("Crear una lista")} eyebrow={tr("TUS COLECCIONES")}>
      <DialogForm onSubmit={create}>
        <ListFields />
        <button className="button primary" style={FULL_WIDTH}>
          {tr("Crear lista")}
        </button>
      </DialogForm>
    </Dialog>
  );
}

export function EditListDialog({ list }: { list: BookList }) {
  const { refresh, closeModal, openListTab, toast } = useApp();
  const save = async (data: FormData) => {
    await api("/api/lists/" + list.id, { method: "PATCH", body: fieldsOf(data) });
    toast(tr("Lista actualizada"));
    refresh();
  };
  const remove = async () => {
    if (!confirm(tr("¿Borrar esta lista? No se puede deshacer."))) return;
    try {
      await api("/api/lists/" + list.id, { method: "DELETE" });
      closeModal();
      toast(tr("Lista borrada"));
      openListTab("mine");
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <Dialog title={tr("Editar lista")} eyebrow={tr("TUS COLECCIONES")}>
      <DialogForm onSubmit={save}>
        <ListFields list={list} />
        <button className="button primary" style={FULL_WIDTH}>
          {tr("Guardar cambios")}
        </button>
        <button type="button" className="button danger-link" style={{ width: "100%", marginTop: 8 }} onClick={remove}>
          {tr("Borrar lista")}
        </button>
      </DialogForm>
    </Dialog>
  );
}

export function AddBooksDialog({ list }: { list: Pick<BookList, "id" | "title" | "books"> }) {
  const { refresh, toast } = useApp();
  const [inList, setInList] = useState(new Set(list.books?.map(bookKey)));
  const [results, setResults] = useState<Results>(null);
  const timer = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = setTimeout(() => input.current?.focus(), 80);
    return () => clearTimeout(focus);
  }, []);

  const onType = (text: string) => {
    clearTimeout(timer.current);
    const q = text.trim();
    if (q.length < 2) return;
    timer.current = window.setTimeout(() => runSearch(q, 10, setResults, () => input.current?.value.trim() === q), 350);
  };
  const toggle = async (book: Book) => {
    try {
      const { added } = await api<{ added: boolean }>("/api/lists/" + list.id + "/books", {
        method: "POST",
        body: { book },
      });
      setInList((last) => {
        const next = new Set(last);
        if (added) next.add(bookKey(book));
        else next.delete(bookKey(book));
        return next;
      });
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };
  const note = (text: string, className?: string) => <small className={className}>{text}</small>;
  return (
    <Dialog title={tr("Agregar libros")} eyebrow={list.title.toUpperCase()}>
      <div className="field">
        <input
          ref={input}
          type="search"
          placeholder={tr("Buscá un título o autoría")}
          autoComplete="off"
          onChange={(e) => onType(e.target.value)}
        />
      </div>
      <div className="lb-out">
        {!results
          ? note(tr("Escribí para buscar en Open Library."), "quiet")
          : results === "searching"
            ? note(tr("Buscando…"))
            : results === "failed"
              ? note(tr("No pudimos conectar con Open Library."))
              : results.length
                ? results.map((b) => (
                    <TickResult
                      key={bookKey(b)}
                      book={b}
                      on={inList.has(bookKey(b))}
                      onText={tr("✓ En la lista")}
                      offText={tr("＋ Agregar")}
                      onClick={() => toggle(b)}
                    />
                  ))
                : note(tr("No encontramos títulos."))}
      </div>
    </Dialog>
  );
}
