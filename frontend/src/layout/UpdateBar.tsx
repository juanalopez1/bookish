// El aviso de que hay una versión nueva de la app.
import { useState } from "react";
import { tr } from "../i18n/index.tsx";
import { applyUpdate, hideUpdate, usePwa } from "../lib/pwa.ts";

export function UpdateBar() {
  const { updateReady } = usePwa();
  const [updating, setUpdating] = useState(false);
  if (!updateReady) return null;
  return (
    <div className="update-bar" role="status">
      <span>{tr("Hay una versión nueva de Bookish")}</span>
      <button
        className="button primary"
        onClick={() => {
          setUpdating(true);
          applyUpdate();
        }}
      >
        {updating ? tr("Actualizando…") : tr("Actualizar")}
      </button>
      <button className="text-btn" onClick={hideUpdate}>
        {tr("Después")}
      </button>
    </div>
  );
}
