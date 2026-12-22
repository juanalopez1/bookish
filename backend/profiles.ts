// Perfiles: ver y editar, buscar personas, seguir y los 4 favoritos.
import { createRoute, z } from "@hono/zod-openapi";
import type { Book } from "../shared/types.ts";
import { fail, newRoutes } from "./common/http.ts";
import { json, list, number, ok, text } from "./common/schemas.ts";

export const profilesRoutes = newRoutes();

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "get",
    path: "/profile",
    summary: "Ver un perfil (sin username, el tuyo)",
    request: { query: z.object({ username: text("De quién es el perfil") }) },
    responses: ok("ProfileData"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { canSee, enrichedReading, enrichedPost, publicProfile } = c.var.views;
    const username = c.req.query("username") || user.username,
      target = db.users.find((x) => x.username === username.toLowerCase());
    if (!target) return fail(c, 404, "No encontramos ese perfil.");
    const profile = { ...publicProfile(target, user.id), favorites: target.favorites || [] };
    const readings = db.readings
      .filter((r) => r.userId === target.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => enrichedReading(r, user.id));
    const posts = db.posts
      .filter((x) => x.userId === target.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((x) => enrichedPost(x, user.id));
    const shelf = db.shelves.filter((s) => s.userId === target.id).map((s) => s.book);
    const lists = db.lists.filter((l) => l.userId === target.id && canSee(l, user.id));
    return c.json({ profile, readings, posts, shelf, lists }, 200);
  },
);

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "patch",
    path: "/profile",
    summary: "Editar tu perfil",
    request: {
      body: json({
        displayName: text("Nombre visible"),
        bio: text("Hasta 240 caracteres"),
        goal: number("Libros por año, de 0 a 1000"),
      }),
    },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { persist } = c.env;
    const user = c.var.user;
    const { ownUser } = c.var.views;
    const b = c.req.valid("json");
    user.displayName = String(b.displayName || user.username)
      .trim()
      .slice(0, 50);
    user.bio = String(b.bio || "")
      .trim()
      .slice(0, 240);
    if (b.goal !== undefined) user.goal = Math.max(0, Math.min(1000, parseInt(b.goal, 10) || 0));
    await persist();
    return c.json({ user: ownUser(user) }, 200);
  },
);

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "put",
    path: "/favorites",
    summary: "Elegir tus favoritos",
    request: { body: json({ books: list("Hasta 4 libros, en orden") }) },
    responses: ok("{ favorites: Book[] }"),
  }),
  async (c) => {
    const { persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json");
    if (!Array.isArray(b.books)) return fail(c, 400, "Faltan los libros favoritos.");
    const favs = new Map<string, Book>();
    for (const x of b.books) {
      if (!x?.title) return fail(c, 400, "El libro necesita un título.");
      const key = String(x.key || x.id || x.title).slice(0, 180);
      if (!favs.has(key))
        favs.set(key, {
          key,
          title: String(x.title).slice(0, 200),
          author: String(x.author || "").slice(0, 120),
          cover: String(x.cover || "").slice(0, 500),
        });
    }
    if (favs.size > 4) return fail(c, 400, "Podés elegir hasta 4 favoritos.");
    user.favorites = [...favs.values()];
    await persist();
    return c.json({ favorites: user.favorites }, 200);
  },
);

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "get",
    path: "/users",
    summary: "Buscar personas",
    request: { query: z.object({ q: text("Parte del nombre o del usuario") }) },
    responses: ok("{ users: PublicProfile[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { publicProfile } = c.var.views;
    const q = (c.req.query("q") || "").toLowerCase();
    const users = db.users
      .filter((u) => u.id !== user.id && (!q || u.username.includes(q) || u.displayName.toLowerCase().includes(q)))
      .slice(0, 30)
      .map((u) => publicProfile(u, user.id));
    return c.json({ users }, 200);
  },
);

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "post",
    path: "/follow",
    summary: "Seguir a alguien",
    request: { body: json({ username: text("A quién") }) },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json"),
      target = db.users.find((u) => u.username === String(b.username || "").toLowerCase());
    if (!target || target.id === user.id) return fail(c, 400, "No se puede seguir ese perfil.");
    if (!db.follows.some((f) => f.followerId === user.id && f.followingId === target.id))
      db.follows.push({ followerId: user.id, followingId: target.id });
    await persist();
    return c.json({ ok: true }, 200);
  },
);

profilesRoutes.openapi(
  createRoute({
    tags: ["Personas"],
    method: "delete",
    path: "/follow",
    summary: "Dejar de seguir a alguien",
    request: { body: json({ username: text("A quién") }) },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json"),
      target = db.users.find((u) => u.username === String(b.username || "").toLowerCase());
    db.follows = db.follows.filter((f) => !(f.followerId === user.id && target && f.followingId === target.id));
    await persist();
    return c.json({ ok: true }, 200);
  },
);
