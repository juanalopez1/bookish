// El "+" redondo y verde: el mismo en toda la app para agregar o crear algo.
import type { ComponentProps } from "react";
import { Icon } from "./Icon.tsx";

// label dice qué agrega: aparece al pasar el mouse y lo leen los lectores de pantalla.
type Props = Omit<ComponentProps<"button">, "children" | "aria-label" | "title"> & { label: string };
export function PlusButton({ label, className = "", ...props }: Props) {
  return (
    <button type="button" {...props} className={("plus-btn " + className).trim()} aria-label={label} title={label}>
      <Icon name="plus" size={22} />
    </button>
  );
}

// El mismo dibujo, más chico, adentro de algo que ya se toca entero.
export function PlusMark({ inChip }: { inChip?: boolean }) {
  return (
    <span className={"plus-btn plus-mark" + (inChip ? " in-chip" : "")}>
      <Icon name="plus" size={inChip ? 13 : 18} />
    </span>
  );
}
