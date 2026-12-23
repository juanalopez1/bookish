// Lecturas del diario: registrar, editar, abandonar, borrar, me gusta y comentarios.
import { createRoute } from "@hono/zod-openapi";
import type { Db, DbReading } from "../db/collections.ts";
import { day, normFmt, uid } from "./common/utils.ts";
import { fail, newRoutes } from "./common/http.ts";
import { bookBody, json, number, ok, text, withId, yesNo } from "./common/schemas.ts";

// Una lectura está abierta si no terminó ni se abandonó.
export const isOpen = (r: Pick<DbReading, "finishedAt" | "abandonedAt">) => !r.finishedAt && !r.abandonedAt;

// Página y motivo de un libro abandonado: solo los ve quien lo abandonó.
const abandon = (r: DbReading, b: Pick<DbReading, "abandonedAt" | "abandonedPage" | "abandonedReason">) => {
  r.abandonedAt = r.finishedAt ? "" : day(b.abandonedAt);
  r.abandonedPage = r.abandonedAt
    ? String(b.abandonedPage || "")
        .trim()
        .slice(0, 8)
    : "";
  r.abandonedReason = r.abandonedAt
    ? String(b.abandonedReason || "")
        .trim()
        .slice(0, 1000)
    : "";
};

// Al empezar un libro, sale de la wishlist. Al terminarlo, queda como leído en la biblioteca.
function syncShelf(db: Db, userId: string, r: DbReading) {
  let row = db.shelves.find((s) => s.userId === userId && s.bookId === r.bookId);
  if (row && row.ownership === "wishlist") {
    r.wish = { format: row.format, edition: row.edition, location: row.location };
    db.shelves = db.shelves.filter((s) => s !== row);
    row = undefined;
  }
  if (!r.finishedAt) return;
  if (row) row.physicalStatus = "read";
  else if ((r.format === "paper" && r.medium === "own") || (r.format !== "paper" && ["own", "app"].includes(r.medium)))
    db.shelves.push({
      userId,
      bookId: r.bookId,
      book: { id: r.bookId, title: r.book.title, author: r.book.author, cover: r.book.cover },
      ownership: "owned",
      physicalStatus: "read",
      format: normFmt(r.format) || "paper",
      edition: "",
      location: "",
    });
}

// Borra una lectura, con sus me gusta y comentarios.
function removeReading(db: Db, id: string) {
  db.readings = db.readings.filter((r) => r.id !== id);
  db.likes = db.likes.filter((l) => l.readingId !== id);
  db.comments = db.comments.filter((c) => c.readingId !== id);
}

// Los datos de una lectura.
const readingBody = {
  startedAt: text("Cuándo se empezó, como 2026-12-21"),
  finishedAt: text("Cuándo se terminó. Vacío: no se terminó"),
  abandonedAt: text("Cuándo se abandonó"),
  abandonedPage: text("Hasta qué página"),
  abandonedReason: text("Por qué"),
  format: text("paper, ebook o audio"),
  medium: text("own, borrowed, library o app"),
  rating: number("De 0 a 5, con medias"),
  review: text("Reseña"),
  draft: text("Borrador de la reseña: solo lo ve quien lo escribe"),
  spoilers: yesNo("La reseña tiene spoilers"),
  reread: yesNo("Es una relectura"),
  loved: yesNo("Con corazón"),
};

