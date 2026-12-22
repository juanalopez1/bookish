// Los libros de la biblioteca (en cuadrícula o en lista) y de la wishlist.
import type { Reading, ShelfBook } from "../../../shared/types.ts";
import { ShelfBookDialog } from "../dialogs/ShelfBookDialog.tsx";
import { useReadingActions } from "../dialogs/useReadingActions.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { fmtKind, fmtName, shelfStatus } from "../lib/books.ts";
import { today } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { BookTitle, Cover } from "./Cover.tsx";
import { Icon } from "./Icon.tsx";
import { MenuItem, MoreMenu } from "./Menu.tsx";

// Las pestañas de "Mis libros": la biblioteca y las listas.
export function BooksTabs({ page }: { page: "shelf" | "lists" }) {
  const { goTo } = useApp();
  const tab = (name: "shelf" | "lists", label: string) => (
    <button
      className={"lib-tab" + (name === page ? " active" : "")}
      aria-pressed={name === page}
      onClick={() => goTo(name)}
    >
      {label}
    </button>
  );
  return (
    <div className="lib-tabs page-tabs" role="group" aria-label={tr("Mis libros")}>
      {tab("shelf", tr("Biblioteca"))}
      {tab("lists", tr("Listas"))}
    </div>
  );
}

function Tags({ book }: { book: ShelfBook }) {
  const { readings } = useApp();
  const format = fmtKind(book),
    status = shelfStatus(readings, book);
  return (
    <div className="tags">
      <span className={"tag fmt-" + format}>{fmtName(format)}</span>
      <span className={"tag t-" + status}>
        {status === "read" ? tr("Leído") : status === "left" ? tr("Abandonado") : tr("Sin leer")}
      </span>
      {book.ownership === "borrowed" && <span className="tag t-lent">{tr("Me lo prestaron")}</span>}
    </div>
  );
}

function EditButton({ book }: { book: ShelfBook }) {
  const { openModal } = useApp();
  return (
    <button className="text-btn" onClick={() => openModal(<ShelfBookDialog book={book} />)}>
      {tr("Editar")}
    </button>
  );
}
const authorOf = (b: ShelfBook) => b.author || tr("Autoría desconocida");

export function ShelfCard({ book }: { book: ShelfBook }) {
  return (
    <article className="shelf-book">
      <Cover book={book} link />
      <BookTitle book={book} />
      <small>{authorOf(book)}</small>
      <Tags book={book} />
      <div className="card-foot">
        <EditButton book={book} />
      </div>
    </article>
  );
}

export function ShelfRow({ book }: { book: ShelfBook }) {
  return (
    <article className="lib-row">
      <Cover book={book} link />
      <div className="lib-main">
        <BookTitle book={book} />
        <small>{authorOf(book)}</small>
      </div>
      <Tags book={book} />
      <EditButton book={book} />
    </article>
  );
}

export function WishCard({ book }: { book: ShelfBook }) {
  const { openModal, loadOwn, refresh, toast } = useApp();
  const { backToWishlist } = useReadingActions();
  // Hace el pedido, vuelve a cargar tus libros y avisa.
  const run = async (method: string, path: string, body: object, done: string) => {
    try {
      await api(path, { method, body });
      await loadOwn();
      toast(done);
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };
  const start = async () => {
    try {
      const { reading } = await api<{ reading: Reading }>("/api/readings", {
        method: "POST",
        body: {
          book: { key: book.id, title: book.title, author: book.author, cover: book.cover },
          startedAt: today(),
          finishedAt: "",
          format: fmtKind(book),
          medium: "own",
        },
      });
      await loadOwn();
      toast(tr("¡A leer! Lo pasamos a “Leyendo ahora”"), {
        label: tr("Deshacer"),
        onClick: () => void backToWishlist(reading),
      });
      refresh();
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <article className="shelf-book wish-book">
      <Cover book={book} link />
      <BookTitle book={book} />
      <small>{authorOf(book)}</small>
      <div className="wish-actions">
        <button className="button primary small" onClick={start}>
          <Icon name="book" /> {tr("Empezar a leer")}
        </button>
        <MoreMenu>
          <MenuItem icon="pencil" onClick={() => openModal(<ShelfBookDialog book={book} />)}>
            {tr("Editar")}
          </MenuItem>
          <MenuItem
            icon="trash"
            danger
            onClick={() => run("DELETE", "/api/shelf", { id: book.id }, tr("Quitado de tu wishlist"))}
          >
            {tr("Quitar")}
          </MenuItem>
        </MoreMenu>
      </div>
    </article>
  );
}
