// Qué ve cada persona de los datos guardados: arma lo que se manda al frontend y deja afuera lo privado.
import type {
  BookList,
  ListSummary,
  OwnUser,
  Post,
  PublicProfile,
  Reading,
  StoredList,
  User,
} from "../../shared/types.ts";
import type { DbPost, DbReading, DbUser } from "../../db/collections.ts";
import type { Deps } from "../context.ts";

export function makeViews({ photos, admins, sendMail, db }: Deps) {
  const photoUrl = (key?: string) => (photos && key ? "/api/photos/" + key : "");

  // Quienes administran ven las fotos reportadas y pueden sacarlas.
  const isAdmin = (u: DbUser) => admins.includes(u.username);

  const safeUser = (u: DbUser): User => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    bio: u.bio || "",
    createdAt: u.createdAt,
    goal: u.goal || 0,
    avatar: photoUrl(u.avatar),
  });

  // Lo que cada persona ve de su propia cuenta. El correo no va nunca en safeUser, que es lo que ven los demás.
  const ownUser = (u: DbUser | null): OwnUser | null =>
    u
      ? {
          ...safeUser(u),
          email: u.email || "",
          emailVerified: !!u.emailVerifiedAt,
          pendingEmail: u.pendingEmail || "",
          canVerifyEmail: !!sendMail,
          banner: photoUrl(u.banner),
          canUploadPhotos: !!photos,
          isAdmin: isAdmin(u),
          reportedPhotos: photos && isAdmin(u) ? new Set(db.reports.map((r) => r.key)).size : 0,
        }
      : null;

  const byUser = (id: string): User | undefined => {
    const u = db.users.find((x) => x.id === id);
    return u && safeUser(u);
  };

  const canSee = (l: StoredList, v: string) => l.public !== false || l.userId === v;

  // La lista completa, con sus libros y comentarios.
  function fullList(l: StoredList, viewer: string): BookList {
    return {
      ...listOut(l, viewer),
      books: l.books,
      comments: db.listComments
        .filter((c) => c.listId === l.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => ({ ...c, user: byUser(c.userId) })),
    };
  }

  function listOut(l: StoredList, viewer: string): ListSummary {
    const likes = db.listLikes.filter((x) => x.listId === l.id),
      cs = db.listComments.filter((c) => c.listId === l.id);
    return {
      id: l.id,
      title: l.title,
      description: l.description || "",
      ranked: !!l.ranked,
      public: l.public !== false,
      owner: byUser(l.userId)!,
      count: l.books.length,
      covers: l.books.slice(0, 5).map((b) => ({ title: b.title, cover: b.cover })),
      likes: likes.length,
      liked: likes.some((x) => x.userId === viewer),
      commentCount: cs.length,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt || l.createdAt,
      mine: l.userId === viewer,
    };
  }

  function enrichedReading(r: DbReading, viewer: string): Reading {
    const book = db.shelves.find((x) => x.bookId === r.bookId)?.book || r.book;
    const { wish: _wish, ...rest } = r; // solo lo usa el backend
    const o: Reading = {
      ...rest,
      book,
      user: byUser(r.userId),
      likes: db.likes.filter((l) => l.readingId === r.id).length,
      liked: !!db.likes.find((l) => l.readingId === r.id && l.userId === viewer),
      comments: db.comments.filter((c) => c.readingId === r.id).map((c) => ({ ...c, user: byUser(c.userId) })),
    };
    if (r.userId !== viewer) {
      delete o.abandonedPage;
      delete o.abandonedReason;
      delete o.draft;
    }
    return o;
  }

  function enrichedPost(p: DbPost, viewer: string, depth = 0): Post {
    const comments = db.postComments.filter((c) => c.postId === p.id).map((c) => ({ ...c, user: byUser(c.userId) }));
    const original = p.originalPostId && depth < 2 ? db.posts.find((x) => x.id === p.originalPostId) : null;
    return {
      ...p,
      user: byUser(p.userId),
      likes: db.postLikes.filter((l) => l.postId === p.id).length,
      liked: !!db.postLikes.find((l) => l.postId === p.id && l.userId === viewer),
      comments,
      original: original ? enrichedPost(original, viewer, depth + 1) : null,
    };
  }

  function publicProfile(u: DbUser, viewer: string): PublicProfile {
    const following = db.follows.some((f) => f.followerId === viewer && f.followingId === u.id);
    return {
      ...safeUser(u),
      banner: photoUrl(u.banner),
      following,
      followers: db.follows.filter((f) => f.followingId === u.id).length,
      followingCount: db.follows.filter((f) => f.followerId === u.id).length,
      readings: db.readings.filter((r) => r.userId === u.id && r.finishedAt).length,
      yearCount: db.readings.filter(
        (r) => r.userId === u.id && String(r.finishedAt || "").startsWith(String(new Date().getFullYear())),
      ).length,
    };
  }
  return {
    photoUrl,
    isAdmin,
    safeUser,
    ownUser,
    byUser,
    canSee,
    listOut,
    fullList,
    enrichedReading,
    enrichedPost,
    publicProfile,
  };
}
export type Views = ReturnType<typeof makeViews>;
