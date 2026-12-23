// Lo que se puede hacer con una lectura desde cualquier pantalla: registrarla, editarla, abandonarla, escribir su reseña, borrarla, volver a empezar o devolverla a la wishlist.
import type { Book, Reading } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookOf, isOpen, readingsOf } from "../lib/books.ts";
import { today } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { BookSearchDialog } from "./BookSearchDialog.tsx";
import { DraftDialog } from "./DraftDialog.tsx";
import { ReadingDialog, type ReadingOptions } from "./ReadingDialog.tsx";

export function useReadingActions() {
  const { readings, shelf, openModal, closeModal, loadOwn, refresh, toast } = useApp();

  // Sin libro, primero pregunta cuál es.
  const register = (book?: Book, options: ReadingOptions = {}) =>
    openModal(
      book ? (
        <ReadingDialog book={book} {...options} />
      ) : (
        <BookSearchDialog label={tr("¿Qué libro es?")} onPick={(b) => register(b, options)} />
      ),
    );

  // El borrador de la reseña. after es qué hacer al cerrarlo, como volver a la ficha del libro.
  const writeReview = (reading: Reading, after?: () => void) =>
    openModal(<DraftDialog reading={reading} after={after} />);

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

  // Si lo estás leyendo, esa lectura se borra. Si lo terminaste o abandonaste, queda en el diario.
  // Pregunta solo si hay algo para perder. Devuelve si se pudo.
  const backToWishlist = async (r: Reading) => {
    const hasData =
      (r.startedAt && r.startedAt < today()) ||
      r.rating ||
      r.loved ||
      r.review ||
      r.draft ||
      r.likes ||
      r.comments.length;
    const warnings = [
      shelf.some((b) => b.id === r.bookId && b.ownership !== "wishlist") &&
        tr("Este libro sale de tu biblioteca y pasa a tu wishlist."),
      isOpen(r) &&
        hasData &&
        tr(
          "Se borran la fecha en que lo empezaste, tu puntuación, tu reseña, los me gusta y los comentarios. Tus frases quedan.",
        ),
    ].filter(Boolean);
    if (warnings.length && !confirm([tr("¿Pasar este libro a tu wishlist?"), ...warnings].join("\n\n"))) return false;
    try {
      await api(`/api/readings/${r.id}/to-wishlist`, { method: "POST" });
      await loadOwn();
      toast(tr("Volvió a tu wishlist"));
      refresh();
      return true;
    } catch (e) {
      toast(errorText(e));
      return false;
    }
  };

  return { register, writeReview, restart, remove, backToWishlist };
}
