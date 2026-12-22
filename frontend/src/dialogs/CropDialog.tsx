// Encuadrar una foto antes de subirla: se mueve arrastrando y se acerca con la barra.
// La foto siempre cubre todo el recorte, y se achica acá, antes de mandarla.
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import type { OwnUser, PhotoKind } from "../../../shared/types.ts";
import { CloseButton, Dialog, DialogForm } from "../components/Dialog.tsx";
import { photoName } from "../components/ProfilePhotos.tsx";
import { tr } from "../i18n/index.tsx";
import { api } from "../lib/api.ts";
import { useApp } from "../state/app.ts";

const SIZE = { avatar: { w: 400, h: 400 }, banner: { w: 1200, h: 400 } }; // en píxeles
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-20, 0],
  ArrowRight: [20, 0],
  ArrowUp: [0, -20],
  ArrowDown: [0, 20],
};
// Qué punto de la foto queda en el centro, sin que se vea un borde vacío.
const keepInside = (center: number, view: number, size: number) =>
  Math.min(1 - view / size / 2, Math.max(view / size / 2, center));

export function CropDialog({ kind, image }: { kind: PhotoKind; image: HTMLImageElement }) {
  const { setMe, refresh, toast } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [uploading, setUploading] = useState(false);
  const { w, h } = SIZE[kind],
    scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * zoom,
    width = image.naturalWidth * scale,
    height = image.naturalHeight * scale,
    x = keepInside(center.x, w, width),
    y = keepInside(center.y, h, height);

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    // Fondo blanco: las fotos con transparencia se guardan en JPEG, que no la tiene.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(image, w / 2 - x * width, h / 2 - y * height, width, height);
  });
  useEffect(() => () => URL.revokeObjectURL(image.src), [image]);

  const move = (dx: number, dy: number) =>
    setCenter((c) => ({
      x: keepInside(keepInside(c.x, w, width) - dx / width, w, width),
      y: keepInside(keepInside(c.y, h, height) - dy / height, h, height),
    }));
  const onDrag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const k = w / e.currentTarget.clientWidth;
    move(e.movementX * k, e.movementY * k);
  };
  const onKey = (e: KeyboardEvent) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    move(...step);
  };
  const save = async () => {
    setUploading(true);
    try {
      const data = canvas.current!.toDataURL("image/jpeg", 0.85).split(",")[1];
      setMe((await api<{ user: OwnUser }>("/api/photo", { method: "PUT", body: { kind, data } })).user);
    } finally {
      setUploading(false);
    }
    refresh();
    toast(kind === "avatar" ? tr("Foto de perfil actualizada") : tr("Banner actualizado"));
  };

  return (
    <Dialog title={kind === "avatar" ? tr("Encuadrá tu foto") : tr("Encuadrá tu banner")} eyebrow={tr("TU PERFIL")}>
      <DialogForm onSubmit={save}>
        <canvas
          ref={canvas}
          className={"crop crop-" + kind}
          width={w}
          height={h}
          tabIndex={0}
          role="img"
          aria-label={tr("Tu {photo}. Movela arrastrando o con las flechas.", { photo: photoName(kind) })}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={onDrag}
          onKeyDown={onKey}
        />
        <div className="field">
          <label htmlFor="crop-zoom">{tr("Acercar")}</label>
          <input
            id="crop-zoom"
            type="range"
            min="1"
            max="4"
            step="0.01"
            value={zoom}
            onChange={(e) => setZoom(+e.target.value)}
          />
        </div>
        <p className="photo-note">
          {tr(
            "La ven las demás personas de Bookish. Antes de publicarla pasa por un filtro automático que rechaza fotos ofensivas.",
          )}
        </p>
        <div className="modal-actions">
          <CloseButton>{tr("Cancelar")}</CloseButton>
          <button className="button primary" disabled={uploading}>
            {uploading ? tr("Revisando la foto…") : tr("Guardar")}
          </button>
        </div>
      </DialogForm>
    </Dialog>
  );
}
