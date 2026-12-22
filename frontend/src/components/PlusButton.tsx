// El "+" redondo y verde de la pantalla Listas, para crear una.
import type { ComponentProps } from "react";
import { Icon } from "./Icon.tsx";

// label dice qué agrega: aparece al pasar el mouse y lo leen los lectores de pantalla.
type Props = Omit<ComponentProps<"button">, "children" | "className" | "aria-label" | "title"> & { label: string };
export function PlusButton({ label, ...props }: Props) {
  return (
    <button type="button" {...props} className="plus-btn" aria-label={label} title={label}>
      <Icon name="plus" size={22} />
    </button>
  );
}
