// Los avisos de arriba en Inicio: confirmar el correo e instalar la app.
import { useState } from "react";
import { EmailDialog } from "../dialogs/AccountDialogs.tsx";
import { useInstall } from "../dialogs/InstallSteps.tsx";
import { tr, trNode } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { dismissInstall, usePwa } from "../lib/pwa.ts";
import { readSession, saveSession } from "../lib/storage.ts";
import { useApp, useMe } from "../state/app.ts";

export function ResendButton({ primary }: { primary?: boolean }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    setBusy(true);
    try {
      const { email } = await api<{ email: string }>("/api/email/resend", { method: "POST" });
      toast(tr("Te mandamos el enlace a {email}", { email }));
    } catch (e) {
      toast(errorText(e));
    }
    setBusy(false);
  };
  return (
    <button className={"button" + (primary ? " primary" : "")} disabled={busy} onClick={resend}>
      {tr("Mandarme el enlace")}
    </button>
  );
}

export function useNeedsVerify() {
  const me = useMe();
  return me.canVerifyEmail && !!me.email && !me.emailVerified;
}

export function VerifyCard() {
  const { openModal } = useApp();
  const me = useMe();
  const needsVerify = useNeedsVerify();
  const [hidden, setHidden] = useState(readSession("verifyLater") === me.id);
  if (hidden || !needsVerify) return null;
  return (
    <section className="install-card">
      <div className="install-copy">
        <strong>{tr("Confirmá tu correo")}</strong>
        <p>
          {trNode(
            "Queremos saber que {email} es tuyo. Si ya te llegó nuestro correo, abrí el enlace. Si no, pedilo acá.",
            { email: <b className="acc-mail">{me.email}</b> },
          )}
        </p>
        <div className="install-actions">
          <ResendButton primary />
          <button className="text-btn" onClick={() => openModal(<EmailDialog />)}>
            {tr("Cambiar correo")}
          </button>
          <button
            className="text-btn"
            onClick={() => {
              saveSession("verifyLater", me.id);
              setHidden(true);
            }}
          >
            {tr("Ahora no")}
          </button>
        </div>
      </div>
    </section>
  );
}

export function InstallCard() {
  const { canInstall, dismissed, hasInstallButton } = usePwa();
  const install = useInstall();
  if (!canInstall || dismissed) return null;
  return (
    <section className="install-card">
      <div className="install-icon">
        <img src="/icons/icon-192.png" alt="" width="48" height="48" />
      </div>
      <div className="install-copy">
        <strong>{tr("Instalá Bookish en tu celu")}</strong>
        <p>
          {tr(
            "Se instala desde el navegador: sin tienda, sin descargas raras y sin permisos extra. Queda en tu pantalla de inicio como cualquier app.",
          )}
        </p>
        <div className="install-actions">
          <button className="button primary" onClick={install}>
            {hasInstallButton ? tr("Instalar") : tr("Cómo instalar")}
          </button>
          <button className="text-btn" onClick={dismissInstall}>
            {tr("Ahora no")}
          </button>
        </div>
      </div>
    </section>
  );
}
