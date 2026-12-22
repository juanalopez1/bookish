// El backend: junta las rutas de todos los temas y revisa quién hace cada pedido.
// No sabe dónde corre: lo usan igual backend/cloudflare (internet) y backend/local (tu compu).
import { bodyLimit } from "hono/body-limit";
import { BROKEN, fail, newRoutes, sessionToken } from "./common/http.ts";
import { makeViews } from "./common/views.ts";
import { SaveConflict } from "./context.ts";
import { accountsRoutes, signedOutRoutes } from "./accounts.ts";
import { bookRoutes } from "./book.ts";
import { feedRoutes } from "./feed.ts";
import { libraryRoutes } from "./library.ts";
import { listsRoutes } from "./lists.ts";
import { photosRoutes } from "./photos.ts";
import { profilesRoutes } from "./profiles.ts";
import { readingsRoutes } from "./readings.ts";

export const api = newRoutes();

api.onError((e, c) => {
  if (e instanceof SaveConflict) throw e; // lo resuelve quien guarda los datos, en cloudflare/index.ts
  console.error(e);
  return fail(c, 500, BROKEN);
});
api.notFound((c) => fail(c, 404, "No encontramos esa acción."));

api.use(bodyLimit({ maxSize: 1e6, onError: (c) => fail(c, 500, BROKEN) }));
// Antes de cada ruta: quién es la persona, según su sesión.
api.use(async (c, next) => {
  const { db, sessions } = c.env;
  const userId = sessions.get(sessionToken(c) || "");
  const user = userId && db.users.find((u) => u.id === userId);
  if (user) c.set("user", user);
  c.set("views", makeViews(c.env));
  await next();
  c.header("Cache-Control", "no-store"); // los datos nunca quedan guardados en el navegador
});

api.route("/api", signedOutRoutes);

// De acá para abajo hace falta haber entrado.
api.use(async (c, next) => {
  if (!c.var.user) return fail(c, 401, "Iniciá sesión para continuar.");
  await next();
});
for (const routes of [
  accountsRoutes,
  profilesRoutes,
  photosRoutes,
  feedRoutes,
  libraryRoutes,
  bookRoutes,
  readingsRoutes,
  listsRoutes,
])
  api.route("/api", routes);
