// Lecturas y publicaciones de una persona, mezcladas y de la más nueva a la más vieja.
import type { Post, Reading } from "../../../shared/types.ts";
import { PostCard } from "./PostCard.tsx";
import { ReadingCard } from "./ReadingCard.tsx";

interface Options {
  onChange?: () => void;
  max?: number;
}
export function activityCards(readings: Reading[], posts: Post[], { onChange, max }: Options = {}) {
  return [
    ...readings.map((r) => ({ at: r.createdAt, card: <ReadingCard key={r.id} reading={r} onChange={onChange} /> })),
    ...posts.map((p) => ({ at: p.createdAt, card: <PostCard key={p.id} post={p} onChange={onChange} /> })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, max)
    .map((x) => x.card);
}
