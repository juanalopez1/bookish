// El botón "Agregar" y su menú.
import { MenuItem, useMenu } from "../components/Menu.tsx";
import { PlusButton } from "../components/PlusButton.tsx";
import { BookSearchDialog } from "../dialogs/BookSearchDialog.tsx";
import { useSaveQuote } from "../dialogs/PostDialogs.tsx";
import { useReadingActions } from "../dialogs/useReadingActions.tsx";
import { tr } from "../i18n/index.tsx";
import { useApp } from "../state/app.ts";

interface Props {
  className: string;
  buttonClass?: string;
}
export function AddMenu({ className, buttonClass }: Props) {
  const { openModal } = useApp();
  const { register } = useReadingActions();
  const saveQuote = useSaveQuote();
  const menu = useMenu();
  const addTo = (ownership: "owned" | "wishlist", title: string) =>
    openModal(<BookSearchDialog label={title} shelf={{ ownership, physicalStatus: "unread", format: "paper" }} />);
  return (
    <div className={className}>
      <PlusButton label={tr("Agregar")} className={buttonClass} {...menu.buttonProps} />
      <div className={"add-menu" + (menu.open ? " open" : "")} role="menu">
        <MenuItem icon="book" onClick={() => register()}>
          {tr("Registrar lectura")}
        </MenuItem>
        <MenuItem icon="quote" onClick={() => saveQuote()}>
          {tr("Guardar una frase")}
        </MenuItem>
        <MenuItem icon="plus" onClick={() => addTo("owned", tr("Sumar a mis libros"))}>
          {tr("Libro a mi estantería")}
        </MenuItem>
        <MenuItem icon="heart" onClick={() => addTo("wishlist", tr("Sumar a tu wishlist"))}>
          {tr("Libro a mi wishlist")}
        </MenuItem>
      </div>
    </div>
  );
}
