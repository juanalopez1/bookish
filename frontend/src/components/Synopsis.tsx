// La sinopsis de un libro: muestra la original y la cambia por la traducción cuando llega.
import { useEffect, useState } from "react";
import { getLang, tr } from "../i18n/index.tsx";
import { api, ApiError } from "../lib/api.ts";

// Las que ya se tradujeron en esta visita, para no volver a pedirlas.
const translations = new Map<string, string>();

export function Synopsis({ bookKey, original }: { bookKey: string; original: string }) {
  const lang = getLang(),
    id = lang + bookKey;
  const [translated, setTranslated] = useState(translations.get(id) || "");
  const [note, setNote] = useState("");
  const [showOriginal, setShowOriginal] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (translations.has(id)) return;
    let closed = false;
    const slow = setTimeout(() => setNote(tr("Traduciendo la sinopsis…")), 500);
    api<{ text: string }>(`/api/synopsis?id=${encodeURIComponent(bookKey)}&lang=${lang}`).then(
      ({ text }) => {
        translations.set(id, text); // "" quiere decir que ya estaba en tu idioma
        clearTimeout(slow);
        if (closed) return;
        setNote("");
        setTranslated(text);
        setFull(false);
      },
      (e) => {
        clearTimeout(slow);
        // 404: el servidor de tu compu no traduce, así que queda la original sin aviso.
        const quiet = e instanceof ApiError && e.status === 404;
        if (!closed) setNote(quiet ? "" : tr("No pudimos traducir esta sinopsis por ahora."));
      },
    );
    return () => {
      closed = true;
      clearTimeout(slow);
    };
  }, [id]);

  const isTranslation = !!translated && !showOriginal,
    text = isTranslation ? translated : original,
    label = isTranslation ? tr("Traducción automática") : note;
  const swap = () => {
    setShowOriginal(!showOriginal);
    setFull(false);
  };
  return (
    <div>
      <p className={"synopsis" + (full ? " full" : "")}>{text}</p>
      {text.length > 320 && (
        <button className="text-btn" onClick={() => setFull(!full)}>
          {full ? tr("Leer menos") : tr("Leer más")}
        </button>
      )}
      {(label || translated) && (
        <div className="syn-note" role="status">
          {label && <span>{label}</span>}
          {translated && (
            <button className="text-btn" onClick={swap}>
              {showOriginal ? tr("Ver traducción") : tr("Ver original")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
