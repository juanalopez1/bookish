// Una publicación: una frase guardada, una nota o un reposteo.
import { useRef } from "react";
import type { Book, Post } from "../../../shared/types.ts";
import { EditPostDialog, RepostDialog } from "../dialogs/PostDialogs.tsx";
import { tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { when } from "../lib/dates.ts";
import { useApp, useMe } from "../state/app.ts";
import { Avatar, PersonName } from "./Avatar.tsx";
import { CommentButton, Comments, LikeButton, Spoiler } from "./Comments.tsx";
import { BookTitle, Cover } from "./Cover.tsx";
import { Icon } from "./Icon.tsx";
import { MenuItem, MoreMenu } from "./Menu.tsx";

export function Quote({ post }: { post: Post }) {
  const me = useMe();
  const text = <blockquote>{post.text}</blockquote>;
  if (!post.spoilers || post.userId === me.id) return text;
  return <Spoiler summary={tr("Frase con spoilers · tocá para verla")}>{text}</Spoiler>;
}

function SharedBook({ book, page }: { book: Book | null; page?: string }) {
  if (!book) return null;
  return (
    <div className="shared-book">
      <Cover book={book} link />
      <div>
        <BookTitle book={book} />
        <small>
          {book.author}
          {page && " · " + tr("pág. {n}", { n: page })}
        </small>
      </div>
    </div>
  );
}

function Content({ post, shared }: { post: Post; shared?: boolean }) {
  if (post.kind === "quote")
    return (
      <>
        <Quote post={post} />
        <SharedBook book={post.book} page={post.page} />
      </>
    );
  return (
    <>
      <div className={shared ? "shared-note" : "post-note"}>{post.text}</div>
      <SharedBook book={post.book} />
    </>
  );
}

function SharedPost({ post }: { post: Post }) {
  return (
    <div className="shared-post">
      <div className="shared-by">
        <Avatar user={post.user} />
        <div>
          <PersonName user={post.user} />
          <small>@{post.user?.username}</small>
        </div>
      </div>
      <Content post={post} shared />
    </div>
  );
}

export function PostCard({ post: p, onChange }: { post: Post; onChange?: () => void }) {
  const { openModal, refresh, toast } = useApp();
  const me = useMe();
  const commentBox = useRef<HTMLInputElement>(null);
  const user = p.user || me,
    changed = onChange || refresh;
  const repost = async () => {
    try {
      openModal(<RepostDialog post={(await api<{ post: Post }>("/api/posts/" + p.id)).post} />);
    } catch (e) {
      toast(errorText(e));
    }
  };
  const remove = async () => {
    if (!confirm(tr("¿Borrar esta publicación?"))) return;
    try {
      await api("/api/posts/" + p.id, { method: "DELETE" });
      toast(tr("Publicación borrada"));
      changed();
    } catch (e) {
      toast(errorText(e));
    }
  };
  return (
    <article className={"activity-card post-card" + (p.kind === "quote" ? " quote-card" : "")}>
      <div className="activity-top">
        <Avatar user={user} />
        <div className="activity-by">
          <PersonName user={user} />{" "}
          {p.kind === "repost" ? tr("reposteó") : p.kind === "quote" ? tr("guardó una frase") : tr("compartió algo")}
          <small>
            {when(p.createdAt)}
            {p.spoilers && " " + tr("· Spoiler")}
          </small>
        </div>
        {p.kind !== "quote" && <span className="activity-tag">{p.kind === "repost" ? tr("Repost") : tr("Nota")}</span>}
      </div>
      {p.kind === "repost" && p.text && <div className="repost-note">{p.text}</div>}
      {p.kind === "repost" && p.original ? <SharedPost post={p.original} /> : <Content post={p} />}
      <div className="activity-actions">
        <LikeButton path={`/api/posts/${p.id}/like`} likes={p.likes} liked={p.liked} onChange={changed} />
        <CommentButton count={p.comments.length} onClick={() => commentBox.current?.focus()} />
        <button className="action-btn" aria-label={tr("Repostear")} onClick={repost}>
          <Icon name="repost" />
        </button>
        {p.userId === me.id && (
          <MoreMenu>
            <MenuItem icon="pencil" onClick={() => openModal(<EditPostDialog post={p} />)}>
              {tr("Editar")}
            </MenuItem>
            <MenuItem icon="trash" danger onClick={remove}>
              {tr("Borrar")}
            </MenuItem>
          </MoreMenu>
        )}
      </div>
      <Comments path={`/api/posts/${p.id}/comments`} comments={p.comments} inputRef={commentBox} onChange={changed} />
    </article>
  );
}
