// Editar tu nombre, bio y meta de lectura, y borrar tus fotos.
import type { OwnUser } from "../../../shared/types.ts";
import { Dialog, DialogActions, DialogForm } from "../components/Dialog.tsx";
import { photoName, PHOTO_KINDS, useRemoveOwnPhoto } from "../components/ProfilePhotos.tsx";
import { tr } from "../i18n/index.tsx";
import { api } from "../lib/api.ts";
import { useApp, useMe } from "../state/app.ts";

export function EditProfileDialog() {
  const { enter, toast } = useApp();
  const me = useMe();
  const removePhoto = useRemoveOwnPhoto();
  const photos = PHOTO_KINDS.filter((kind) => me[kind]);
  const save = async (data: FormData) => {
    const { user } = await api<{ user: OwnUser }>("/api/profile", {
      method: "PATCH",
      body: { displayName: data.get("displayName"), bio: data.get("bio"), goal: data.get("goal") },
    });
    await enter(user);
    toast(tr("Perfil actualizado"));
  };
  return (
    <Dialog title={tr("Editar perfil")} eyebrow={tr("TU PERFIL")}>
      <DialogForm className="profile-form" onSubmit={save}>
        <div className="field">
          <label htmlFor="p-name">{tr("Nombre visible")}</label>
          <input id="p-name" name="displayName" maxLength={50} defaultValue={me.displayName} />
        </div>
        <div className="field">
          <label htmlFor="p-bio">{tr("Bio")}</label>
          <textarea
            id="p-bio"
            name="bio"
            maxLength={240}
            placeholder={tr("Contale algo a tu comunidad")}
            defaultValue={me.bio}
          />
        </div>
        <div className="field">
          <label htmlFor="p-goal">{tr("Meta de lectura {year} (libros)", { year: new Date().getFullYear() })}</label>
          <input
            id="p-goal"
            name="goal"
            type="number"
            min="0"
            max="1000"
            defaultValue={me.goal || ""}
            placeholder={tr("Ej. 24")}
          />
        </div>
        {photos.length > 0 && (
          <div className="photo-removers">
            {photos.map((kind) => (
              <button type="button" className="text-btn" key={kind} onClick={() => removePhoto(kind)}>
                {tr("Borrar {photo}", { photo: photoName(kind) })}
              </button>
            ))}
          </div>
        )}
        <DialogActions submit={tr("Guardar cambios")} />
      </DialogForm>
    </Dialog>
  );
}
