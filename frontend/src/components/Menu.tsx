// Los menús que se despliegan: el de los tres puntitos y el de "Agregar".
import { type ReactNode, useEffect, useRef, useState } from "react";
import { tr } from "../i18n/index.tsx";
import { Icon, type IconName } from "./Icon.tsx";

// Abre y cierra un menú. Se cierra al tocar en cualquier lado o con Escape.
export function useMenu() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!button.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return {
    open,
    buttonProps: {
      ref: button,
      type: "button" as const,
      "aria-haspopup": "menu" as const,
      "aria-expanded": open,
      onClick: () => setOpen(!open),
    },
  };
}

export function MoreMenu({ children }: { children: ReactNode }) {
  const menu = useMenu();
  return (
    <div className="more-wrap">
      <button className="action-btn more-btn" aria-label={tr("Más opciones")} {...menu.buttonProps}>
        <Icon name="more" />
      </button>
      <div className={"pop-menu" + (menu.open ? " open" : "")} role="menu">
        {children}
      </div>
    </div>
  );
}

export function MenuItem({
  icon,
  danger,
  onClick,
  children,
}: {
  icon: IconName;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" role="menuitem" className={danger ? "danger" : undefined} onClick={onClick}>
      <Icon name={icon} /> {children}
    </button>
  );
}
