// Lo que se puede hacer con una lectura desde cualquier pantalla: registrarla, editarla, abandonarla, borrarla o volver a empezar.
import type { Book, Reading } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookOf, readingsOf } from "../lib/books.ts";
import { today } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { BookSearchDialog } from "./BookSearchDialog.tsx";
import { ReadingDialog, type ReadingOptions } from "./ReadingDialog.tsx";

export function useReadingActions() {
  const { readings, openModal, closeModal, loadOwn, refresh, toast } = useApp();

  // Sin libro, primero pregunta cuál es.
  const register = (book?: Book, options: ReadingOptions = {}) =>
    openModal(
      book ? (
        <ReadingDialog book={book} {...options} />
      ) : (
        <BookSearchDialog label={tr("¿Qué libro es?")} onPick={(b) => register(b, options)} />
      ),
    );

  // Empieza de cero un libro abandonado. Devuelve si se pudo.
  const restart = async (r: Reading) => {
    try {
      await api("/api/readings", {
        method: "POST",
        body: {
          book: bookOf(r),
          startedAt: today(),
          finishedAt: "",
          format: r.format,
          medium: r.medium,
          reread: readingsOf(readings, r.bookId).some((x) => x.finishedAt),
        },
      });
      await loadOwn();
      toast(tr("¡A leer! Empezás de cero, desde hoy"));
      return true;
    } catch (e) {
      toast(errorText(e));
      return false;
    }
  };

  const remove = async (r: Reading, after = refresh) => {
    if (!confirm(tr("¿Borrar esta lectura? También se borran sus me gusta y comentarios."))) return;
    try {
      await api("/api/readings/" + r.id, { method: "DELETE" });
      await loadOwn();
      closeModal();
      toast(tr("Lectura borrada"));
      after();
    } catch (e) {
      toast(errorText(e));
    }
  };

  return { register, restart, remove };
}