export const readingsRoutes = newRoutes();

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "get",
    path: "/readings",
    summary: "Tus lecturas",
    responses: ok("{ readings: Reading[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { enrichedReading } = c.var.views;
    const readings = db.readings
      .filter((r) => r.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => enrichedReading(r, user.id));
    return c.json({ readings }, 200);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "post",
    path: "/readings",
    summary: "Registrar una lectura",
    request: { body: json({ book: bookBody, ...readingBody }) },
    responses: ok("{ reading: Reading }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { enrichedReading } = c.var.views;
    const b = c.req.valid("json");
    if (!b.book?.title) return fail(c, 400, "El libro necesita un título.");
    const r: DbReading = {
      id: uid(),
      userId: user.id,
      bookId: String(b.book.key || b.book.id || b.book.title),
      book: {
        title: String(b.book.title).slice(0, 200),
        author: String(b.book.author || "").slice(0, 120),
        cover: String(b.book.cover || "").slice(0, 500),
      },
      startedAt: day(b.startedAt),
      finishedAt: day(b.finishedAt),
      format: b.format || "paper",
      medium: b.medium || "own",
      rating: Math.max(0, Math.min(5, Number(b.rating) || 0)),
      review: String(b.review || "").slice(0, 3000),
      draft: String(b.draft || "").slice(0, 3000),
      spoilers: !!b.spoilers,
      reread: !!b.reread,
      loved: !!b.loved,
      createdAt: new Date().toISOString(),
    };
    abandon(r, b);
    if (r.abandonedAt && r.startedAt && r.abandonedAt < r.startedAt)
      return fail(c, 400, "La fecha en que lo dejaste no puede ser anterior a la de inicio.");
    db.readings.push(r);
    syncShelf(db, user.id, r);
    await persist();
    return c.json({ reading: enrichedReading(r, user.id) }, 201);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "post",
    path: "/readings/{id}/like",
    summary: "Dar o sacar un me gusta",
    request: { params: withId },
    responses: ok("{ liked: boolean }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id"),
      i = db.likes.findIndex((l) => l.readingId === id && l.userId === user.id);
    if (i < 0) db.likes.push({ readingId: id, userId: user.id });
    else db.likes.splice(i, 1);
    await persist();
    return c.json({ liked: i < 0 }, 200);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "post",
    path: "/readings/{id}/comments",
    summary: "Comentar una lectura",
    request: { params: withId, body: json({ text: text("Hasta 800 caracteres") }) },
    responses: ok("{ comment: Comment }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { safeUser } = c.var.views;
    const id = c.req.param("id"),
      b = c.req.valid("json");
    if (!db.readings.some((r) => r.id === id)) return fail(c, 404, "No encontramos esa lectura.");
    const text = String(b.text || "")
      .trim()
      .slice(0, 800);
    if (!text) return fail(c, 400, "Escribí un comentario.");
    const comment = { id: uid(), readingId: id, userId: user.id, text, createdAt: new Date().toISOString() };
    db.comments.push(comment);
    await persist();
    return c.json({ comment: { ...comment, user: safeUser(user) } }, 201);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "patch",
    path: "/readings/{id}",
    summary: "Editar una lectura tuya: se cambia solo lo que se manda",
    request: { params: withId, body: json({ ...readingBody }) },
    responses: ok("{ reading: Reading }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { enrichedReading } = c.var.views;
    const id = c.req.param("id"),
      r = db.readings.find((x) => x.id === id && x.userId === user.id);
    if (!r) return fail(c, 404, "No encontramos esa lectura.");
    const b = c.req.valid("json"),
      wasOpen = isOpen(r);
    if (b.startedAt !== undefined) r.startedAt = day(b.startedAt);
    if (b.finishedAt !== undefined) r.finishedAt = day(b.finishedAt);
    if (b.abandonedAt !== undefined || r.finishedAt) abandon(r, b);
    if (r.abandonedAt && r.startedAt && r.abandonedAt < r.startedAt)
      return fail(c, 400, "La fecha en que lo dejaste no puede ser anterior a la de inicio.");
    if (r.finishedAt && r.startedAt && r.finishedAt < r.startedAt)
      return fail(c, 400, "La fecha de fin no puede ser anterior a la de inicio.");
    if (b.format) r.format = String(b.format).slice(0, 20);
    if (b.medium) r.medium = String(b.medium).slice(0, 20);
    if (b.rating !== undefined) r.rating = Math.max(0, Math.min(5, Number(b.rating) || 0));
    if (b.review !== undefined) r.review = String(b.review || "").slice(0, 3000);
    if (b.draft !== undefined) r.draft = String(b.draft || "").slice(0, 3000);
    if (b.spoilers !== undefined) r.spoilers = !!b.spoilers;
    if (b.reread !== undefined) r.reread = !!b.reread;
    if (b.loved !== undefined) r.loved = !!b.loved;
    if (wasOpen && !isOpen(r)) r.createdAt = new Date().toISOString();
    // Corregir una lectura vieja, como sus estrellas, no saca el libro de la wishlist.
    const wished = db.shelves.some((s) => s.userId === user.id && s.bookId === r.bookId && s.ownership === "wishlist");
    if (wasOpen || isOpen(r) || !wished) syncShelf(db, user.id, r);
    await persist();
    return c.json({ reading: enrichedReading(r, user.id) }, 200);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "delete",
    path: "/readings/{id}",
    summary: "Borrar una lectura tuya",
    request: { params: withId },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id");
    if (!db.readings.some((x) => x.id === id && x.userId === user.id))
      return fail(c, 404, "No encontramos esa lectura.");
    removeReading(db, id);
    await persist();
    return c.json({ ok: true }, 200);
  },
);

readingsRoutes.openapi(
  createRoute({
    tags: ["Lecturas"],
    method: "post",
    path: "/readings/{id}/to-wishlist",
    summary: "Pasar un libro a la wishlist: si lo estás leyendo, borra esa lectura; si no, queda en el diario",
    request: { params: withId },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const id = c.req.param("id"),
      r = db.readings.find((x) => x.id === id && x.userId === user.id);
    if (!r) return fail(c, 404, "No encontramos esa lectura.");
    if (isOpen(r)) removeReading(db, id);
    else if (db.readings.some((x) => x.userId === user.id && x.bookId === r.bookId && isOpen(x)))
      return fail(c, 400, "Lo estás leyendo ahora. Devolvelo desde “Leyendo ahora”.");
    const row = db.shelves.find((s) => s.userId === user.id && s.bookId === r.bookId);
    if (row) Object.assign(row, { ownership: "wishlist", physicalStatus: "unread" });
    else
      db.shelves.push({
        userId: user.id,
        bookId: r.bookId,
        book: { id: r.bookId, title: r.book.title, author: r.book.author, cover: r.book.cover },
        ownership: "wishlist",
        physicalStatus: "unread",
        format: r.wish?.format || normFmt(r.format) || "paper",
        edition: r.wish?.edition || "",
        location: r.wish?.location || "",
      });
    await persist();
    return c.json({ ok: true }, 200);
  },
);
