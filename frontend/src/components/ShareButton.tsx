// "Compartir": en el celu abre el menú para mandar el enlace; en la compu lo copia.
import { tr } from "../i18n/index.tsx";
import { errorText } from "../lib/api.ts";
import { useApp } from "../state/app.ts";
import { Icon } from "./Icon.tsx";

interface Props {
  title: string;
  address: string; // la parte de la dirección que va después de la barra, como "#lista-123"
}
export function ShareButton({ title, address }: Props) {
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
      className="icon-btn share-icon"
      aria-label={tr("Compartir")}
      title={tr("Compartir")}
      onClick={share}
    >
      <Icon name="share" />
    </button>
  );
}
