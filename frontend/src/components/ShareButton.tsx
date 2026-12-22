// "Compartir": en el celu abre el menú para mandar el enlace; en la compu lo copia.
import { tr } from "../i18n/index.tsx";
import { errorText } from "../lib/api.ts";
import { useApp } from "../state/app.ts";

interface Props {
  title: string;
  address: string; // la parte de la dirección que va después de la barra, como "#lista-123"
  className: string;
}
export function ShareButton({ title, address, className }: Props) {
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
    <button type="button" className={className} onClick={share}>
      {tr("Compartir")}
    </button>
  );
}
