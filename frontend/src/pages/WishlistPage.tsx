// Wishlist: los libros que querés leer.
import { Empty, Heading } from "../components/Heading.tsx";
import { PlusButton } from "../components/PlusButton.tsx";
import { WishCard } from "../components/ShelfCards.tsx";
import { BookSearchDialog } from "../dialogs/BookSearchDialog.tsx";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";

export function WishlistPage() {
  const { shelf, openModal } = useApp();
  const books = shelf.filter((b) => b.ownership === "wishlist");
  const add = () =>
    openModal(
      <BookSearchDialog
        label={tr("Sumar a tu wishlist")}
        shelf={{ ownership: "wishlist", physicalStatus: "unread", format: "paper" }}
      />,
    );
  return (
    <>
      <Heading kicker={tr("WISHLIST")} title={tr("Libros que quiero leer")} />
      {books.length ? (
        <div className="book-grid">
          {books.map((b) => (
            <WishCard key={b.id} book={b} />
          ))}
          <div className="shelf-add">
            <PlusButton label={tr("Agregar libro")} onClick={add} />
          </div>
        </div>
      ) : (
        <Empty
          emoji="♡"
          title={tr("Tu wishlist está en blanco")}
          text={tr("Guardá acá los libros que querés leer más adelante.")}
        >
          <button className="button primary" onClick={add}>
            {tr("Buscar un libro")}
          </button>
        </Empty>
      )}
    </>
  );
}
