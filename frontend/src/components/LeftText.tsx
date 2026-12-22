// "Lo dejaste en la pág. 120, después de 3 días": cómo quedó un libro abandonado.
import type { Reading } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { fmtDay, readingSpan } from "../lib/dates.ts";

export function leftText(r: Reading, mine = true) {
  const span = readingSpan(r.startedAt, r.abandonedAt),
    page = r.abandonedPage ? " " + tr("en la pág. {n}", { n: r.abandonedPage }) : "";
  let after = "";
  if (span === tr("el mismo día")) after = tr(mine ? "el mismo día que lo empezaste" : "el mismo día que lo empezó");
  else if (span) after = tr("después de {span}", { span });
  else if (!page) after = tr("el {date}", { date: fmtDay(r.abandonedAt) });
  return tr(mine ? "Lo dejaste" : "Lo dejó") + page + (after && (page ? ", " : " ") + after);
}

export function LeftReason({ reading }: { reading: Reading }) {
  return reading.abandonedReason ? <div className="left-why">{reading.abandonedReason}</div> : null;
}
