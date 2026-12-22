// Editar un libro de tu biblioteca o de la wishlist: dónde va, formato y si lo leíste.
import { useState } from "react";
import type { ShelfBook } from "../../../shared/types.ts";
import { Dialog, DialogActions, DialogBook, DialogForm } from "../components/Dialog.tsx";
import { CopyFormatPicker, formatOf, ownershipOf } from "../components/Segmented.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { fmtKind } from "../lib/books.ts";
import { useApp } from "../state/app.ts";

export function ShelfBookDialog({ book: b }: { book: ShelfBook }) {
  const { loadOwn, refresh, closeModal, toast } = useApp();
  const [toWish, setToWish] = useState(b.ownership === "wishlist");
  const [status, setStatus] = useState(b.physicalStatus === "read" ? "read" : "unread");
  const [copy, setCopy] = useState({
    digital: fmtKind(b) !== "paper",
    audio: fmtKind(b) === "audio",
    borrowed: b.ownership === "borrowed",
  });
  const save = async () => {
    await api("/api/shelf", {
      method: "POST",
      body: {
        book: { id: b.id, title: b.title, author: b.author, cover: b.cover },
        ownership: toWish ? "wishlist" : ownershipOf(copy),
        physicalStatus: toWish ? "unread" : status,
        format: toWish ? "paper" : formatOf(copy),
        edition: "",
        location: "",
      },
    });
    await loadOwn();
    toast(tr("Biblioteca actualizada"));
    refresh();
  };
  const remove = async () => {
    try {
      await api("/api/shelf", { method: "DELETE", body: { id: b.id } });
      await loadOwn();
      closeModal();
      toast(tr("Quitado de tu biblioteca"));
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <Dialog title={tr("Editar libro")} eyebrow={tr("TU COLECCIÓN")}>
      <DialogBook book={b} />
      <DialogForm onSubmit={save}>
        <div className="field">
          <label htmlFor="e-list">{tr("Dónde va")}</label>
          <select id="e-list" value={toWish ? "wish" : "mine"} onChange={(e) => setToWish(e.target.value === "wish")}>
            <option value="mine">{tr("Mi biblioteca")}</option>
            <option value="wish">{tr("Wishlist")}</option>
          </select>
        </div>
        {!toWish && (
          <div>
            <CopyFormatPicker value={copy} onChange={setCopy} withLabels />
            <div className="field">
              <label htmlFor="e-status">{tr("Estado")}</label>
              <select id="e-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="unread">{tr("Sin leer")}</option>
                <option value="read">{tr("Leído")}</option>
              </select>
            </div>
          </div>
        )}
        <DialogActions
          submit={tr("Guardar")}
          start={
            <button type="button" className="button danger" onClick={remove}>
              {tr("Quitar")}
            </button>
          }
        />
      </DialogForm>
    </Dialog>
  );
}
