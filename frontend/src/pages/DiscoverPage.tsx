// Gente: buscar personas lectoras y libros nuevos.
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { PublicProfile } from "../../../shared/types.ts";
import { Avatar, PersonName } from "../components/Avatar.tsx";
import { BookResults, type Results, runSearch } from "../components/BookResults.tsx";
import { FollowButton } from "../components/FollowButton.tsx";
import { Heading, SectionHeading } from "../components/Heading.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { useApp } from "../state/app.ts";

export const searchPeople = async (q: string) =>
  (await api<{ users: PublicProfile[] }>("/api/users?q=" + encodeURIComponent(q))).users;
const onEnter = (action: () => void) => (e: KeyboardEvent) => e.key === "Enter" && action();

export function DiscoverPage({ everyone }: { everyone: PublicProfile[] }) {
  const { openBook, openProfile, follows, toast } = useApp();
  const [people, setPeople] = useState(everyone);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<Results>(null);

  const findPeople = () => searchPeople(name).then(setPeople, (e) => toast(errorText(e)));
  // Al seguir o dejar de seguir a alguien, se actualizan sus números.
  const seen = useRef(follows);
  useEffect(() => {
    if (seen.current === follows) return;
    seen.current = follows;
    findPeople();
  }, [follows]);
  const findBooks = () => query.trim() && runSearch(query.trim(), 12, setBooks);

  return (
    <>
      <Heading
        kicker={tr("GENTE Y LIBROS")}
        title={tr("Descubrir")}
        text={tr("Encontrá personas lectoras y libros para tu próxima lectura.")}
      />
      <div className="search-bar">
        <input
          placeholder={tr("Buscar por nombre o @usuario…")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={onEnter(findPeople)}
        />
        <button className="button" onClick={findPeople}>
          {tr("Buscar")}
        </button>
      </div>
      <div>
        {people.length ? (
          people.map((u) => (
            <div className="discover-result" key={u.id}>
              <Avatar user={u} />
              <div className="discover-info">
                <PersonName user={u} />
                <small>
                  @{u.username} · {tr("{n} lecturas", { n: u.readings })} · {tr("{n} seguidores", { n: u.followers })}
                </small>
                {u.bio && <small>{u.bio}</small>}
              </div>
              <div className="profile-actions">
                <button className="button small open-profile" onClick={() => openProfile(u.username)}>
                  {tr("Ver perfil")}
                </button>
                <FollowButton user={u} />
              </div>
            </div>
          ))
        ) : (
          <div className="quiet" style={{ padding: "18px 0" }}>
            {tr("No encontramos personas con ese nombre.")}
          </div>
        )}
      </div>
      <SectionHeading title={tr("Un libro para curiosear")} />
      <div className="search-bar">
        <input
          placeholder={tr("Título, autora, tema…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onEnter(findBooks)}
        />
        <button className="button primary" onClick={findBooks}>
          {tr("Buscar libros")}
        </button>
      </div>
      <div className="results-row">
        <BookResults results={books} searching={tr("Buscando libros…")} onPick={openBook} />
      </div>
    </>
  );
}
