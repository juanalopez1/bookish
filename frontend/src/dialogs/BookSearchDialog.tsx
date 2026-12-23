// Elegir un libro de Open Library, o cargarlo a mano si no aparece.
// Con onPick, lo que pase después lo decide quien abrió la ventana; con shelf, el libro va a la biblioteca o la wishlist.
import { useState } from "react";
import type { Book, Format, Ownership, PhysicalStatus } from "../../../shared/types.ts";
import { BookResults, type Results, runSearch } from "../components/BookResults.tsx";
import { CloseButton, Dialog } from "../components/Dialog.tsx";
import { CopyFormatPicker, formatOf, ownershipOf } from "../components/Segmented.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { bookKey, isOpen, readingsOf } from "../lib/books.ts";
import { useApp } from "../state/app.ts";

export interface ShelfSpot {
  ownership: Ownership;
  physicalStatus: PhysicalStatus;
  format: Format;
}
type Props =
  | { label: string; onPick: (book: Book) => void; shelf?: undefined }
  | { label: string; shelf: ShelfSpot; onPick?: undefined };

export function BookSearchDialog({ label, shelf, onPick }: Props) {
  const { readings, shelf: myBooks, openModal, closeModal, loadOwn, refresh, toast } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>(null);
  const [copy, setCopy] = useState({
    digital: !!shelf && shelf.format !== "paper",
    audio: shelf?.format === "audio",
    borrowed: shelf?.ownership === "borrowed",
  });
  const choosesFormat = shelf && shelf.ownership !== "wishlist";
  const search = () => query.trim() && runSearch(query.trim(), 10, setResults);

  const pick = async (book: Book) => {
    if (!shelf) {
      closeModal();
      onPick(book);
      return;
    }
    // A la wishlist no va un libro que ya tenés o que estás leyendo.
    if (shelf.ownership === "wishlist") {
      const key = bookKey(book);
      if (readingsOf(readings, key).some(isOpen)) return toast(tr("Ya lo estás leyendo."));
      if (myBooks.some((b) => b.id === key && b.ownership !== "wishlist"))
        return toast(tr("Ya lo tenés en tu estantería."));
    }
    const spot = choosesFormat ? { ...shelf, format: formatOf(copy), ownership: ownershipOf(copy) } : shelf;
    try {
      await api("/api/shelf", { method: "POST", body: { book, ...spot, edition: "", location: "" } });
      await loadOwn();
      closeModal();
      toast(spot.ownership === "wishlist" ? tr("A tu wishlist") : tr("Libro agregado a tu estantería"));
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };

  return (
    <Dialog title={label} eyebrow={tr("CATÁLOGO ABIERTO")}>
      <p style={{ fontSize: 11, color: "var(--muted)" }}>
        {tr("Buscamos en Open Library para que encuentres la ficha correcta.")}
      </p>
      {choosesFormat && (
        <div className="dest-format">
          <CopyFormatPicker value={copy} onChange={setCopy} />
        </div>
      )}
      <div className="search-bar">
        <input
          placeholder={tr("Título o autora…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        <button className="button primary" onClick={search}>
          {tr("Buscar")}
        </button>
      </div>
      <div className="results-row">
        <BookResults results={results} onPick={pick} />
      </div>
      <div className="field">
        <label>{tr("¿No aparece?")}</label>
        <button
          className="button"
          onClick={() =>
            openModal(<ManualBookDialog submit={onPick ? tr("Continuar") : tr("Guardar")} onSave={pick} />)
          }
        >
          {tr("Agregar título manualmente")}
        </button>
      </div>
    </Dialog>
  );
}

function ManualBookDialog({ submit, onSave }: { submit: string; onSave: (book: Book) => void }) {
  const { toast } = useApp();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const save = () => {
    if (!title.trim()) return toast(tr("El libro necesita título"));
    onSave({ key: title.toLowerCase().replace(/\W+/g, "-"), title: title.trim(), author: author.trim(), cover: "" });
  };
  return (
    <Dialog title={tr("Agregar un libro")} eyebrow={tr("TU ESTANTERÍA")}>
      <div className="modal-book">
        <div className="book-cover cover-placeholder">{tr("Tu libro")}</div>
        <div>
          <strong>{tr("Agregar manualmente")}</strong>
          <small>{tr("Podés editar estos datos")}</small>
        </div>
      </div>
      <div className="field">
        <label htmlFor="manual-title">{tr("Título")}</label>
        <input
          id="manual-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tr("Título del libro")}
        />
      </div>
      <div className="field">
        <label htmlFor="manual-author">{tr("Autora o autor")}</label>
        <input
          id="manual-author"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder={tr("Nombre")}
        />
      </div>
      <div className="modal-actions">
        <CloseButton>{tr("Cancelar")}</CloseButton>
        <button className="button primary" onClick={save}>
          {submit}
        </button>
      </div>
    </Dialog>
  );
}
