// Instalar la app: usa la ventana del navegador o explica los pasos en iPhone y iPad.
import { useEffect } from "react";
import { Dialog } from "../components/Dialog.tsx";
import { Icon } from "../components/Icon.tsx";
import { tr } from "../i18n/index.tsx";
import { isIOS, promptInstall, whenInstalled } from "../lib/pwa.ts";
import { useApp } from "../state/app.ts";

export function useInstall() {
  const { openModal, toast } = useApp();
  return async () => {
    const accepted = await promptInstall();
    if (accepted === false) toast(tr("Cuando quieras, la instalás desde el menú de tu cuenta."));
    if (accepted !== null) return;
    if (isIOS()) openModal(<InstallSteps />);
    else toast(tr("Tu navegador no permite instalarla desde acá. Probá con Chrome."));
  };
}
export function useInstallNotice(toast: (text: string) => void) {
  useEffect(() => whenInstalled(() => toast(tr("¡Bookish quedó instalada!"))));
}

function InstallSteps() {
  return (
    <Dialog title={tr("Instalar Bookish")} eyebrow={tr("EN TU IPHONE O IPAD")}>
      <ol className="ios-steps">
        <li>
          <span>1</span>
          <div>
            {tr("Abrí Bookish en")} <strong>Safari</strong>.
          </div>
        </li>
        <li>
          <span>2</span>
          <div>
            {tr("Tocá el botón")} <strong>{tr("Compartir")}</strong> <Icon name="share" size={20} />{" "}
            {tr("(abajo en el iPhone, arriba en el iPad).")}
          </div>
        </li>
        <li>
          <span>3</span>
          <div>
            {tr("Deslizá y tocá")} <strong>{tr("Agregar a pantalla de inicio")}</strong>.
          </div>
        </li>
        <li>
          <span>4</span>
          <div>
            {tr("Tocá")} <strong>{tr("Agregar")}</strong>. <span>{tr("¡Listo! Bookish queda como un ícono más.")}</span>
          </div>
        </li>
      </ol>
      <p className="quiet">{tr("Es una app web: no pasa por la App Store ni pide permisos del teléfono.")}</p>
    </Dialog>
  );
}
