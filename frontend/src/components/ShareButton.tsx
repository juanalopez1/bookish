// "Compartir": en el celu abre el menú para mandar el enlace; en la compu lo copia.
import { tr } from "../i18n/index.tsx";
import { errorText } from "../lib/api.ts";
import { useApp } from "../state/app.ts";
import { Icon } from "./Icon.tsx";

interface Props {
  title: string;
  address: string; // la parte de la dirección que va después de la barra, como "#lista-123"
  className: string;
  icon?: boolean; // true: solo el dibujo, sin la palabra
}
export function ShareButton({ title, address, className, icon }: Props) {
  const { toast } = useApp();
  const share = async () => {
    const url = location.origin + "/" + address;
    if (navigator.share) return navigator.share({ title, url }).catch(() => {});
    try {
      await navigator.clipboard?.writeText(url);
      toast(tr("Link copiado"));
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <button
      type="button"
      className={className}
      aria-label={icon ? tr("Compartir") : undefined}
      title={icon ? tr("Compartir") : undefined}
      onClick={share}
    >
      {icon ? <Icon name="share" /> : tr("Compartir")}
    </button>
  );
}
