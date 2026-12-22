// Me gusta, comentarios y textos con spoilers: lo que comparten lecturas y publicaciones.
import { type FormEvent, type ReactNode, type Ref, useState } from "react";
import type { Comment } from "../../../shared/types.ts";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { useApp, useMe } from "../state/app.ts";
import { PersonName } from "./Avatar.tsx";
import { Icon } from "./Icon.tsx";

export function LikeButton({
  path,
  likes,
  liked,
  onChange,
}: {
  path: string;
  likes: number;
  liked: boolean;
  onChange: () => void;
}) {
  const { toast } = useApp();
  const [pop, setPop] = useState(false);
  const toggle = async () => {
    try {
      await api(path, { method: "POST" });
      setPop(true);
      onChange();
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <button
      className={"action-btn" + (liked ? " liked" : "") + (pop ? " pop" : "")}
      aria-label={tr("Me gusta, {n}", { n: likes || 0 })}
      onClick={toggle}
    >
      <Icon name={liked ? "heartFill" : "heart"} />
      <span>{likes || 0}</span>
    </button>
  );
}

export function CommentButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button className="action-btn" aria-label={tr("Comentarios, {n}", { n: count })} onClick={onClick}>
      <Icon name="comment" />
      <span>{count}</span>
    </button>
  );
}

// Los últimos tres comentarios y el lugar para escribir otro.
export function Comments({
  path,
  comments,
  inputRef,
  onChange,
}: {
  path: string;
  comments: Comment[];
  inputRef: Ref<HTMLInputElement>;
  onChange: () => void;
}) {
  const { toast } = useApp();
  const me = useMe();
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget,
      text = String(new FormData(form).get("text"));
    if (!text.trim()) return;
    try {
      await api(path, { method: "POST", body: { text } });
      form.reset();
      onChange();
    } catch (err) {
      toast(errorText(err));
    }
  };
  const remove = async (c: Comment) => {
    if (!confirm(tr("¿Borrar tu comentario?"))) return;
    try {
      await api("/api/comments/" + c.id, { method: "DELETE" });
      onChange();
    } catch (err) {
      toast(errorText(err));
    }
  };
  return (
    <div className="comments">
      {comments.slice(-3).map((c) => (
        <div className="comment" key={c.id}>
          {c.userId === me.id && (
            <button className="comment-del" aria-label={tr("Borrar comentario")} onClick={() => remove(c)}>
              ×
            </button>
          )}
          <PersonName user={c.user} suffix=":" /> {c.text}
        </div>
      ))}
      <form className="comment-form" onSubmit={submit}>
        <input ref={inputRef} name="text" placeholder={tr("Dejá un comentario…")} maxLength={800} />
        <button>{tr("Enviar")}</button>
      </form>
    </div>
  );
}

export function Spoiler({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="spoiler">
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
