// La foto de una persona, o su inicial. Al tocarla se abre su perfil.
import type { User } from "../../../shared/types.ts";
import { useApp } from "../state/app.ts";

type Person = Pick<User, "username" | "displayName" | "avatar">;

export function AvatarFace({ user }: { user?: Person | null }) {
  if (user?.avatar) return <img src={user.avatar} alt="" />;
  return <>{(user?.displayName || user?.username || "b").trim().charAt(0).toUpperCase()}</>;
}

export function Avatar({ user, className = "avatar" }: { user?: Person; className?: string }) {
  const { openProfile } = useApp();
  return (
    <div
      className={className + (user ? " open-profile" : "")}
      onClick={
        user &&
        ((e) => {
          e.stopPropagation();
          openProfile(user.username);
        })
      }
    >
      <AvatarFace user={user} />
    </div>
  );
}

// El nombre, que también lleva al perfil.
export function PersonName({ user, suffix }: { user?: Person; suffix?: string }) {
  const { openProfile } = useApp();
  if (!user) return <strong>{suffix}</strong>;
  return (
    <strong className="open-profile" onClick={() => openProfile(user.username)}>
      {user.displayName || user.username}
      {suffix}
    </strong>
  );
}
