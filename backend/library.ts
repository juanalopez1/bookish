// Mis libros y wishlist.
import { createRoute } from "@hono/zod-openapi";
import { normFmt } from "./common/utils.ts";
import { fail, newRoutes } from "./common/http.ts";
import { bookBody, json, ok, text } from "./common/schemas.ts";

export const libraryRoutes = newRoutes();

libraryRoutes.openapi(
  createRoute({
    tags: ["Biblioteca y wishlist"],
    method: "get",
    path: "/shelf",
    summary: "Tus libros",
    responses: ok("{ shelf: ShelfBook[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const shelf = db.shelves
      .filter((s) => s.userId === user.id)
      .map((s) => ({
        ...s.book,
        ownership: s.ownership,
        physicalStatus: s.physicalStatus,
        format: normFmt(s.format) || "paper",
        edition: s.edition,
        location: s.location,
      }));
    return c.json({ shelf }, 200);
  },
);

libraryRoutes.openapi(
  createRoute({
    tags: ["Biblioteca y wishlist"],
    method: "post",
    path: "/shelf",
    summary: "Agregar un libro, o editarlo si ya está",
    request: {
      body: json({
        book: bookBody,
        ownership: text("owned, borrowed o wishlist"),
        physicalStatus: text("read o unread"),
        format: text("paper, ebook o audio"),
        edition: text("Edición"),
        location: text("Dónde está"),
      }),
    },
    responses: ok("{ ok: true }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json");
    if (!b.book?.title) return fail(c, 400, "El libro necesita un título.");
    const bookId = String(b.book.key || b.book.id || b.book.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")).slice(
      0,
      180,
    );
    const existing = db.shelves.find((s) => s.userId === user.id && s.bookId === bookId);
    const row = {
      userId: user.id,
      bookId,
      book: {
        id: bookId,
        title: String(b.book.title).slice(0, 200),
        author: String(b.book.author || "").slice(0, 120),
        cover: String(b.book.cover || "").slice(0, 500),
      },
      ownership: b.ownership || "wishlist",
      physicalStatus: b.physicalStatus || "unread",
      format: b.format ? normFmt(b.format) || "paper" : normFmt(existing?.format) || "paper",
      edition: String(b.edition || "").slice(0, 120),
      location: String(b.location || "").slice(0, 100),
    };
    if (existing) Object.assign(existing, row);
    else db.shelves.push(row);
    await persist();
    return c.json({ ok: true }, 201);
  },
);

libraryRoutes.openapi(
  createRoute({
    tags: ["Biblioteca y wishlist"],
    method: "delete",
    path: "/shelf",
    summary: "Quitar un libro",
    request: { body: json({ id: text("El identificador del libro") }) },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json"),
      id = String(b.id || "");
    db.shelves = db.shelves.filter((s) => !(s.userId === user.id && s.bookId === id));
    await persist();
    return c.json({ ok: true }, 200);
  },
);
