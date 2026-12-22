// En el celu: la barra de arriba y los botones de abajo.
import { AvatarFace } from "../components/Avatar.tsx";
import { Icon } from "../components/Icon.tsx";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";
import { AddMenu } from "./AddMenu.tsx";
import { NavButton } from "./NavButton.tsx";
import { Brand } from "./Sidebar.tsx";

export function MobileHead() {
  const { me, goTo } = useApp();
  return (
    <header className="mobile-head">
      <button className="brand" onClick={() => goTo("home")}>
        <Brand />
      </button>
      <button className="avatar" aria-label={tr("Mi perfil")} onClick={() => goTo("profile")}>
        {me && <AvatarFace user={me} />}
      </button>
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
      <AddMenu className="add-wrap add-wrap-m" buttonClass="add-fab" label={tr("Agregar")}>
        <Icon name="plus" size={24} />
      </AddMenu>
      <NavButton page="shelf" label={tr("Mis libros")}>
        <Icon name="shelf" size={22} />
      </NavButton>
      <NavButton page="wishlist" label={tr("Wishlist")}>
        <Icon name="heart" size={22} />
      </NavButton>
    </nav>
  );
}
