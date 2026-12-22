// Mi perfil: tu foto, tus números, tus favoritos y tu actividad.
import type { ProfileData } from "../../../shared/types.ts";
import { activityCards } from "../components/Activity.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { CountUp } from "../components/CountUp.tsx";
import { Favorites } from "../components/Favorites.tsx";
import { Empty, SectionHeading } from "../components/Heading.tsx";
import { Icon } from "../components/Icon.tsx";
import { Banner, PhotoButton } from "../components/ProfilePhotos.tsx";
import { ShareButton } from "../components/ShareButton.tsx";
import { EditProfileDialog } from "../dialogs/EditProfileDialog.tsx";
import { loadReports, ReportsDialog } from "../dialogs/PhotoDialogs.tsx";
import { tr } from "../i18n/index.tsx";
import { errorText } from "../lib/api.ts";
import { decimal } from "../lib/dates.ts";
import { addressOf } from "../state/address.ts";
import { useApp, useMe } from "../state/app.ts";

export function ProfilePage({ data: { profile, readings, posts } }: { data: ProfileData }) {
  const { readings: mine, goTo, openModal, toast } = useApp();
  const me = useMe();
  const rated = mine.filter((r) => r.rating),
    average = rated.length ? rated.reduce((sum, r) => sum + r.rating, 0) / rated.length : 0,
    activity = activityCards(readings, posts);
  const review = async () => {
    try {
      openModal(<ReportsDialog reports={await loadReports()} />);
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <>
      <div className={"profile-cover" + (me.banner ? " has-banner" : "")}>
        <Banner url={me.banner} />
        <Avatar user={me} className="avatar profile-avatar" />
        {me.canUploadPhotos && (
          <>
            <PhotoButton kind="banner" />
            <PhotoButton kind="avatar" />
          </>
        )}
        <div className="profile-tools">
          <button className="button profile-edit" onClick={() => openModal(<EditProfileDialog />)}>
            {tr("Editar perfil")}
          </button>
          <button
            className="icon-btn"
            aria-label={tr("Configuración")}
            title={tr("Configuración")}
            onClick={() => goTo("settings")}
          >
            <Icon name="gear" size={20} />
          </button>
        </div>
      </div>
      <div className="profile-headline">
        <div>
          <h1>{profile.displayName}</h1>
          <div className="profile-handle">@{profile.username}</div>
        </div>
        <div className="profile-actions">
          <ShareButton
            icon
            className="icon-btn share-icon"
            title={tr("{name} en Bookish", { name: profile.displayName })}
            address={addressOf({ page: "profile", listId: "", username: profile.username })}
          />
        </div>
      </div>
      <p className="profile-bio">{profile.bio || tr("Sumá una pequeña bio para que la comunidad te conozca.")}</p>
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
        <span>
          <strong>{average ? decimal(average.toFixed(1)) : "—"}</strong> {tr("promedio")}
        </span>
      </div>
      {me.reportedPhotos > 0 && (
        <button type="button" className="button reported-btn" onClick={review}>
          <Icon name="flag" /> {tr("Fotos reportadas ({n})", { n: me.reportedPhotos })}
        </button>
      )}
      <Favorites books={profile.favorites} mine />
      <SectionHeading title={tr("Actividad")}>
        <button onClick={() => goTo("diary")}>{tr("Ver diario →")}</button>
      </SectionHeading>
      {activity.length ? (
        activity
      ) : (
        <Empty
          emoji="📖"
          title={tr("Todavía no hay actividad")}
          text={tr("Tu perfil va a guardar tus lecturas y publicaciones.")}
        />
      )}
    </>
  );
}
