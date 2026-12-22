// La columna de la derecha, en pantallas grandes: tu año lector y personas para seguir.
import { Avatar } from "../components/Avatar.tsx";
import { CountUp } from "../components/CountUp.tsx";
import { EditProfileDialog } from "../dialogs/EditProfileDialog.tsx";
import { tr } from "../i18n/index.tsx";
import { finishedThisYear } from "../lib/books.ts";
import { useApp } from "../state/app.ts";

export function RightRail() {
  const { me, readings, suggestions, goTo, openModal, openProfile, follow } = useApp();
  const read = finishedThisYear(readings),
    goal = me?.goal || 0,
    editGoal = (label: string) => (
      <button className="text-btn" onClick={() => openModal(<EditProfileDialog />)}>
        {label}
      </button>
    );
  return (
    <aside className="right-rail">
      <div className="rail-card">
        <div className="rail-head">
          <div>
            <div className="rail-kicker">{tr("TU AÑO LECTOR")}</div>
            <h3>{tr("Un capítulo a la vez")}</h3>
          </div>
        </div>
        <div className="year-progress">
          <div className="year-count">
            <CountUp value={read} ms={900} />
            <span>{tr("libros este año")}</span>
          </div>
          <div className="progress-track">
            <i style={{ width: (goal ? Math.min((read / goal) * 100, 100) : 0) + "%" }} />
          </div>
          <small>
            {!me ? (
              tr("Cada página cuenta.")
            ) : goal ? (
              <>
                {read >= goal
                  ? tr("¡Meta cumplida!")
                  : tr("Meta: {goal} libros · te faltan {left}", { goal, left: goal - read })}{" "}
                {editGoal(tr("Cambiar"))}
              </>
            ) : (
              editGoal(tr("Definir mi meta del año"))
            )}
          </small>
        </div>
      </div>
      <div className="rail-card people-card">
        <div className="rail-title-row">
          <h3>{tr("Personas lectoras")}</h3>
          <button className="text-btn" onClick={() => goTo("discover")}>
            {tr("Ver más")}
          </button>
        </div>
        <div>
          {!suggestions ? (
            <div className="quiet">{tr("Creá tu cuenta y encontrá tu gente lectora.")}</div>
          ) : suggestions.length ? (
            suggestions.slice(0, 4).map((u) => (
              <div className="mini-person" key={u.id}>
                <Avatar user={u} />
                <div className="mini-person-info open-profile" onClick={() => openProfile(u.username)}>
                  <strong>{u.displayName}</strong>
                  <small>
                    @{u.username} · {tr("{n} lecturas", { n: u.readings })}
                  </small>
                </div>
                <button className="follow-mini" onClick={() => follow(u.username, false)}>
                  {tr("Seguir")}
                </button>
              </div>
            ))
          ) : (
            <div className="quiet">{tr("Todavía no hay más personas. Invitá a tus amistades a sumarse.")}</div>
          )}
        </div>
      </div>
      <div className="rail-note">
        {tr("Una comunidad para quienes")}
        <br />
        {tr("siempre llevan un libro encima")}
      </div>
    </aside>
  );
}
