// Inicio: lo que estás leyendo, tu año lector (en el celu) y la actividad de tu gente.
import type { FeedItem } from "../../../shared/types.ts";
import { Avatar } from "../components/Avatar.tsx";
import { Empty, Heading, SectionHeading } from "../components/Heading.tsx";
import { Icon } from "../components/Icon.tsx";
import { InstallCard, VerifyCard } from "../components/NoticeCards.tsx";
import { PostCard } from "../components/PostCard.tsx";
import { ReadingCard } from "../components/ReadingCard.tsx";
import { ReadingNow } from "../components/ReadingNow.tsx";
import { BookSearchDialog } from "../dialogs/BookSearchDialog.tsx";
import { EditProfileDialog } from "../dialogs/EditProfileDialog.tsx";
import { tr } from "../i18n/index.tsx";
import { finishedThisYear, isOpen } from "../lib/books.ts";
import { useApp, useMe } from "../state/app.ts";

export function HomePage({ feed }: { feed: FeedItem[] }) {
  const { readings, goTo } = useApp();
  const me = useMe();
  return (
    <>
      <Heading
        kicker={tr("HOLA, {name}", { name: me.displayName.split(" ")[0].toUpperCase() })}
        title={tr("Lo que estás leyendo")}
      />
      <VerifyCard />
      <InstallCard />
      {readings.some(isOpen) ? <ReadingNow /> : <StartCard />}
      <MobileRail />
      <SectionHeading title={tr("Tu actividad lectora")}>
        <button onClick={() => goTo("discover")}>{tr("Encontrar lectoras →")}</button>
      </SectionHeading>
      {feed.length ? (
        feed.map((item) =>
          item.type === "post" ? (
            <PostCard key={item.data.id} post={item.data} />
          ) : (
            <ReadingCard key={item.data.id} reading={item.data} />
          ),
        )
      ) : (
        <Empty
          emoji="📚"
          title={tr("Tu feed está listo para llenarse")}
          text={tr("Seguí a gente lectora para ver qué están leyendo, sus reseñas y publicaciones.")}
        >
          <button className="button primary" onClick={() => goTo("discover")}>
            {tr("Encontrar gente")}
          </button>
        </Empty>
      )}
    </>
  );
}

function StartCard() {
  const { openModal, openBook } = useApp();
  return (
    <section className="start-card">
      <h2>{tr("¿Qué libro vas a leer?")}</h2>
      <p>{tr("Buscalo y empezá a guardar tus frases mientras leés.")}</p>
      <button
        className="button primary add-btn"
        onClick={() => openModal(<BookSearchDialog label={tr("Buscá tu próximo libro")} onPick={openBook} />)}
      >
        <Icon name="search" /> {tr("Buscar un libro")}
      </button>
    </section>
  );
}

// En el celu no hay columna derecha, así que tu año y las personas van acá.
function MobileRail() {
  const { readings, suggestions, goTo, openModal, openProfile, follow } = useApp();
  const me = useMe();
  const read = finishedThisYear(readings),
    goal = me.goal || 0,
    editGoal = (label: string) => (
      <button className="text-btn" onClick={() => openModal(<EditProfileDialog />)}>
        {label}
      </button>
    );
  return (
    <section className="m-rail">
      <div className="m-year">
        <div className="rail-kicker">{tr("TU AÑO LECTOR")}</div>
        <div className="m-year-row">
          <strong>{read}</strong>
          <span>{goal ? tr("de {n} libros", { n: goal }) : tr("libros este año")}</span>
        </div>
        <div className="progress-track">
          <i style={{ width: (goal ? Math.min((read / goal) * 100, 100) : 0) + "%" }} />
        </div>
        <small>
          {goal ? (
            <>
              {read >= goal ? tr("¡Meta cumplida!") : tr("Te faltan {n}", { n: goal - read })} ·{" "}
              {editGoal(tr("Cambiar"))}
            </>
          ) : (
            editGoal(tr("Definir mi meta del año"))
          )}
        </small>
      </div>
      <SectionHeading title={tr("Personas lectoras")}>
        <button onClick={() => goTo("discover")}>{tr("Ver más →")}</button>
      </SectionHeading>
      <div className="m-people-strip">
        {suggestions?.length ? (
          suggestions.slice(0, 6).map((u) => (
            <div className="m-person" key={u.id}>
              <Avatar user={u} />
              <strong className="open-profile" onClick={() => openProfile(u.username)}>
                {u.displayName}
              </strong>
              <small>@{u.username}</small>
              <button className="follow-mini" onClick={() => follow(u.username, false)}>
                {tr("Seguir")}
              </button>
            </div>
          ))
        ) : (
          <div className="quiet">{tr("Todavía no hay más personas. Invitá a tus amistades a sumarse.")}</div>
        )}
      </div>
    </section>
  );
}
