// En el celu: la barra de arriba y los botones de abajo.
import { AvatarFace } from "../components/Avatar.tsx";
import { Icon } from "../components/Icon.tsx";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";
import { NavButton } from "./NavButton.tsx";
import { Brand } from "./Sidebar.tsx";

export function MobileHead() {
  const { me, goTo } = useApp();
  return (
    <header className="mobile-head">
      <button className="brand" onClick={() => goTo("home")}>
        <Brand />
      </button>
      <div className="mobile-head-tools">
        <button
          className="icon-btn"
          aria-label={tr("Configuración")}
          title={tr("Configuración")}
          onClick={() => goTo("settings")}
        >
          <Icon name="gear" size={22} />
        </button>
        <button className="avatar" aria-label={tr("Mi perfil")} onClick={() => goTo("profile")}>
          {me && <AvatarFace user={me} />}
        </button>
      </div>
    </header>
  );
}

export function MobileNav() {
  return (
    <nav className="mobile-nav">
      <NavButton page="home" label={tr("Inicio")}>
        <Icon name="home" size={22} />
      </NavButton>
      <NavButton page="diary" label={tr("Diario")}>
        <Icon name="diary" size={22} />
      </NavButton>
      <NavButton page="discover" label={tr("Gente")}>
        <Icon name="users" size={22} />
      </NavButton>
      <NavButton page="shelf" label={tr("Mis libros")}>
        <Icon name="shelf" size={22} />
      </NavButton>
      <NavButton page="wishlist" label={tr("Wishlist")}>
        <Icon name="heart" size={22} />
      </NavButton>
    </nav>
  );
}
