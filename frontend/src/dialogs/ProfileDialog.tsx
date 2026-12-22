// El perfil de otra persona, en una ventana.
import { useEffect, useRef, useState } from "react";
import type { ProfileData } from "../../../shared/types.ts";
import { activityCards } from "../components/Activity.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { CountUp } from "../components/CountUp.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { Favorites } from "../components/Favorites.tsx";
import { FollowButton } from "../components/FollowButton.tsx";
import { SectionHeading } from "../components/Heading.tsx";
import { Banner, PhotoMenu } from "../components/ProfilePhotos.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { booksCount } from "../lib/books.ts";
import { useApp } from "../state/app.ts";

export function ProfileDialog({ data: first }: { data: ProfileData }) {
  const { openList, refresh, follows, toast } = useApp();
  const [data, setData] = useState(first);
  const { profile } = data;

  const reload = () =>
    api<ProfileData>("/api/profile?username=" + encodeURIComponent(profile.username)).then(setData, (e) =>
      toast(errorText(e)),
    );
  // Al seguir o dejar de seguir a la persona, se actualizan el botón y los números.
  const seen = useRef(follows);
  useEffect(() => {
    if (seen.current === follows) return;
    seen.current = follows;
    reload();
  }, [follows]);

  const lists = data.lists.filter((l) => l.books.length);
  const activity = activityCards(data.readings, data.posts, {
    max: 8,
    onChange: () => {
      reload();
      refresh();
    },
  });
  return (
    <Dialog title={profile.displayName.toUpperCase()} eyebrow={tr("PERFIL LECTOR")}>
      {profile.banner && (
        <div className="profile-cover has-banner in-modal">
          <Banner url={profile.banner} />
        </div>
      )}
      <div className="profile-headline">
        <Avatar user={profile} className="avatar view-avatar" />
        <div style={{ flex: 1, marginLeft: 10 }}>
          <h1 style={{ fontSize: 20 }}>{profile.displayName}</h1>
          <div className="profile-handle">@{profile.username}</div>
        </div>
        <FollowButton user={profile} />
        <PhotoMenu user={profile} />
      </div>
      <p className="profile-bio">{profile.bio || tr("Todavía no agregó una bio.")}</p>
      <div className="profile-stats">
        <span>
          <CountUp value={profile.readings} /> {tr("lecturas")}
        </span>
        <span>
          <CountUp value={profile.followers} /> {tr("seguidores")}
        </span>
      </div>
      <Favorites books={profile.favorites} />
      <SectionHeading title={tr("Actividad reciente")} />
      {activity.length ? activity : <small>{tr("Sin actividad registrada todavía.")}</small>}
      {data.lists.length > 0 && (
        <>
          <div style={{ marginTop: 18 }}>
            <SectionHeading title={tr("Listas")} />
          </div>
          {lists.map((l) => (
            <button type="button" className="mini-list" key={l.id} onClick={() => openList(l.id)}>
              <strong>{l.title}</strong>
              <small>{booksCount(l.books.length)}</small>
            </button>
          ))}
        </>
      )}
    </Dialog>
  );
}
