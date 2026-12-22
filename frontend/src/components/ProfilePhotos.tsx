// La foto de perfil y el banner: mostrarlos, cambiarlos, borrarlos y reportar los de otra persona.
import type { OwnUser, PhotoKind, PublicProfile } from "../../../shared/types.ts";
import { CropDialog } from "../dialogs/CropDialog.tsx";
import { PhotoDialog, ReportPhotoDialog } from "../dialogs/PhotoDialogs.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { useApp, useMe } from "../state/app.ts";
import { MenuItem, MoreMenu } from "./Menu.tsx";

export const PHOTO_KINDS: PhotoKind[] = ["avatar", "banner"];
export const photoName = (kind: PhotoKind) => (kind === "avatar" ? tr("foto de perfil") : tr("banner"));

export function Banner({ url }: { url: string }) {
  return url ? <img className="cover-img" src={url} alt="" /> : null;
}

// Abre la elección de archivo y después la ventana para encuadrar la foto.
export function usePickPhoto() {
  const { openModal, toast } = useApp();
  return (kind: PhotoKind) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const image = new Image();
      image.src = URL.createObjectURL(file);
      try {
        await image.decode();
      } catch {
        return toast(tr("No pudimos abrir esa foto. Probá con otra."));
      }
      openModal(<CropDialog kind={kind} image={image} />);
    };
    input.click();
  };
}

export function useRemoveOwnPhoto() {
  const { setMe, refresh, toast } = useApp();
  return async (kind: PhotoKind) => {
    try {
      setMe((await api<{ user: OwnUser }>("/api/photo", { method: "DELETE", body: { kind } })).user);
      refresh();
      toast(tr("Listo, quedó borrada"));
      return true;
    } catch (e) {
      toast(errorText(e));
      return false;
    }
  };
}

// Un botón transparente encima de tu foto o tu banner: abre la elección de archivo o, si ya hay foto, las opciones.
export function PhotoButton({ kind }: { kind: PhotoKind }) {
  const { openModal } = useApp();
  const me = useMe();
  const pick = usePickPhoto();
  return (
    <button
      type="button"
      className={"photo-tap photo-tap-" + kind}
      aria-label={tr("Cambiar {photo}", { photo: photoName(kind) })}
      onClick={() => (me[kind] ? openModal(<PhotoDialog kind={kind} />) : pick(kind))}
    >
      {kind === "banner" && !me.banner && tr("Tocá para poner un banner")}
    </button>
  );
}

// En el perfil de otra persona: reportar una foto y, para quien administra, sacarla.
export function PhotoMenu({ user }: { user: PublicProfile }) {
  const { openModal, closeModal, setMe, refresh, toast } = useApp();
  const me = useMe();
  const kinds = PHOTO_KINDS.filter((kind) => user[kind]);
  if (!kinds.length) return null;
  const remove = async (kind: PhotoKind) => {
    try {
      const body = { kind, username: user.username, photo: user[kind] };
      setMe((await api<{ user: OwnUser }>("/api/photo", { method: "DELETE", body })).user);
      refresh();
      closeModal();
      toast(tr("Listo, la sacamos"));
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <MoreMenu>
      {kinds.flatMap((kind) => [
        <MenuItem
          key={kind}
          icon="flag"
          onClick={() => openModal(<ReportPhotoDialog kind={kind} username={user.username} />)}
        >
          {tr("Reportar {photo}", { photo: photoName(kind) })}
        </MenuItem>,
        me.isAdmin && (
          <MenuItem key={kind + "-remove"} icon="trash" danger onClick={() => remove(kind)}>
            {tr("Sacar {photo}", { photo: photoName(kind) })}
          </MenuItem>
        ),
      ])}
    </MoreMenu>
  );
}
