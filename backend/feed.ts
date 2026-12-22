// Feed y publicaciones: notas, frases y reposts, con sus me gusta y comentarios.
import { createRoute } from "@hono/zod-openapi";
import type { FeedItem } from "../shared/types.ts";
import type { DbPost } from "../db/collections.ts";
import { fail, newRoutes } from "./common/http.ts";
import { bookBody, json, ok, text, withId, yesNo } from "./common/schemas.ts";
import { uid } from "./common/utils.ts";

export const feedRoutes = newRoutes();

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "get",
    path: "/feed",
    summary: "La actividad tuya y de la gente que seguís",
    responses: ok("{ items: FeedItem[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { enrichedReading, enrichedPost } = c.var.views;
    const ids = [user.id, ...db.follows.filter((f) => f.followerId === user.id).map((f) => f.followingId)];
    const all: FeedItem[] = [
      ...db.readings
        .filter((r) => ids.includes(r.userId))
        .map((r) => ({ type: "reading" as const, createdAt: r.createdAt, data: enrichedReading(r, user.id) })),
      ...db.posts
        .filter((x) => ids.includes(x.userId))
        .map((x) => ({ type: "post" as const, createdAt: x.createdAt, data: enrichedPost(x, user.id) })),
    ];
    const items = all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
    return c.json({ items }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "get",
    path: "/posts/{id}",
    summary: "Ver una publicación",
    request: { params: withId },
    responses: ok("{ post: Post }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { enrichedPost } = c.var.views;
    const post = db.posts.find((x) => x.id === c.req.param("id"));
    if (!post) return fail(c, 404, "No encontramos esa publicación.");
    return c.json({ post: enrichedPost(post, user.id) }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "get",
    path: "/posts",
    summary: "Tus publicaciones",
    responses: ok("{ posts: Post[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { enrichedPost } = c.var.views;
    const posts = db.posts
      .filter((x) => x.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((x) => enrichedPost(x, user.id));
    return c.json({ posts }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "post",
    path: "/posts",
    summary: "Publicar una frase, una nota o un reposteo",
    request: {
      body: json({
        kind: text("quote, note o repost"),
        text: text("Hasta 1600 caracteres"),
        book: bookBody,
        page: text("Página de la frase"),
        spoilers: yesNo("Tiene spoilers"),
        originalPostId: text("La publicación que se repostea"),
      }),
    },
    responses: ok("{ post: Post }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { enrichedPost } = c.var.views;
    const b = c.req.valid("json"),
      kind = b.kind === "quote" ? "quote" : b.kind === "repost" ? "repost" : "note",
      original = b.originalPostId ? db.posts.find((x) => x.id === b.originalPostId) : null;
    if (kind === "repost" && !original) return fail(c, 404, "No encontramos la publicación para repostear.");
    const text = String(b.text || "")
      .trim()
      .slice(0, 1600);
    if (kind !== "repost" && !text) return fail(c, 400, "Escribí algo antes de publicar.");
    const post: DbPost = {
      id: uid(),
      userId: user.id,
      kind,
      text,
      book: b.book?.title
        ? {
            title: String(b.book.title).slice(0, 200),
            author: String(b.book.author || "").slice(0, 120),
            cover: String(b.book.cover || "").slice(0, 500),
            key: String(b.book.key || "").slice(0, 180),
          }
        : null,
      page: String(b.page || "")
        .trim()
        .slice(0, 8),
      spoilers: !!b.spoilers,
      originalPostId: original
        ? original.kind === "repost" && original.originalPostId
          ? original.originalPostId
          : original.id
        : null,
      createdAt: new Date().toISOString(),
    };
    db.posts.push(post);
    await persist();
    return c.json({ post: enrichedPost(post, user.id) }, 201);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "post",
    path: "/posts/{id}/like",
    summary: "Dar o sacar un me gusta",
    request: { params: withId },
    responses: ok("{ liked: boolean }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id");
    if (!db.posts.some((x) => x.id === id)) return fail(c, 404, "No encontramos esa publicación.");
    const i = db.postLikes.findIndex((l) => l.postId === id && l.userId === user.id);
    if (i < 0) db.postLikes.push({ postId: id, userId: user.id });
    else db.postLikes.splice(i, 1);
    await persist();
    return c.json({ liked: i < 0 }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "post",
    path: "/posts/{id}/comments",
    summary: "Comentar una publicación",
    request: { params: withId, body: json({ text: text("Hasta 800 caracteres") }) },
    responses: ok("{ comment: Comment }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { safeUser } = c.var.views;
    const id = c.req.param("id"),
      b = c.req.valid("json");
    if (!db.posts.some((x) => x.id === id)) return fail(c, 404, "No encontramos esa publicación.");
    const text = String(b.text || "")
      .trim()
      .slice(0, 800);
    if (!text) return fail(c, 400, "Escribí un comentario.");
    const comment = { id: uid(), postId: id, userId: user.id, text, createdAt: new Date().toISOString() };
    db.postComments.push(comment);
    await persist();
    return c.json({ comment: { ...comment, user: safeUser(user) } }, 201);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "patch",
    path: "/posts/{id}",
    summary: "Editar una publicación tuya",
    request: {
      params: withId,
      body: json({
        text: text("Hasta 1600 caracteres"),
        page: text("Página de la frase"),
        spoilers: yesNo("Tiene spoilers"),
      }),
    },
    responses: ok("{ post: Post }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { enrichedPost } = c.var.views;
    const id = c.req.param("id"),
      post = db.posts.find((x) => x.id === id && x.userId === user.id);
    if (!post) return fail(c, 404, "No encontramos esa publicación.");
    const b = c.req.valid("json"),
      text = String(b.text || "")
        .trim()
        .slice(0, 1600);
    if (post.kind !== "repost" && !text) return fail(c, 400, "Escribí algo antes de guardar.");
    post.text = text;
    if (b.page !== undefined)
      post.page = String(b.page || "")
        .trim()
        .slice(0, 8);
    if (b.spoilers !== undefined) post.spoilers = !!b.spoilers;
    await persist();
    return c.json({ post: enrichedPost(post, user.id) }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "delete",
    path: "/posts/{id}",
    summary: "Borrar una publicación tuya",
    request: { params: withId },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id"),
      i = db.posts.findIndex((x) => x.id === id && x.userId === user.id);
    if (i < 0) return fail(c, 404, "No encontramos esa publicación.");
    db.posts.splice(i, 1);
    db.postLikes = db.postLikes.filter((l) => l.postId !== id);
    db.postComments = db.postComments.filter((c) => c.postId !== id);
    await persist();
    return c.json({ ok: true }, 200);
  },
);

feedRoutes.openapi(
  createRoute({
    tags: ["Feed y publicaciones"],
    method: "delete",
    path: "/comments/{id}",
    summary: "Borrar un comentario tuyo, en una lectura o una publicación",
    request: { params: withId },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id");
    const n = db.comments.length + db.postComments.length;
    db.comments = db.comments.filter((c) => !(c.id === id && c.userId === user.id));
    db.postComments = db.postComments.filter((c) => !(c.id === id && c.userId === user.id));
    if (db.comments.length + db.postComments.length === n) return fail(c, 404, "No encontramos ese comentario.");
    await persist();
    return c.json({ ok: true }, 200);
  },
);
