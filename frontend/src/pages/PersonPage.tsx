// El perfil de otra persona: su foto, sus números, sus favoritos, su actividad y sus listas.
import { useEffect, useRef } from "react";
import type { ProfileData } from "../../../shared/types.ts";
import { activityCards } from "../components/Activity.tsx";
import { AvatarFace } from "../components/Avatar.tsx";
import { CountUp } from "../components/CountUp.tsx";
import { Favorites } from "../components/Favorites.tsx";
import { FollowButton } from "../components/FollowButton.tsx";
import { SectionHeading } from "../components/Heading.tsx";
import { Banner, PhotoMenu } from "../components/ProfilePhotos.tsx";
import { ShareButton } from "../components/ShareButton.tsx";
import { tr } from "../i18n/index.tsx";
import { booksCount } from "../lib/books.ts";
import { addressOf } from "../state/address.ts";
import { useApp } from "../state/app.ts";

export function PersonPage({ data: { profile, readings, posts, lists } }: { data: ProfileData }) {
  const { goBack, openList, refresh, follows } = useApp();
  // Al seguir o dejar de seguir a la persona, se actualizan el botón y los números.
  const seen = useRef(follows);
  useEffect(() => {
    if (seen.current === follows) return;
    seen.current = follows;
    refresh();
  }, [follows]);

  const activity = activityCards(readings, posts);
  const withBooks = lists.filter((l) => l.books.length);
  return (
    <>
      <button className="text-btn back-btn" onClick={goBack}>
        {tr("← Volver")}
      </button>
      <div className={"profile-cover" + (profile.banner ? " has-banner" : "")}>
        <Banner url={profile.banner} />
        <div className="avatar profile-avatar">
          <AvatarFace user={profile} />
        </div>
      </div>
      <div className="profile-headline">
        <div>
          <h1>{profile.displayName}</h1>
          <div className="profile-handle">@{profile.username}</div>
        </div>
        <div className="profile-actions">
          <FollowButton user={profile} />
          <ShareButton
            icon
            className="icon-btn share-icon"
            title={tr("{name} en Bookish", { name: profile.displayName })}
            address={addressOf({ page: "profile", listId: "", username: profile.username })}
          />
          <PhotoMenu user={profile} />
        </div>
      </div>
      <p className="profile-bio">{profile.bio || tr("Todavía no agregó una bio.")}</p>
      <div className="profile-stats">
        <span>
          <CountUp value={profile.readings} /> {tr("lecturas")}
        </span>
        <span>
          <CountUp value={profile.followers} /> {tr("seguidores")}
        </span>
        <span>
          <CountUp value={profile.followingCount} /> {tr("siguiendo")}
        </span>
      </div>
      <Favorites books={profile.favorites} />
      {withBooks.length > 0 && (
        <>
          <SectionHeading title={tr("Listas")} />
          {withBooks.map((l) => (
            <button type="button" className="mini-list" key={l.id} onClick={() => openList(l.id)}>
              <strong>{l.title}</strong>
              <small>{booksCount(l.books.length)}</small>
            </button>
          ))}
        </>
      )}
      <SectionHeading title={tr("Actividad")} />
      {activity.length ? activity : <small>{tr("Sin actividad registrada todavía.")}</small>}
    </>
  );
}
