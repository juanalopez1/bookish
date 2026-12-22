// Tu diario de un libro: cuándo lo empezaste, lo dejaste o lo terminaste, y las frases que guardaste, en orden.
import type { Post, Reading } from "../../../shared/types.ts";
import { EditPostDialog } from "../dialogs/PostDialogs.tsx";
import { useReadingActions } from "../dialogs/useReadingActions.tsx";
import { tr } from "../i18n/index.tsx";
import { bookOf, isOpen } from "../lib/books.ts";
import { fmtDay, localDay, readingSpan, spanText } from "../lib/dates.ts";
import { useApp } from "../state/app.ts";
import { LeftReason, leftText } from "./LeftText.tsx";
import { Quote } from "./PostCard.tsx";
import { Rating } from "./Stars.tsx";

// "at" ordena los hechos; "day" es la fecha que se muestra.
type Fact =
  | { at: string; kind: "start" | "end" | "left"; reading: Reading; day: string }
  | { at: string; kind: "quote"; quote: Post };

function factsOf(r: Reading, all: Reading[]) {
  const facts: Fact[] = [];
  if (r.startedAt || isOpen(r)) {
    // Si lo retomaste el mismo día que lo dejaste, el comienzo va después del abandono.
    const restarted = all.some((x) => x !== r && x.abandonedAt === r.startedAt && x.createdAt < r.createdAt);
    facts.push({
      at: r.startedAt ? r.startedAt + (restarted ? "T23:59:58.5" : "T00:00:00") : r.createdAt,
      kind: "start",
      reading: r,
      day: r.startedAt || localDay(r.createdAt),
    });
  }
  if (r.finishedAt) facts.push({ at: r.finishedAt + "T23:59:59", kind: "end", reading: r, day: r.finishedAt });
  if (r.abandonedAt) facts.push({ at: r.abandonedAt + "T23:59:58", kind: "left", reading: r, day: r.abandonedAt });
  return facts;
}

interface Props {
  readings: Reading[];
  quotes: Post[];
  onBack: () => void; // vuelve a la ficha después de editar
  onDeleteQuote: (id: string) => void;
}
export function BookJournal({ readings, quotes, onBack, onDeleteQuote }: Props) {
  const facts = [
    ...readings.flatMap((r) => factsOf(r, readings)),
    ...quotes.map((quote): Fact => ({ at: quote.createdAt, kind: "quote", quote })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  if (!facts.length) return null;
  return (
    <>
      <h3 className="bk-section">{tr("Tu diario de este libro")}</h3>
      <div className="journal">
        {facts.map((f) =>
          f.kind === "quote" ? (
            <QuoteFact key={f.quote.id} quote={f.quote} onBack={onBack} onDelete={onDeleteQuote} />
          ) : (
            <ReadingFact key={f.kind + f.reading.id} fact={f} onBack={onBack} />
          ),
        )}
      </div>
    </>
  );
}

function ReadingFact({
  fact: { kind, reading: r, day },
  onBack,
}: {
  fact: Extract<Fact, { reading: Reading }>;
  onBack: () => void;
}) {
  const { register } = useReadingActions();
  const span = kind === "end" && readingSpan(r.startedAt, r.finishedAt);
  return (
    <div className="jr-item">
      <span className={"jr-dot" + (kind === "left" ? " left" : "")} />
      <div>
        <strong>
          {kind === "start" ? tr("Empezaste a leerlo") : kind === "left" ? leftText(r) : tr("Lo terminaste")}
        </strong>{" "}
        <small className="quiet">
          {fmtDay(day)}
          {span && (
            <>
              {" · "}
              <b className="jr-span">{spanText(span)}</b>
            </>
          )}
          {r.reread && " " + tr("· relectura")}
        </small>{" "}
        {kind === "end" && <Rating rating={r.rating} loved={r.loved} />}{" "}
        <button className="text-btn" onClick={() => register(bookOf(r), { edit: r, after: onBack })}>
          {tr("Editar")}
        </button>
        {kind === "left" && <LeftReason reading={r} />}
      </div>
    </div>
  );
}

function QuoteFact({
  quote: q,
  onBack,
  onDelete,
}: {
  quote: Post;
  onBack: () => void;
  onDelete: (id: string) => void;
}) {
  const { openModal } = useApp();
  return (
    <div className="jr-item">
      <span className="jr-dot q" />
      <div>
        <Quote post={q} />
        <small className="quiet">
          {fmtDay(localDay(q.createdAt))}
          {q.page && " · " + tr("pág. {n}", { n: q.page })}
          {q.spoilers && " " + tr("· spoiler")}
        </small>{" "}
        <button className="text-btn" onClick={() => openModal(<EditPostDialog post={q} after={onBack} />)}>
          {tr("Editar")}
        </button>
        <button className="text-btn" onClick={() => confirm(tr("¿Borrar esta frase?")) && onDelete(q.id)}>
          {tr("Borrar")}
        </button>
      </div>
    </div>
  );
}
