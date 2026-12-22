// Ver tu foto o banner, reportar el de otra persona y, para quien administra, revisar los reportes.
import { useState } from "react";
import type { OwnUser, PhotoKind, PhotoReports } from "../../../shared/types.ts";
import { Dialog, DialogActions, DialogForm } from "../components/Dialog.tsx";
import { Icon } from "../components/Icon.tsx";
import { photoName, usePickPhoto, useRemoveOwnPhoto } from "../components/ProfilePhotos.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { useApp, useMe } from "../state/app.ts";

export function PhotoDialog({ kind }: { kind: PhotoKind }) {
  const { closeModal } = useApp();
  const me = useMe();
  const pick = usePickPhoto();
  const remove = useRemoveOwnPhoto();
  return (
    <Dialog title={kind === "avatar" ? tr("Foto de perfil") : tr("Banner")} eyebrow={tr("TU PERFIL")}>
      <img
        className={"photo-now photo-now-" + kind}
        src={me[kind] || undefined}
        alt={tr("Tu {photo}", { photo: photoName(kind) })}
      />
      <div className="modal-actions">
        <button type="button" className="button danger" onClick={async () => (await remove(kind)) && closeModal()}>
          <Icon name="trash" /> {tr("Borrar")}
        </button>
        <button type="button" className="button primary" onClick={() => pick(kind)}>
          {tr("Cambiar")}
        </button>
      </div>
    </Dialog>
  );
}

export function ReportPhotoDialog({ kind, username }: { kind: PhotoKind; username: string }) {
  const { toast } = useApp();
  const report = async (data: FormData) => {
    await api("/api/reports", { method: "POST", body: { kind, username, reason: data.get("reason") } });
    toast(tr("Gracias, ya nos llegó tu reporte"));
  };
  return (
    <Dialog title={tr("Reportar {photo}", { photo: photoName(kind) })} eyebrow={"@" + username.toUpperCase()}>
      <DialogForm onSubmit={report}>
        <p className="photo-note">{tr("Vamos a revisarla. La otra persona no se entera de quién la reportó.")}</p>
        <div className="field">
          <label htmlFor="report-reason">{tr("¿Qué tiene de malo? (opcional)")}</label>
          <textarea id="report-reason" name="reason" maxLength={300} />
        </div>
        <DialogActions submit={tr("Reportar")} />
      </DialogForm>
    </Dialog>
  );
}

export const loadReports = async () => (await api<{ items: PhotoReports[] }>("/api/reports")).items;

export function ReportsDialog({ reports }: { reports: PhotoReports[] }) {
  const { setMe, refresh, closeModal, toast } = useApp();
  const [items, setItems] = useState(reports);
  const [busy, setBusy] = useState(false);
  const resolve = async (path: string, body: object, done = "") => {
    setBusy(true);
    try {
      setMe((await api<{ user: OwnUser }>(path, { method: "DELETE", body })).user);
      refresh();
      const left = await loadReports();
      setItems(left);
      if (!left.length) closeModal();
      if (done || !left.length) toast(done || tr("No quedan fotos reportadas"));
    } catch (e) {
      toast(errorText(e));
    }
    setBusy(false);
  };
  return (
    <Dialog title={tr("Fotos reportadas")} eyebrow={tr("ADMINISTRACIÓN")}>
      {items.map((x) => (
        <article className="report-item" key={x.photo}>
          <img className={"photo-now photo-now-" + x.kind} src={x.photo} alt={photoName(x.kind)} />
          <div>
            <strong>{x.user?.displayName}</strong>{" "}
            <small>
              @{x.user?.username} · {photoName(x.kind)}
            </small>
          </div>
          {x.reports.map((r, i) => (
            <p className="photo-note" key={i}>
              @{r.user?.username}: {r.reason || tr("sin motivo")}
            </p>
          ))}
          <div className="modal-actions">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => resolve("/api/reports", { photo: x.photo })}
            >
              {tr("Está bien, dejarla")}
            </button>
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() =>
                resolve(
                  "/api/photo",
                  { kind: x.kind, username: x.user?.username, photo: x.photo },
                  tr("Listo, la sacamos"),
                )
              }
            >
              {tr("Sacarla")}
            </button>
          </div>
        </article>
      ))}
    </Dialog>
  );
}
