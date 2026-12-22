// Los 4 libros favoritos de un perfil.
import type { Book } from "../../../shared/types.ts";
import { FAVORITES_MAX, FavoritesDialog } from "../dialogs/FavoritesDialog.tsx";
import { tr } from "../i18n/index.tsx";
import { bookKey } from "../lib/books.ts";
import { useApp } from "../state/app.ts";
import { Cover } from "./Cover.tsx";
import { SectionHeading } from "./Heading.tsx";
import { PlusMark } from "./PlusButton.tsx";

export function Favorites({ books, mine }: { books: Book[]; mine?: boolean }) {
  const { openModal } = useApp();
  if (!books.length && !mine) return null;
  const edit = () => openModal(<FavoritesDialog favorites={books} />);
  const free = mine ? FAVORITES_MAX - books.length : 0;
  return (
    <section className="favs">
      <SectionHeading title={tr("Libros favoritos")}>
        {mine && <button onClick={edit}>{books.length ? tr("Editar") : tr("Elegir")}</button>}
      </SectionHeading>
      <div className="fav-row">
        {books.map((b) => (
          <div className="fav-slot" key={bookKey(b)}>
            <Cover book={b} link />
          </div>
        ))}
        {Array.from({ length: free }, (_, i) => (
          <button
            type="button"
            className="fav-slot fav-empty"
            key={i}
            aria-label={tr("Elegir un libro favorito")}
            onClick={edit}
          >
            <PlusMark />
          </button>
        ))}
      </div>
    </section>
  );
}
