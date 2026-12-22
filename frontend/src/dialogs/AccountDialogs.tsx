// Cambiar la contraseña y el correo, y el resultado de confirmar un correo.
import type { OwnUser } from "../../../shared/types.ts";
import { CloseButton, Dialog, DialogActions, DialogForm } from "../components/Dialog.tsx";
import { PasswordField } from "../components/PasswordField.tsx";
import { tr } from "../i18n/index.tsx";
import { api } from "../lib/api.ts";
import { useApp, useMe } from "../state/app.ts";

export function PasswordDialog() {
  const { toast } = useApp();
  const save = async (data: FormData) => {
    if (data.get("next") !== data.get("repeat")) throw Error(tr("Las contraseñas nuevas no coinciden."));
    await api("/api/password", { method: "POST", body: { current: data.get("current"), next: data.get("next") } });
    toast(tr("Contraseña cambiada"));
  };
  return (
    <Dialog title={tr("Cambiar contraseña")} eyebrow={tr("TU CUENTA")}>
      <DialogForm className="profile-form" onSubmit={save}>
        <PasswordField name="current" label={tr("Contraseña actual")} />
        <PasswordField name="next" label={tr("Contraseña nueva")} isNew showHint />
        <PasswordField name="repeat" label={tr("Repetí la contraseña nueva")} isNew />
        <DialogActions submit={tr("Cambiar contraseña")} />
      </DialogForm>
    </Dialog>
  );
}

export function EmailDialog() {
  const { setMe, refresh, toast } = useApp();
  const me = useMe();
  const save = async (data: FormData) => {
    const { user, emailSent } = await api<{ user: OwnUser; emailSent: boolean }>("/api/email", {
      method: "POST",
      body: { email: data.get("email"), password: data.get("password") },
    });
    setMe(user);
    toast(
      emailSent
        ? tr("Te mandamos un enlace para confirmarlo")
        : user.canVerifyEmail
          ? tr("Correo guardado, pero no pudimos mandarte el enlace")
          : tr("Correo guardado"),
    );
    refresh();
  };
  return (
    <Dialog title={me.email ? tr("Cambiar correo") : tr("Agregar correo")} eyebrow={tr("TU CUENTA")}>
      <DialogForm className="profile-form" onSubmit={save}>
        <div className="field">
          <label htmlFor="acc-email">{tr("Correo nuevo")}</label>
          <input
            id="acc-email"
            name="email"
            type="email"
            maxLength={254}
            autoComplete="email"
            placeholder={tr("hola@ejemplo.com")}
            required
          />
        </div>
        <PasswordField name="password" label={tr("Tu contraseña")} />
        <DialogActions submit={tr("Guardar correo")} />
      </DialogForm>
    </Dialog>
  );
}

export function NoticeDialog({ title, text }: { title: string; text: string }) {
  return (
    <Dialog title={title} eyebrow={tr("TU CUENTA")}>
      <p className="acc-text">{text}</p>
      <div className="modal-actions">
        <CloseButton primary>{tr("Listo")}</CloseButton>
      </div>
    </Dialog>
  );
}
