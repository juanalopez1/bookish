// Diario: tus lecturas y tus frases, de la más nueva a la más vieja.
import { activityCards } from "../components/Activity.tsx";
import { Empty, Heading } from "../components/Heading.tsx";
import { ReadingNow } from "../components/ReadingNow.tsx";
import { useReadingActions } from "../dialogs/useReadingActions.tsx";
import { tr } from "../i18n/index.tsx";
import { useApp, useMe } from "../state/app.ts";

export function DiaryPage() {
  const { readings, posts } = useApp();
  const me = useMe();
  const { register } = useReadingActions();
  const quotes = posts.filter((p) => p.kind === "quote"),
    entries = activityCards(
      readings.map((r) => ({ ...r, user: me })),
      quotes.map((p) => ({ ...p, user: me })),
    );
  return (
    <>
      <Heading
        kicker={tr("TUS PÁGINAS")}
        title={tr("Diario lector")}
        text={tr("Cada lectura, con su propia historia.")}
      />
      <ReadingNow withHeading />
      {entries.length ? (
        entries
      ) : (
        <Empty
          emoji="✍️"
          title={tr("Todavía no hay entradas")}
          text={tr("Registrá una lectura o guardá una frase mientras leés.")}
        >
          <button className="button primary" onClick={() => register()}>
            {tr("Registrar mi primera lectura")}
          </button>
        </Empty>
      )}
    </>
  );
}
