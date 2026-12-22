import type { PublicProfile } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";

export function FollowButton({ user }: { user: PublicProfile }) {
  const { follow } = useApp();
  return (
    <button
      className={"button small" + (user.following ? "" : " soft")}
      onClick={() => follow(user.username, user.following)}
    >
      {user.following ? tr("Siguiendo") : tr("Seguir")}
    </button>
  );
}
