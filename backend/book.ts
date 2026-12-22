// La ficha de un libro: promedio, reseñas y frases.
import { createRoute, z } from "@hono/zod-openapi";
import type { DbReading } from "../db/collections.ts";
import { newRoutes } from "./common/http.ts";
import { ok, text } from "./common/schemas.ts";
import { isOpen } from "./readings.ts";
import { normFmt } from "./common/utils.ts";

const latestPerUser = (rs: DbReading[]) => [
  ...new Map([...rs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((r) => [r.userId, r])).values(),
];

export const bookRoutes = newRoutes();

bookRoutes.openapi(
  createRoute({
    tags: ["Ficha del libro"],
    method: "get",
    path: "/book",
    summary: "Lo que la gente de Bookish dice de un libro",
    request: { query: z.object({ id: text("El identificador, como /works/OL45804W") }) },
    responses: ok("BookData"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { enrichedReading, enrichedPost } = c.var.views;
    const id = String(c.req.query("id") || "");
    const rs = db.readings.filter((r) => r.bookId === id),
      fin = rs.filter((r) => r.finishedAt),
      rated = latestPerUser(fin.filter((r) => r.rating > 0));
    const avg = rated.length ? rated.reduce((a, r) => a + r.rating, 0) / rated.length : 0;
    const reviews = fin
      .filter((r) => r.review)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20)
      .map((r) => enrichedReading(r, user.id));
    const row = db.shelves.find((s) => s.userId === user.id && s.bookId === id);
    const allQ = db.posts
      .filter((x) => x.kind === "quote" && x.book && x.book.key === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const quotes = [
      ...allQ.filter((x) => x.userId === user.id),
      ...allQ.filter((x) => x.userId !== user.id).slice(0, 20),
    ].map((x) => enrichedPost(x, user.id));
    return c.json(
      {
        quotes,
        avg,
        count: rated.length,
        readers: new Set(fin.map((r) => r.userId)).size,
        readingNow: new Set(rs.filter(isOpen).map((r) => r.userId)).size,
        reviews,
        shelf: row
          ? { ownership: row.ownership, physicalStatus: row.physicalStatus, format: normFmt(row.format) || "paper" }
          : null,
        lists: db.lists
          .filter((l) => l.userId === user.id)
          .map((l) => ({ id: l.id, title: l.title, has: l.books.some((x) => (x.key || x.id) === id) })),
      },
      200,
    );
  },
);
