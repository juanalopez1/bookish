// Títulos de página y avisos de "todavía no hay nada".
import type { ReactNode } from "react";
import { tr } from "../i18n/index.tsx";

export function Heading({
  kicker,
  title,
  text = "",
  children,
}: {
  kicker: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{kicker}</div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      {children}
    </div>
  );
}

export function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Empty({
  emoji,
  title,
  text,
  children,
}: {
  emoji: string;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-emoji">{emoji}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function PageError({ text }: { text: string }) {
  return (
    <Empty emoji="☁️" title={tr("Uy, algo pasó")} text={text}>
      <button className="button" onClick={() => location.reload()}>
        {tr("Volver a intentar")}
      </button>
    </Empty>
  );
}
