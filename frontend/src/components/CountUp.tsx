// Un número que sube contando hasta su valor.
import { useEffect, useRef } from "react";
import { decimal } from "../lib/dates.ts";
import { reduceMotion } from "../lib/motion.ts";

export function CountUp({
  value,
  decimals = 0,
  ms = 800,
  id,
}: {
  value: number;
  decimals?: number;
  ms?: number;
  id?: string;
}) {
  const box = useRef<HTMLElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    const el = box.current!,
      from = shown.current,
      write = (v: number) => {
        shown.current = v;
        el.textContent = decimals ? decimal(v.toFixed(decimals)) : String(Math.round(v));
      };
    if (reduceMotion() || from === value) {
      write(value);
      return;
    }
    let frame = 0;
    const start = performance.now(),
      step = (now: number) => {
        const done = Math.min(1, Math.max(0, now - start) / ms);
        write(done === 1 ? value : from + (value - from) * (1 - Math.pow(1 - done, 3)));
        if (done < 1) frame = requestAnimationFrame(step);
      };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, ms]);
  return <strong ref={box} id={id} />;
}
