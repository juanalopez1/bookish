// El menú de la izquierda, en pantallas grandes.
import { AvatarFace } from "../components/Avatar.tsx";
import { Icon, type IconName } from "../components/Icon.tsx";
import { Logo } from "../components/Logo.tsx";
import { useInstall } from "../dialogs/InstallSteps.tsx";
import { tr } from "../i18n/index.tsx";
import { usePwa } from "../lib/pwa.ts";
import { type AppState, useApp } from "../state/app.ts";
import { NavButton } from "./NavButton.tsx";

export function Brand() {
  return (
    <>
      <Logo />
      <span>bookish</span>
    </>
  );
}

function NavItem({ page, icon, label }: { page: Parameters<AppState["goTo"]>[0]; icon: IconName; label: string }) {
  return (
    <NavButton page={page} className="nav-item">
      <span>
        <Icon name={icon} size={20} />
      </span>{" "}
      {label}
    </NavButton>
  );
}

export function Sidebar() {
  const { me, goTo } = useApp();
  const { canInstall } = usePwa();
  const install = useInstall();
  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="/"
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return; // en otra pestaña, como cualquier enlace
          e.preventDefault();
          goTo("home");
        }}
      >
        <Brand />
      </a>
      <div className="side-label">{tr("TU ESPACIO")}</div>
      <nav>
        <NavItem page="home" icon="home" label={tr("Inicio")} />
        <NavItem page="diary" icon="diary" label={tr("Diario")} />
        <NavItem page="shelf" icon="shelf" label={tr("Mis libros")} />
        <NavItem page="wishlist" icon="heart" label={tr("Wishlist")} />
      </nav>
      <div className="side-label social-label">{tr("COMUNIDAD")}</div>
      <NavItem page="discover" icon="users" label={tr("Gente")} />
      <NavItem page="profile" icon="user" label={tr("Mi perfil")} />
      <div className="sidebar-bottom">
        <div className="user-chip">
          <button className="user-chip-link" onClick={() => goTo("profile")}>
            <span className="avatar">
              <AvatarFace user={me} />
            </span>
            <span className="user-chip-copy">
              <strong>{me ? me.displayName : "Bookish"}</strong>
              <small>@{me ? me.username : "libros"}</small>
            </span>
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
        {canInstall && (
          <button className="button install-btn" onClick={install}>
            {tr("Instalar app")}
          </button>
        )}
        <div className="tiny">{tr("Tu rinconcito entre páginas")}</div>
      </div>
    </aside>
  );
}
