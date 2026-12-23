// El borrador de una reseña: se escribe de a poco, se guarda solo y lo ve solo quien lo escribe.
import { useEffect, useRef, useState } from "react";
import type { Reading } from "../../../shared/types.ts";
import { Dialog, DialogBook } from "../components/Dialog.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookOf, isOpen } from "../lib/books.ts";
import { useApp } from "../state/app.ts";
import { ReadingDialog } from "./ReadingDialog.tsx";

interface Content {
  draft: string;
  spoilers: boolean;
}
interface Props {
  reading: Reading;
  after?: () => void;
  unsaved?: Content; // lo que no se llegó a guardar la vez anterior
}

export function DraftDialog({ reading: r, after, unsaved }: Props) {
  const { openModal, closeModal, loadOwn, refresh, toast } = useApp();
  const stored = { draft: r.draft || "", spoilers: r.spoilers };
  const [content, setContent] = useState<Content>(unsaved || stored);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(content); // lo escrito
  const saved = useRef<Content>(stored); // lo que ya está guardado
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // los guardados van de a uno, en orden
  const changed = useRef(false);

  const write = (change: Partial<Content>) => {
    latest.current = { ...latest.current, ...change };
    setContent(latest.current);
  };
  const isSaved = () =>
    latest.current.draft === saved.current.draft && latest.current.spoilers === saved.current.spoilers;
  const inQueue = (job: () => Promise<void>) => {
    const result = queue.current.then(job);
    queue.current = result.catch(() => {});
    return result;
  };
  const send = async (body: object, now: Content) => {
    await api("/api/readings/" + r.id, { method: "PATCH", body });
    saved.current = now;
    changed.current = true;
  };
  const save = () =>
    inQueue(async () => {
      if (isSaved()) return;
      setStatus(tr("Guardando…"));
      try {
        await send(latest.current, latest.current);
        setStatus(tr("Guardado"));
      } catch (e) {
        setStatus(tr("No se pudo guardar"));
        throw e;
      }
    });

  // Guarda un segundo después de que dejás de escribir.
  useEffect(() => {
    if (isSaved()) return;
    const timer = setTimeout(() => save().catch(() => {}), 1000);
    return () => clearTimeout(timer);
  }, [content]);

  // Al cerrar, de cualquier forma, guarda lo que falte y actualiza la pantalla de atrás.
  const leave = async () => {
    try {
      await save();
    } catch {
      const pending = latest.current;
      toast(tr("No se pudo guardar tu borrador."), {
        label: tr("Volver al borrador"),
        onClick: () => openModal(<DraftDialog reading={{ ...r, ...saved.current }} after={after} unsaved={pending} />),
      });
    }
    if (!changed.current) return;
    await loadOwn().catch(() => {});
    refresh();
  };
  useEffect(() => () => void leave(), []);

  // Los botones de abajo: si algo falla, la ventana queda abierta con lo escrito.
  const finish = async (action: () => Promise<void>, message?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      closeModal();
      if (message) toast(message);
      after?.();
    } catch (e) {
      toast(errorText(e));
      setBusy(false);
    }
  };
  const remove = () => {
    if (!confirm(tr("¿Borrar este borrador? No se puede recuperar."))) return;
    void finish(() => {
      write({ draft: "", spoilers: false });
      return save();
    }, tr("Borrador borrado"));
  };
  // Las reseñas se publican con el libro terminado: si todavía lo estás leyendo, primero pasa por "Terminé de leer".
  const finishAndPublish = async () => {
    setBusy(true);
    try {
      await save();
      openModal(<ReadingDialog book={bookOf(r)} finish={{ ...r, ...saved.current }} publish after={after} />);
    } catch (e) {
      toast(errorText(e));
      setBusy(false);
    }
  };
  const publish = () => {
    if (busy) return;
    const { draft: review, spoilers } = latest.current;
    if (!review.trim()) return toast(tr("Escribí algo antes de publicar."));
    if (isOpen(r)) return void finishAndPublish();
    void finish(
      () =>
        inQueue(async () => {
          await send({ review, draft: "", spoilers }, { draft: "", spoilers });
          latest.current = saved.current; // ya no queda nada por guardar en el borrador
        }),
      tr("Reseña publicada"),
    );
  };

  return (
    <Dialog title={tr("Tu reseña")} eyebrow={tr("TU BORRADOR")}>
      <DialogBook book={bookOf(r)} />
      <div className="draft-dialog">
        <p className="hint">
          {isOpen(r)
            ? tr("Se guarda solo y lo ves solo vos. Publicar también marca el libro como terminado.")
            : r.finishedAt
              ? tr("Se guarda solo y lo ves solo vos, hasta que lo publiques.")
              : tr("Se guarda solo y lo ves solo vos.")}
        </p>
        <div className="field">
          <textarea
            aria-label={tr("Tu reseña")}
            maxLength={3000}
            placeholder={tr("Lo que vas pensando mientras leés…")}
            value={content.draft}
            disabled={busy}
            onChange={(e) => write({ draft: e.target.value })}
          />
          <small className="quiet draft-status" role="status">
            {status}
          </small>
        </div>
        <div className="field">
          <label>
            <input
              type="checkbox"
              checked={content.spoilers}
              disabled={busy}
              onChange={(e) => write({ spoilers: e.target.checked })}
            />{" "}
            {tr("Esta reseña contiene spoilers")}
          </label>
        </div>
        <div className="modal-actions">
          {content.draft && (
            <button type="button" className="button danger" disabled={busy} onClick={remove}>
              {tr("Borrar")}
            </button>
          )}
          <button
            type="button"
            className={"button" + (r.abandonedAt ? " primary" : "")}
            disabled={busy}
            onClick={() => finish(save)}
          >
            {tr("Dejar en borrador")}
          </button>
          {!r.abandonedAt && (
            <button type="button" className="button primary" disabled={busy} onClick={publish}>
              {tr("Publicar")}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
