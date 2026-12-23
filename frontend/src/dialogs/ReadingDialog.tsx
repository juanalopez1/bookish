// El formulario del diario: registrar una lectura, terminarla, abandonarla o editarla.
import { type ReactNode, useRef, useState } from "react";
import type { Book, Reading } from "../../../shared/types.ts";
import { CloseButton, Dialog, DialogBook, DialogForm } from "../components/Dialog.tsx";
import { Cover } from "../components/Cover.tsx";
import { Segmented } from "../components/Segmented.tsx";
import { LoveButton, StarPicker } from "../components/Stars.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookKey, canRestart, isOpen, readingsOf } from "../lib/books.ts";
import { fmtDay, readingSpan, today } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { useReadingActions } from "./useReadingActions.tsx";

type Status = "reading" | "finished" | "left";
export interface ReadingOptions {
  finish?: Reading; // la lectura que se termina
  leave?: Reading; // la que se abandona
  edit?: Reading; // la que se corrige
  publish?: boolean; // al terminar, deja marcado "Publicarla" aunque la reseña sea un borrador
  status?: Status; // en una lectura nueva, la opción marcada al abrir
  after?: () => void; // qué hacer al terminar, como volver a la ficha del libro
}

export function ReadingDialog({
  book,
  finish,
  leave,
  edit,
  publish: publishNow,
  status: initial,
  after,
}: ReadingOptions & { book: Book }) {
  const { readings, posts, openModal, closeModal, loadOwn, refresh, toast } = useApp();
  const { remove } = useReadingActions();
  const key = bookKey(book);
  // Si ya lo estás leyendo, se cierra esa lectura en vez de sumar otra.
  const [current] = useState(() => (finish || leave || edit ? undefined : readingsOf(readings, key).find(isOpen)));
  const r = finish || leave || edit || current,
    again = !r && readingsOf(readings, key).some((x) => x.finishedAt),
    lastPage = posts.find((p) => p.kind === "quote" && p.book?.key === key && p.page)?.page;
  const [status, setStatus] = useState<Status>(
    finish || edit?.finishedAt
      ? "finished"
      : leave || edit?.abandonedAt
        ? "left"
        : edit
          ? "reading"
          : current
            ? initial === "left"
              ? "left"
              : "finished"
            : initial || "reading",
  );
  const [start, setStart] = useState(r ? r.startedAt : status === "reading" ? today() : "");
  const [startTouched, setStartTouched] = useState(!!r);
  const [rating, setRating] = useState(r?.rating || 0);
  const [loved, setLoved] = useState(!!r?.loved);
  // Si venías escribiendo un borrador, sigue sin publicarse hasta que elijas lo contrario.
  const [publish, setPublish] = useState(publishNow || !r?.draft);
  const reviewBox = useRef<HTMLTextAreaElement>(null);
  const next = after || refresh;

  const changeStatus = (value: Status) => {
    setStatus(value);
    if (!startTouched) setStart(value === "reading" ? today() : "");
  };

  const save = async (data: FormData) => {
    const text = (name: string) => String(data.get(name) || ""),
      finished = status === "finished",
      left = status === "left",
      startedAt = start || (status === "reading" ? today() : ""),
      finishedAt = finished ? text("finishedAt") || today() : "",
      abandonedAt = left ? text("abandonedAt") || today() : "";
    if (left && startedAt && abandonedAt < startedAt)
      throw Error(tr("La fecha en que lo dejaste no puede ser anterior a la de inicio."));
    if (finished && startedAt && finishedAt < startedAt)
      throw Error(tr("La fecha de fin no puede ser anterior a la de inicio."));
    const body = {
      startedAt,
      finishedAt,
      abandonedAt,
      abandonedPage: left ? text("abandonedPage") : "",
      abandonedReason: left ? text("abandonedReason") : "",
      format: text("format"),
      medium: text("medium"),
      rating: finished ? rating : r?.rating || 0,
      review: finished ? (publish ? text("review") : "") : r?.review || "",
      draft: finished ? (publish ? "" : text("review")) : undefined, // si no lo terminaste, el borrador queda como está
      spoilers: finished ? data.has("spoilers") : !!r?.spoilers,
      reread: finished ? data.has("reread") : !!r?.reread,
      loved: finished ? loved : !!r?.loved,
    };
    const { reading } = r
      ? await api<{ reading: Reading }>("/api/readings/" + r.id, { method: "PATCH", body })
      : await api<{ reading: Reading }>("/api/readings", {
          method: "POST",
          body: { book: { key, title: book.title, author: book.author || "", cover: book.cover || "" }, ...body },
        });
    await loadOwn();
    if (finished && !edit && readingSpan(reading.startedAt, reading.finishedAt)) {
      refresh();
      return () => openModal(<FinishedDialog reading={reading} after={after} />);
    }
    toast(
      edit
        ? tr("Lectura actualizada")
        : finished
          ? tr("¡Lectura registrada!")
          : left
            ? tr("Listo, quedó como abandonado")
            : tr("¡A leer! Empezaste hoy"),
    );
    return next;
  };

  const undoLeft = async () => {
    try {
      await api("/api/readings/" + r!.id, { method: "PATCH", body: { abandonedAt: "" } });
      await loadOwn();
      closeModal();
      toast(tr("Volvió a “Leyendo ahora”"));
      next();
    } catch (e) {
      toast(errorText(e));
    }
  };

  // Los campos de cada estado quedan armados aunque no se vean, así cambiar de opción no borra lo escrito.
  const only = (when: Status, content: ReactNode, className = "field") => (
    <div className={`${className} only-${when}${status === when ? "" : " hidden"}`}>{content}</div>
  );
  const optional = <small className="quiet">{tr("(opcional)")}</small>;
  const title = finish
    ? tr("Terminé de leer")
    : leave
      ? tr("Abandonar libro")
      : edit
        ? tr("Editar lectura")
        : tr("Registrar lectura");
  const submit = finish ? tr("Terminé") : leave ? tr("Abandonar") : edit ? tr("Guardar cambios") : tr("Guardar");

  return (
    <Dialog title={title} eyebrow={tr("TU DIARIO")}>
      <DialogBook book={book} />
      <DialogForm onSubmit={save}>
        {current && (
          <p className="hint">
            {tr("Ya lo estás leyendo, desde el {date}.", { date: fmtDay(current.startedAt || current.createdAt) })}
          </p>
        )}
        {(!r || current) && (
          <Segmented
            name="status"
            label={tr("Estado de la lectura")}
            value={status}
            onChange={changeStatus}
            options={[
              ...(current ? [] : [["reading", tr("Estoy leyéndolo")] as [Status, string]]),
              ["finished", tr("Ya lo terminé")],
              ["left", tr("Lo abandoné")],
            ]}
          />
        )}
        {only(
          "left",
          <>
            <label htmlFor="f-page">
              {tr("¿Hasta qué página llegaste?")} {optional}
            </label>
            <input
              id="f-page"
              name="abandonedPage"
              inputMode="numeric"
              maxLength={6}
              placeholder={tr("Ej. 120")}
              defaultValue={r?.abandonedPage}
            />
            {lastPage && (
              <p className="hint left-hint">{tr("Tu última frase guardada es de la pág. {n}.", { n: lastPage })}</p>
            )}
          </>,
        )}
        {only(
          "left",
          <>
            <label htmlFor="f-why">
              {tr("¿Por qué lo dejaste?")} {optional}
            </label>
            <textarea
              id="f-why"
              name="abandonedReason"
              maxLength={1000}
              placeholder={tr("No era el momento, no me enganchó…")}
              defaultValue={r?.abandonedReason}
            />
          </>,
        )}
        {only(
          "finished",
          <>
            <label>
              {tr("Tu puntuación · de 1 a 5")} <small className="quiet">{tr("(podés usar medias estrellas)")}</small>
            </label>
            <div className="rate-row">
              <StarPicker value={rating} onPick={setRating} />
              <LoveButton loved={loved} onToggle={setLoved} />
            </div>
          </>,
        )}
        {only(
          "finished",
          <>
            <label htmlFor="f-review">{tr("Tu reseña")}</label>
            <textarea
              id="f-review"
              ref={reviewBox}
              name="review"
              maxLength={3000}
              placeholder={tr("¿Qué te dejó esta lectura?")}
              defaultValue={r?.review || r?.draft}
            />
            {r?.draft && (
              <button
                type="button"
                className="text-btn draft-clear"
                onClick={() => {
                  reviewBox.current!.value = "";
                  reviewBox.current!.focus();
                }}
              >
                {tr("Borrar y escribir de nuevo")}
              </button>
            )}
            <Segmented
              name="publish"
              label={tr("Qué hacer con la reseña")}
              value={publish ? "publish" : "draft"}
              onChange={(v) => setPublish(v === "publish")}
              options={[
                ["publish", tr("Publicarla")],
                ["draft", tr("Dejarla en borrador")],
              ]}
            />
            {!publish && <p className="hint draft-hint">{tr("El borrador lo ves solo vos.")}</p>}
          </>,
        )}
        {only(
          "finished",
          <label>
            <input type="checkbox" name="spoilers" defaultChecked={r?.spoilers} /> {tr("Esta reseña contiene spoilers")}
          </label>,
        )}
        {only(
          "finished",
          <label>
            <input type="checkbox" name="reread" defaultChecked={r ? r.reread : again} /> {tr("Es una relectura")}
          </label>,
        )}
        <details className="more">
          <summary>{tr("Fechas · hoy por defecto")}</summary>
          <div className="form-row">
            <div className="field">
              <label htmlFor="f-start">{tr("Empecé")}</label>
              <input
                id="f-start"
                type="date"
                max={today()}
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setStartTouched(true);
                }}
              />
            </div>
            {only(
              "finished",
              <>
                <label htmlFor="f-end">{tr("Terminé")}</label>
                <input id="f-end" name="finishedAt" type="date" max={today()} defaultValue={r?.finishedAt || today()} />
              </>,
            )}
            {only(
              "left",
              <>
                <label htmlFor="f-left">{tr("Lo dejé")}</label>
                <input
                  id="f-left"
                  name="abandonedAt"
                  type="date"
                  max={today()}
                  defaultValue={r?.abandonedAt || today()}
                />
              </>,
            )}
          </div>
          <p className={"hint only-finished" + (status === "finished" ? "" : " hidden")}>
            {tr(
              "Si no elegís nada, se guarda con la fecha de hoy. Si te olvidaste de marcarlo en su momento, cambiá el día en que lo terminaste.",
            )}
          </p>
        </details>
        <details className="more">
          <summary>{tr("Más detalles")}</summary>
          <div className="form-row">
            <div className="field">
              <label htmlFor="f-format">{tr("Formato")}</label>
              <select id="f-format" name="format" defaultValue={r?.format || "paper"}>
                <option value="paper">{tr("Papel")}</option>
                <option value="ebook">{tr("Ebook")}</option>
                <option value="audio">{tr("Audiolibro")}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-medium">{tr("¿De dónde?")}</label>
              <select id="f-medium" name="medium" defaultValue={r?.medium || "own"}>
                <option value="own">{tr("Lo tengo")}</option>
                <option value="borrowed">{tr("Me lo prestaron")}</option>
                <option value="library">{tr("Biblioteca")}</option>
                <option value="app">{tr("App / Kindle")}</option>
              </select>
            </div>
          </div>
        </details>
        <div className="modal-actions">
          {edit && (
            <button type="button" className="button danger" onClick={() => remove(edit, next)}>
              {tr("Borrar")}
            </button>
          )}
          {edit && canRestart(readings, edit) && (
            <button type="button" className="button" onClick={undoLeft}>
              {tr("No lo abandoné")}
            </button>
          )}
          <CloseButton>{tr("Cancelar")}</CloseButton>
          <button className="button primary">{submit}</button>
        </div>
      </DialogForm>
    </Dialog>
  );
}

// "¡Terminaste el libro!", con cuánto tardaste.
function FinishedDialog({ reading: r, after }: { reading: Reading; after?: () => void }) {
  const { closeModal } = useApp();
  const span = readingSpan(r.startedAt, r.finishedAt);
  return (
    <Dialog title={tr("¡Terminaste el libro!")} eyebrow={tr("TU DIARIO")}>
      <div className="done-card">
        <Cover book={r.book} />
        <div>
          <strong className="done-title">{r.book.title}</strong>
          <small>{r.book.author}</small>
          <span className="done-label">{span === tr("el mismo día") ? tr("Lo leíste") : tr("Lo leíste en")}</span>
          <b className="done-span">{span}</b>
          <small>{tr("Del {start} al {end}", { start: fmtDay(r.startedAt), end: fmtDay(r.finishedAt) })}</small>
        </div>
      </div>
      <div className="modal-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            closeModal();
            after?.();
          }}
        >
          {tr("Listo")}
        </button>
      </div>
    </Dialog>
  );
}
