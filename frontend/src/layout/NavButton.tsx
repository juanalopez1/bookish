// Un botón que lleva a una página y se marca cuando estás ahí.
import type { ReactNode } from "react";
import { type AppState, useApp } from "../state/app.ts";

export function NavButton({
  page,
  className,
  label,
  children,
}: {
  page: Parameters<AppState["goTo"]>[0];
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  const { page: current, goTo } = useApp();
  // Las listas son parte de "Mis libros".
  const active = page === (current === "list" || current === "lists" ? "shelf" : current);
  return (
    <button
      className={[className, active && "active"].filter(Boolean).join(" ") || undefined}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={() => goTo(page)}
    >
      {children}
    </button>
  );
}
