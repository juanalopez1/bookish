// Listas de libros, con sus me gusta y comentarios.
import { createRoute, z } from "@hono/zod-openapi";
import type { Book, StoredList } from "../shared/types.ts";
import { fail, newRoutes } from "./common/http.ts";
import { bookBody, json, list, ok, text, withId, yesNo } from "./common/schemas.ts";
import { uid } from "./common/utils.ts";

export const listsRoutes = newRoutes();

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "get",
    path: "/lists",
    summary: "Ver listas",
    request: { query: z.object({ scope: text("mine, following o popular") }) },
    responses: ok("{ lists: ListSummary[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { canSee, listOut } = c.var.views;
    const scope = c.req.query("scope") || "mine",
      fol = new Set(db.follows.filter((f) => f.followerId === user.id).map((f) => f.followingId));
    let ls = db.lists.filter((l) => canSee(l, user.id));
    if (scope === "mine") ls = ls.filter((l) => l.userId === user.id);
    else if (scope === "following") ls = ls.filter((l) => fol.has(l.userId) && l.userId !== user.id);
    else ls = ls.filter((l) => l.books.length);
    const out = ls.map((l) => listOut(l, user.id));
    out.sort(
      scope === "popular"
        ? (a, b) => b.likes + b.commentCount - (a.likes + a.commentCount) || b.updatedAt.localeCompare(a.updatedAt)
        : (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    );
    return c.json({ lists: out.slice(0, 60) }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "post",
    path: "/lists",
    summary: "Crear una lista",
    request: {
      body: json({
        title: text("Título"),
        description: text("Descripción"),
        ranked: yesNo("Numerada"),
        public: yesNo("La puede ver cualquiera"),
        books: list("Los primeros libros"),
      }),
    },
    responses: ok("{ list: BookList }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { fullList } = c.var.views;
    const b = c.req.valid("json");
    const now = new Date().toISOString();
    const list: StoredList = {
      id: uid(),
      userId: user.id,
      title: String(b.title || "")
        .trim()
        .slice(0, 100),
      description: String(b.description || "")
        .trim()
        .slice(0, 500),
      ranked: !!b.ranked,
      public: b.public !== false,
      books: Array.isArray(b.books) ? b.books.slice(0, 100) : [],
      createdAt: now,
      updatedAt: now,
    };
    if (!list.title) return fail(c, 400, "La lista necesita un título.");
    db.lists.push(list);
    await persist();
    return c.json({ list: fullList(list, user.id) }, 201);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "get",
    path: "/lists/{id}",
    summary: "Ver una lista",
    request: { params: withId },
    responses: ok("{ list: BookList }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { canSee, fullList } = c.var.views;
    const l = db.lists.find((x) => x.id === c.req.param("id"));
    if (!l || !canSee(l, user.id)) return fail(c, 404, "No encontramos esa lista.");
    return c.json({ list: fullList(l, user.id) }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "patch",
    path: "/lists/{id}",
    summary: "Editar una lista tuya",
    request: {
      params: withId,
      body: json({
        title: text("Título"),
        description: text("Descripción"),
        ranked: yesNo("Numerada"),
        public: yesNo("La puede ver cualquiera"),
        order: list("Los identificadores de los libros, en el orden nuevo"),
      }),
    },
    responses: ok("{ list: BookList }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { fullList } = c.var.views;
    const l = db.lists.find((x) => x.id === c.req.param("id") && x.userId === user.id);
    if (!l) return fail(c, 404, "No encontramos esa lista.");
    const b = c.req.valid("json");
    if (b.title !== undefined) {
      const t = String(b.title).trim().slice(0, 100);
      if (!t) return fail(c, 400, "La lista necesita un título.");
      l.title = t;
    }
    if (b.description !== undefined) l.description = String(b.description).trim().slice(0, 500);
    if (b.ranked !== undefined) l.ranked = !!b.ranked;
    if (b.public !== undefined) l.public = !!b.public;
    if (Array.isArray(b.order)) {
      const m = new Map(l.books.map((x) => [x.key || x.id, x]));
      const nb = b.order.map((k: string) => m.get(k)).filter(Boolean) as Book[];
      l.books = [...new Set([...nb, ...l.books])];
    }
    l.updatedAt = new Date().toISOString();
    await persist();
    return c.json({ list: fullList(l, user.id) }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "delete",
    path: "/lists/{id}",
    summary: "Borrar una lista tuya",
    request: { params: withId },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id"),
      l = db.lists.find((x) => x.id === id && x.userId === user.id);
    if (!l) return fail(c, 404, "No encontramos esa lista.");
    db.lists = db.lists.filter((x) => x !== l);
    db.listLikes = db.listLikes.filter((x) => x.listId !== id);
    db.listComments = db.listComments.filter((x) => x.listId !== id);
    await persist();
    return c.json({ ok: true }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "post",
    path: "/lists/{id}/like",
    summary: "Dar o sacar un me gusta",
    request: { params: withId },
    responses: ok("{ list: ListSummary }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { canSee, listOut } = c.var.views;
    const id = c.req.param("id"),
      l = db.lists.find((x) => x.id === id);
    if (!l || !canSee(l, user.id)) return fail(c, 404, "No encontramos esa lista.");
    const i = db.listLikes.findIndex((x) => x.listId === id && x.userId === user.id);
    if (i < 0) db.listLikes.push({ listId: id, userId: user.id });
    else db.listLikes.splice(i, 1);
    await persist();
    return c.json({ list: listOut(l, user.id) }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "post",
    path: "/lists/{id}/comments",
    summary: "Comentar una lista",
    request: { params: withId, body: json({ text: text("Hasta 800 caracteres") }) },
    responses: ok("{ list: BookList }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { canSee, fullList } = c.var.views;
    const id = c.req.param("id"),
      l = db.lists.find((x) => x.id === id);
    if (!l || !canSee(l, user.id)) return fail(c, 404, "No encontramos esa lista.");
    const b = c.req.valid("json"),
      text = String(b.text || "")
        .trim()
        .slice(0, 800);
    if (!text) return fail(c, 400, "Escribí algo antes de comentar.");
    db.listComments.push({ id: uid(), listId: id, userId: user.id, text, createdAt: new Date().toISOString() });
    await persist();
    return c.json({ list: fullList(l, user.id) }, 201);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "delete",
    path: "/lists/{id}/comments/{commentId}",
    summary: "Borrar un comentario de una lista",
    request: { params: z.object({ id: z.string(), commentId: z.string() }) },
    responses: ok("{ list: BookList }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { fullList } = c.var.views;
    const { id, commentId } = c.req.valid("param"),
      l = db.lists.find((x) => x.id === id),
      comment = db.listComments.find((x) => x.id === commentId && x.listId === id);
    if (!l || !comment || (comment.userId !== user.id && l.userId !== user.id))
      return fail(c, 404, "No encontramos ese comentario.");
    db.listComments = db.listComments.filter((x) => x !== comment);
    await persist();
    return c.json({ list: fullList(l, user.id) }, 200);
  },
);

listsRoutes.openapi(
  createRoute({
    tags: ["Listas"],
    method: "post",
    path: "/lists/{id}/books",
    summary: "Agregar un libro a la lista, o sacarlo si ya está",
    request: { params: withId, body: json({ book: bookBody }) },
    responses: ok("{ added: boolean, list: BookList }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { fullList } = c.var.views;
    const id = c.req.param("id"),
      b = c.req.valid("json"),
      list = db.lists.find((l) => l.id === id && l.userId === user.id);
    if (!list) return fail(c, 404, "No encontramos esa lista.");
    if (!b.book?.title) return fail(c, 400, "El libro necesita un título.");
    const key = String(b.book.key || b.book.id || b.book.title).slice(0, 180),
      i = list.books.findIndex((x) => (x.key || x.id) === key);
    let added = false;
    if (i < 0) {
      if (list.books.length >= 100) return fail(c, 400, "La lista está llena.");
      list.books.push({
        key,
        title: String(b.book.title).slice(0, 200),
        author: String(b.book.author || "").slice(0, 120),
        cover: String(b.book.cover || "").slice(0, 500),
      });
      added = true;
    } else list.books.splice(i, 1);
    list.updatedAt = new Date().toISOString();
    await persist();
    return c.json({ added, list: fullList(list, user.id) }, 200);
  },
);
