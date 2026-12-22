// Estrellas y corazón: mostrarlos y elegirlos.
import { useEffect, useState } from "react";
import { tr } from "../i18n/index.tsx";
import { decimal } from "../lib/dates.ts";
import { reduceMotion } from "../lib/motion.ts";
import { Icon } from "./Icon.tsx";

const FIVE = [1, 2, 3, 4, 5];
const fill = (n: number, i: number) => (n >= i ? "on" : n === i - 0.5 ? "half" : "");

export function Stars({ value }: { value: number }) {
  if (!value) return null;
  return (
    <span className="stars" aria-label={tr("{n} de 5", { n: decimal(value) })}>
      {FIVE.map((i) => (
        <i key={i} className={`st ${fill(value, i)}`} style={{ "--k": i }}>
          ★
        </i>
      ))}
    </span>
  );
}

// El corazón del libro va aparte de las estrellas y del "me gusta" que otras personas le dan a la entrada.
export function Rating({ rating, loved }: { rating: number; loved?: boolean }) {
  return (
    <>
      <Stars value={+rating} />
      {loved && (
        <span className="loved" role="img" aria-label={tr("Con corazón")}>
          <Icon name="heartFill" />
        </span>
      )}
    </>
  );
}

// Una animación corta: queda prendida un ratito después de llamar a start().
function usePop(ms: number) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!count) return;
    const timer = setTimeout(() => setCount(0), ms);
    return () => clearTimeout(timer);
  }, [count, ms]);
  return { popping: count > 0, count, start: () => !reduceMotion() && setCount((n) => n + 1) };
}

export function StarPicker({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const pop = usePop(900);
  const shown = hover ?? value;
  const star = (n: number, side: string, label: string) => (
    <button
      type="button"
      className={side}
      aria-label={label}
      onMouseOver={() => setHover(n)}
      onClick={() => {
        // Tocar la misma puntuación la saca.
        const next = value === n ? 0 : n;
        setHover(null);
        if (next) pop.start();
        onPick(next);
      }}
    />
  );
  return (
    <div className="star-picker" role="group" aria-label={tr("Tu puntuación")} onMouseLeave={() => setHover(null)}>
      {FIVE.map((i) => (
        <span
          key={i}
          className={`star ${fill(shown, i)}${pop.popping && i <= Math.ceil(shown) ? " pop" : ""}`}
          style={{ "--k": i - 1 }}
        >
          ★{star(i - 0.5, "hl", tr("{n} estrellas", { n: decimal(i - 0.5) }))}
          {star(i, "hr", tr(i === 1 ? "{n} estrella" : "{n} estrellas", { n: i }))}
        </span>
      ))}
      <span key={pop.count} className={"rate-val" + (pop.popping ? " roll" : "")}>
        {shown ? decimal(shown) + " / 5" : tr("Sin puntuar")}
      </span>
    </div>
  );
}

export function LoveButton({ loved, onToggle }: { loved: boolean; onToggle: (loved: boolean) => void }) {
  const pop = usePop(600);
  return (
    <button
      type="button"
      className={"love-btn" + (pop.popping ? " pop" : "")}
      aria-pressed={loved}
      aria-label={tr("Ponerle un corazón")}
      title={tr("Ponerle un corazón")}
      onClick={() => {
        if (!loved) pop.start();
        onToggle(!loved);
      }}
    >
      <Icon name="heartFill" />
    </button>
  );
}
