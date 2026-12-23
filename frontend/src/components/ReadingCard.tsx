// Una lectura en el diario, el feed o un perfil.
import { useRef } from "react";
import type { Reading } from "../../../shared/types.ts";
import { useReadingActions } from "../dialogs/useReadingActions.tsx";
import { tr } from "../i18n/index.tsx";
import { bookOf, canRestart, isOpen, readingsOf } from "../lib/books.ts";
import { fmtDay, readingSpan, spanText, when } from "../lib/dates.ts";
import { useApp, useMe } from "../state/app.ts";
import { Avatar, PersonName } from "./Avatar.tsx";
import { CommentButton, Comments, LikeButton, Spoiler } from "./Comments.tsx";
import { Cover } from "./Cover.tsx";
import { Icon } from "./Icon.tsx";
import { LeftReason, leftText } from "./LeftText.tsx";
import { MenuItem, MoreMenu } from "./Menu.tsx";
import { Rating } from "./Stars.tsx";

const formatTag = (f: string) => (f === "audio" ? tr("· Audiolibro") : f === "ebook" ? tr("· Ebook") : tr("· Papel"));
const mediumTag = (m: string) =>
  m === "library"
    ? tr("Biblioteca")
    : m === "borrowed"
      ? tr("Me lo prestaron")
      : m === "app"
        ? tr("En app")
        : tr("Propio");

// "Terminé", "Abandonar", la reseña y "Volver a la wishlist", para los libros que estás leyendo.
export function OpenReadingButtons({ reading }: { reading: Reading }) {
  const { register, writeReview, backToWishlist } = useReadingActions();
  return (
    <div className="now-btns">
      <button
        className="button primary small finish-btn"
        onClick={() => register(bookOf(reading), { finish: reading })}
      >
        <Icon name="check" /> {tr("Terminé")}
      </button>
      <button className="button small finish-btn" onClick={() => register(bookOf(reading), { leave: reading })}>
        {tr("Abandonar")}
      </button>
      <button className="button small finish-btn" onClick={() => writeReview(reading)}>
        <Icon name="pencil" /> {reading.draft ? tr("Seguir reseña") : tr("Empezar reseña")}
      </button>
      <MoreMenu>
        <MenuItem icon="heart" onClick={() => backToWishlist(reading)}>
          {tr("Volver a la wishlist")}
        </MenuItem>
      </MoreMenu>
    </div>
  );
}

export function ReadingCard({ reading: r, onChange }: { reading: Reading; onChange?: () => void }) {
  const { openBook, readings, shelf, refresh } = useApp();
  const me = useMe();
  const { register, writeReview, restart, remove, backToWishlist } = useReadingActions();
  const commentBox = useRef<HTMLInputElement>(null);
  const user = r.user || me,
    mine = r.userId === me.id,
    open = isOpen(r),
    left = !!r.abandonedAt,
    book = { ...bookOf(r), title: r.book?.title || tr("Libro sin título") },
    date = left ? r.abandonedAt : open ? r.startedAt || r.createdAt : r.finishedAt || r.createdAt,
    span = readingSpan(r.startedAt, r.finishedAt),
    // Terminado o abandonado, y que no estés leyendo de nuevo ni tengas ya en la wishlist.
    canWish =
      !readingsOf(readings, r.bookId).some(isOpen) &&
      !shelf.some((b) => b.id === r.bookId && b.ownership === "wishlist"),
    changed = onChange || refresh;
  return (
    <article className="activity-card">
      <div className="activity-top">
        <Avatar user={user} />
        <div className="activity-by">
          <PersonName user={user} />{" "}
          {left ? tr("abandonó un libro") : open ? tr("empezó a leer") : tr("terminó un libro")}
          <small>
            {when(date)} {formatTag(r.format)}
            {r.reread && " " + tr("· Relectura")}
          </small>
        </div>
        <span className="activity-tag">{mediumTag(r.medium)}</span>
      </div>
      <div className="activity-body">
        <Cover book={book} link />
        <div className="review-copy">
          <div className="book-name open-book" onClick={() => openBook(book)}>
            {book.title}
          </div>
          <div className="book-author">{book.author || tr("Autoría desconocida")}</div>
          <Rating rating={r.rating} loved={r.loved} />
          {open && (
            <div className="reading-since">
              {tr("Leyéndolo desde el {date}", { date: fmtDay(r.startedAt || r.createdAt) })}
            </div>
          )}
          {span && (
            <div className="reading-since read-span">
              {mine ? tr("Lo leíste") : tr("Lo leyó")} {spanText(span)}
            </div>
          )}
          {left && (
            <>
              <div className="reading-since left-span">{leftText(r, mine)}</div>
              <LeftReason reading={r} />
            </>
          )}
          {r.review &&
            (r.spoilers && !mine ? (
              <Spoiler summary={tr("Reseña con spoilers · tocá para verla")}>
                <div>{r.review}</div>
              </Spoiler>
            ) : (
              <div style={{ marginTop: 6 }}>{r.review}</div>
            ))}
          {mine && !open && r.draft && (
            <div className="draft-note">
              <small>{tr("Borrador de tu reseña · solo lo ves vos")}</small>
              <p>{r.draft}</p>
              <button className="button small finish-btn" onClick={() => writeReview(r)}>
                <Icon name="pencil" /> {tr("Seguir reseña")}
              </button>
            </div>
          )}
          {mine && open && <OpenReadingButtons reading={r} />}
          {mine && canRestart(readings, r) && (
            <button className="button small finish-btn" onClick={async () => (await restart(r)) && refresh()}>
              {tr("Empezar de nuevo")}
            </button>
          )}
        </div>
      </div>
      <div className="activity-actions">
        <LikeButton path={`/api/readings/${r.id}/like`} likes={r.likes} liked={r.liked} onChange={changed} />
        <CommentButton count={r.comments.length} onClick={() => commentBox.current?.focus()} />
        {mine && (
          <MoreMenu>
            <MenuItem icon="pencil" onClick={() => register(bookOf(r), { edit: r })}>
              {tr("Editar")}
            </MenuItem>
            {canWish && (
              <MenuItem icon="heart" onClick={() => backToWishlist(r)}>
                {tr("Volver a la wishlist")}
              </MenuItem>
            )}
            <MenuItem icon="trash" danger onClick={() => remove(r)}>
              {tr("Borrar")}
            </MenuItem>
          </MoreMenu>
        )}
      </div>
      <Comments
        path={`/api/readings/${r.id}/comments`}
        comments={r.comments}
        inputRef={commentBox}
        onChange={changed}
      />
    </article>
  );
}
