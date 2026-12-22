// Rutas de las fotos de perfil y banners: subir, borrar, reportar y revisar reportes.
import { createRoute } from "@hono/zod-openapi";
import type { PhotoKind, PhotoReports } from "../shared/types.ts";
import { fail, newRoutes } from "./common/http.ts";
import { json, ok, text } from "./common/schemas.ts";
import { uid } from "./common/utils.ts";

const PHOTO_KINDS: PhotoKind[] = ["avatar", "banner"];

// Intentos de subir fotos por persona y por día: cada uno gasta del cupo gratis del filtro.
const PHOTO_TRIES = 10;

export const photosRoutes = newRoutes();

photosRoutes.openapi(
  createRoute({
    tags: ["Fotos"],
    method: "put",
    path: "/photo",
    summary: "Subir tu foto de perfil o tu banner",
    request: { body: json({ kind: text("avatar o banner"), data: text("La imagen JPEG, en base64") }) },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { db, persist, photos } = c.env;
    const user = c.var.user;
    const { ownUser } = c.var.views;
    if (!photos) return fail(c, 503, "Todavía no se pueden subir fotos.");
    const b = c.req.valid("json"),
      kind: PhotoKind = b.kind,
      data = String(b.data || "");
    if (!PHOTO_KINDS.includes(kind)) return fail(c, 400, "No sabemos dónde va esa foto.");
    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    } catch {
      return fail(c, 400, "No pudimos leer esa foto.");
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail(c, 400, "No pudimos leer esa foto.");
    const now = new Date().toISOString().slice(0, 10),
      tries = user.photoTries?.day === now ? user.photoTries.n : 0;
    if (tries >= PHOTO_TRIES) return fail(c, 429, "Ya probaste muchas fotos hoy. Volvé a intentar mañana.");
    let fine: boolean;
    try {
      fine = await photos.check(data);
    } catch (e) {
      console.error(e);
      return fail(c, 503, "No pudimos revisar la foto. Probá de nuevo en un rato.");
    }
    user.photoTries = { day: now, n: tries + 1 };
    if (!fine) {
      await persist();
      return fail(c, 422, "No podemos publicar esa foto porque puede resultar ofensiva. Elegí otra.");
    }
    const old = user[kind];
    user[kind] = await photos.save(kind, bytes);
    db.reports = db.reports.filter((r) => r.key !== old);
    await persist();
    if (old) await photos.remove(old);
    return c.json({ user: ownUser(user) }, 200);
  },
);

photosRoutes.openapi(
  createRoute({
    tags: ["Fotos"],
    method: "delete",
    path: "/photo",
    summary: "Borrar una foto (la tuya, o la de otra persona si administrás)",
    request: {
      body: json({
        kind: text("avatar o banner"),
        username: text("De quién es. Vacío: tuya"),
        photo: text("La dirección de la foto, por si justo la cambió"),
      }),
    },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { db, persist, photos } = c.env;
    const user = c.var.user;
    const { photoUrl, isAdmin, ownUser } = c.var.views;
    if (!photos) return fail(c, 503, "Todavía no se pueden subir fotos.");
    const b = c.req.valid("json"),
      kind: PhotoKind = b.kind,
      target = b.username ? db.users.find((u) => u.username === String(b.username).toLowerCase()) : user;
    if (!PHOTO_KINDS.includes(kind)) return fail(c, 400, "No sabemos qué foto sacar.");
    if (!target) return fail(c, 404, "No encontramos ese perfil.");
    if (target !== user && !isAdmin(user)) return fail(c, 403, "No podés sacar esa foto.");
    const old = target[kind];
    if (b.photo && b.photo !== photoUrl(old)) return fail(c, 409, "Esa persona ya cambió la foto.");
    target[kind] = "";
    db.reports = db.reports.filter((r) => r.key !== old);
    await persist();
    if (old) await photos.remove(old);
    return c.json({ user: ownUser(user) }, 200);
  },
);

photosRoutes.openapi(
  createRoute({
    tags: ["Fotos"],
    method: "post",
    path: "/reports",
    summary: "Reportar una foto",
    request: {
      body: json({
        kind: text("avatar o banner"),
        username: text("De quién es"),
        reason: text("Por qué, hasta 300 caracteres"),
      }),
    },
    responses: ok("{ ok: true }", 201),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json"),
      kind: PhotoKind = b.kind,
      target = db.users.find((u) => u.username === String(b.username || "").toLowerCase());
    if (!PHOTO_KINDS.includes(kind) || !target?.[kind]) return fail(c, 404, "Esa foto ya no está.");
    if (target.id === user.id) return fail(c, 400, "Esa foto es tuya: podés sacarla desde Editar perfil.");
    const key = target[kind]!;
    if (!db.reports.some((r) => r.key === key && r.reporterId === user.id))
      db.reports.push({
        id: uid(),
        key,
        kind,
        userId: target.id,
        reporterId: user.id,
        reason: String(b.reason || "")
          .trim()
          .slice(0, 300),
        createdAt: new Date().toISOString(),
      });
    await persist();
    return c.json({ ok: true }, 201);
  },
);

photosRoutes.openapi(
  createRoute({
    tags: ["Fotos"],
    method: "get",
    path: "/reports",
    summary: "Ver las fotos reportadas (solo quien administra)",
    responses: ok("{ items: PhotoReports[] }"),
  }),
  (c) => {
    const { db } = c.env;
    const user = c.var.user;
    const { photoUrl, isAdmin, byUser } = c.var.views;
    if (!isAdmin(user)) return fail(c, 403, "No tenés acceso a los reportes.");
    const byKey = new Map<string, PhotoReports>();
    for (const r of db.reports) {
      if (!byKey.has(r.key))
        byKey.set(r.key, { photo: photoUrl(r.key), kind: r.kind, user: byUser(r.userId), reports: [] });
      byKey.get(r.key)!.reports.push({ user: byUser(r.reporterId), reason: r.reason, createdAt: r.createdAt });
    }
    return c.json({ items: [...byKey.values()] }, 200);
  },
);

photosRoutes.openapi(
  createRoute({
    tags: ["Fotos"],
    method: "delete",
    path: "/reports",
    summary: "Descartar los reportes de una foto (solo quien administra)",
    request: { body: json({ photo: text("La dirección de la foto") }) },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const user = c.var.user;
    const { photoUrl, isAdmin, ownUser } = c.var.views;
    if (!isAdmin(user)) return fail(c, 403, "No tenés acceso a los reportes.");
    const b = c.req.valid("json");
    db.reports = db.reports.filter((r) => photoUrl(r.key) !== b.photo);
    await persist();
    return c.json({ user: ownUser(user) }, 200);
  },
);
