// Listas: las tuyas, las de tu gente y las más populares.
import type { ReactNode } from "react";
import type { ListSummary } from "../../../shared/types.ts";
import { Avatar } from "../components/Avatar.tsx";
import { Cover } from "../components/Cover.tsx";
import { Empty, Heading } from "../components/Heading.tsx";
import { Icon } from "../components/Icon.tsx";
import { PlusButton } from "../components/PlusButton.tsx";
import { BooksTabs } from "../components/ShelfCards.tsx";
import { NewListDialog } from "../dialogs/ListDialogs.tsx";
import { tr } from "../i18n/index.tsx";
import { booksCount } from "../lib/books.ts";
import { type ListTab, useApp } from "../state/app.ts";

export function ListsPage({ lists }: { lists: ListSummary[] }) {
  const { listTab, openListTab, openModal, goTo } = useApp();
  const create = () => openModal(<NewListDialog />);
  const tab = (name: ListTab, label: string) => (
    <button
      role="tab"
      aria-selected={name === listTab}
      className={name === listTab ? "on" : undefined}
      onClick={() => openListTab(name)}
    >
      {label}
    </button>
  );
  const nothing: Record<ListTab, ReactNode> = {
    mine: (
      <Empty
        emoji="☷"
        title={tr("Todavía no tenés listas")}
        text={tr("Armá una para tus favoritos, un mood o una pila de pendientes.")}
      >
        <button className="button primary" onClick={create}>
          {tr("＋ Crear mi primera lista")}
        </button>
      </Empty>
    ),
    following: (
      <Empty
        emoji="☷"
        title={tr("Nadie de tu gente armó listas todavía")}
        text={tr("Cuando las personas que seguís creen listas públicas, aparecen acá.")}
      >
        <button className="button" onClick={() => goTo("discover")}>
          {tr("Encontrar lectoras")}
        </button>
      </Empty>
    ),
    popular: (
      <Empty
        emoji="☷"
        title={tr("Todavía no hay listas públicas")}
        text={tr("Sé la primera persona en compartir una.")}
      />
    ),
  };
  return (
    <>
      <Heading
        kicker={tr("COLECCIONES")}
        title={tr("Listas")}
        text={tr("Armá listas de libros y descubrí las de otras personas.")}
      >
        <PlusButton label={tr("Nueva lista")} onClick={create} />
      </Heading>
      <BooksTabs page="lists" />
      <div className="list-tabs" role="tablist">
        {tab("mine", tr("Mis listas"))}
        {tab("following", tr("De tu gente"))}
        {tab("popular", tr("Populares"))}
      </div>
      {lists.length ? (
        <div className="lists-grid">
          {lists.map((l) => (
            <ListCard key={l.id} list={l} />
          ))}
        </div>
      ) : (
        nothing[listTab]
      )}
    </>
  );
}

function ListCard({ list: l }: { list: ListSummary }) {
  const { openList } = useApp();
  return (
    <article
      className="list-card"
      tabIndex={0}
      onClick={() => openList(l.id)}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openList(l.id)}
    >
      <div className="list-stack">
        {l.covers.length ? (
          l.covers.map((c, i) => (
            <span key={i} style={{ "--k": i }}>
              <Cover book={c} />
            </span>
          ))
        ) : (
          <span className="list-empty">{tr("Sin libros")}</span>
        )}
      </div>
      <div className="list-meta">
        <h3>{l.title}</h3>
        <div className="list-by">
          <Avatar user={l.owner} />
          <span>{l.owner.displayName}</span>
          {!l.public && <em className="lock">{tr("Privada")}</em>}
        </div>
        <small>
          {booksCount(l.count)}
          {l.ranked && " · " + tr("ranking")} · <Icon name="heart" /> {l.likes} · <Icon name="comment" />{" "}
          {l.commentCount}
        </small>
      </div>
    </article>
  );
}
