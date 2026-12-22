// Muestra la ventana abierta con openModal(). Se cierra con la ×, tocando afuera o con Escape.
import { Fragment, useEffect } from "react";
import { useApp } from "../state/app.ts";

export function ModalHost() {
  const { modal, closeModal } = useApp();
  const open = !!modal?.open;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div
      className={"modal-backdrop" + (open ? " open" : "") + (modal?.replaces ? " swap" : "")}
      onClick={(e) => e.target === e.currentTarget && closeModal()}
    >
      <Fragment key={modal?.id}>{modal?.content}</Fragment>
    </div>
  );
}
