// El lugar del medio, donde se ve la página actual.
import { useLayoutEffect, useRef } from "react";
import { useApp } from "../state/app.ts";

export function PageView() {
  const { view } = useApp();
  const box = useRef<HTMLDivElement>(null);
  // Las tarjetas entran una detrás de otra: --i es el turno de cada una.
  useLayoutEffect(() => {
    box.current
      ?.querySelectorAll<HTMLElement>(".activity-card,.shelf-book,.now-card,.list-card,.start-card")
      .forEach((card, i) => card.style.setProperty("--i", String(Math.min(i, 12))));
  }, [view]);
  useLayoutEffect(() => {
    if (view) scrollTo(0, view.scroll);
  }, [view?.visit]);
  return (
    <div className={"main-inner" + (view?.entering ? " enter" : "")} key={view?.visit} ref={box}>
      {view?.content}
    </div>
  );
}
