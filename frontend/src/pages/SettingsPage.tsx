// Configuración: cuenta (con cerrar sesión), apariencia, idioma y la app.
import { type ReactNode, useState } from "react";
import { Heading } from "../components/Heading.tsx";
import { Icon, type IconName } from "../components/Icon.tsx";
import { ResendButton, useNeedsVerify } from "../components/NoticeCards.tsx";
import { Segmented } from "../components/Segmented.tsx";
import { EmailDialog, PasswordDialog } from "../dialogs/AccountDialogs.tsx";
import { useInstall } from "../dialogs/InstallSteps.tsx";
import { getLang, setLang, tr, trNode } from "../i18n/index.tsx";
import { APP_VERSION, checkUpdate, usePwa } from "../lib/pwa.ts";
import { useApp, useMe } from "../state/app.ts";
import { getTheme, setTheme } from "../theme.ts";

export function SettingsPage() {
  const { goTo, toast } = useApp();
  const { canInstall } = usePwa();
  const install = useInstall();
  const [theme, changeTheme] = useState(getTheme());
  const item = (icon: IconName, label: ReactNode, action: () => void) => (
    <button type="button" className="acct-item" onClick={action}>
      <Icon name={icon} size={20} />
      <span>{label}</span>
    </button>
  );
  return (
    <>
      <button className="text-btn back-btn" onClick={() => goTo("profile")}>
        {tr("← Mi perfil")}
      </button>
      <Heading kicker={tr("TU BOOKISH")} title={tr("Configuración")} text={tr("Dejá la app a tu gusto.")} />
      <AccountSettings />
      <section className="set-block">
        <h2 id="set-theme">{tr("Apariencia")}</h2>
        <Segmented
          name="theme"
          labelledBy="set-theme"
          value={theme}
          options={[
            ["light", tr("Claro")],
            ["dark", tr("Nocturno")],
            ["auto", tr("Según el dispositivo")],
          ]}
          onChange={(next) => {
            setTheme(next);
            changeTheme(next);
          }}
        />
      </section>
      <section className="set-block">
        <h2 id="set-lang">{tr("Idioma")}</h2>
        <Segmented
          name="lang"
          labelledBy="set-lang"
          value={getLang()}
          options={[
            ["es", "Español"],
            ["en", "English"],
          ]}
          onChange={setLang}
        />
        <p className="hint">{tr("Las sinopsis también se traducen a este idioma.")}</p>
      </section>
      <section className="set-block">
        <h2>{tr("La app")}</h2>
        <div className="set-list">
          {canInstall && item("install", tr("Instalar app"), install)}
          {item(
            "update",
            <>
              {tr("Buscar actualizaciones")} <small>v{APP_VERSION}</small>
            </>,
            async () => {
              const notice = await checkUpdate();
              if (notice) toast(notice);
            },
          )}
        </div>
      </section>
    </>
  );
}

function AccountSettings() {
  const { openModal, logout } = useApp();
  const me = useMe();
  const needsVerify = useNeedsVerify();
  return (
    <section className="acc-section">
      <h2 className="bk-section">{tr("Cuenta")}</h2>
      <div className="acc-card">
        <div className="acc-row acc-who">
          <div className="acc-copy">
            <strong>{me.displayName}</strong>
            <p>@{me.username}</p>
          </div>
          <div className="acc-actions">
            <button className="button danger" onClick={logout}>
              <Icon name="logout" /> {tr("Cerrar sesión")}
            </button>
          </div>
        </div>
        <div className="acc-row">
          <div className="acc-copy">
            <strong>{tr("Correo")}</strong>
            <div className="acc-value">
              <span className="acc-mail">{me.email || tr("Todavía no agregaste un correo")}</span>{" "}
              {me.email &&
                (me.emailVerified ? (
                  <span className="acc-tag ok">{tr("Confirmado")}</span>
                ) : (
                  <span className="acc-tag">{tr("Sin confirmar")}</span>
                ))}
            </div>
            {me.pendingEmail && (
              <p>
                {trNode("Falta confirmar {email}. Hasta entonces seguís con el correo de arriba.", {
                  email: <b className="acc-mail">{me.pendingEmail}</b>,
                })}
              </p>
            )}
          </div>
          <div className="acc-actions">
            {me.canVerifyEmail && (me.pendingEmail || needsVerify) && <ResendButton />}
            <button className="button" onClick={() => openModal(<EmailDialog />)}>
              {me.email ? tr("Cambiar correo") : tr("Agregar correo")}
            </button>
          </div>
        </div>
        <div className="acc-row">
          <div className="acc-copy">
            <strong>{tr("Contraseña")}</strong>
            <p>{tr("Al cambiarla se cierra tu sesión en los demás dispositivos.")}</p>
          </div>
          <div className="acc-actions">
            <button className="button" onClick={() => openModal(<PasswordDialog />)}>
              {tr("Cambiar contraseña")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
