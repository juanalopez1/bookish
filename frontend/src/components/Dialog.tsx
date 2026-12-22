// La ventana que se abre encima de la página. Se muestra con openModal(<UnDialogo />).
import { type FormEvent, type ReactNode, useState } from "react";
import type { Book } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { errorText } from "../lib/api.ts";
import { useApp } from "../state/app.ts";
import { Cover } from "./Cover.tsx";

export function Dialog({
  title,
  eyebrow,
  wide,
  children,
}: {
  title: string;
  eyebrow: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const { closeModal } = useApp();
  return (
    <section className={"modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-top">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h2>{title}</h2>
        </div>
        <button className="close" onClick={closeModal}>
          ×
        </button>
      </div>
      <div className="modal-content">{children}</div>
    </section>
  );
}

// Un formulario adentro de una ventana: si sale bien, la cierra; si no, avisa y no se pierde lo escrito.
// onSubmit puede devolver algo para hacer después de cerrar, como volver a la ficha del libro.
type AfterClose = (() => void) | void;
export function DialogForm({
  onSubmit,
  className,
  children,
}: {
  onSubmit: (data: FormData) => Promise<AfterClose>;
  className?: string;
  children: ReactNode;
}) {
  const { closeModal, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const after = await onSubmit(new FormData(e.currentTarget));
      closeModal();
      after?.();
    } catch (err) {
      toast(errorText(err));
      setBusy(false);
    }
  };
  return (
    <form className={className} onSubmit={submit}>
      {children}
    </form>
  );
}

// Los botones de abajo: "Cancelar" y el principal.
export function DialogActions({ submit, busy, start }: { submit: string; busy?: boolean; start?: ReactNode }) {
  return (
    <div className="modal-actions">
      {start}
      <CloseButton>{tr("Cancelar")}</CloseButton>
      <button className="button primary" disabled={busy}>
        {submit}
      </button>
    </div>
  );
}
export function CloseButton({ primary, children }: { primary?: boolean; children: ReactNode }) {
  const { closeModal } = useApp();
  return (
    <button type="button" className={"button" + (primary ? " primary" : "")} onClick={closeModal}>
      {children}
    </button>
  );
}

export function DialogBook({ book }: { book: Book }) {
  return (
    <div className="modal-book">
      <Cover book={book} />
      <div>
        <strong>{book.title}</strong>
        <small>{book.author}</small>
      </div>
    </div>
  );
}
