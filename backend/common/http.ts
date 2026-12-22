// Lo que comparten todas las rutas: crearlas, contestar un error y manejar la sesión.
import { OpenAPIHono } from "@hono/zod-openapi";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { AppEnv } from "../context.ts";

export const BROKEN = "Algo salió mal. Probá de nuevo.";
export const fail = (c: Context, status: ContentfulStatusCode, message: string) => c.json({ error: message }, status);

export const newRoutes = () =>
  new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => (result.success ? undefined : fail(c, 500, BROKEN)), // el pedido no se entiende
  });

const COOKIE = "bookish_session";
const cookieOptions = (c: Context) => ({
  httpOnly: true, // el código de la página no la puede leer
  sameSite: "Lax" as const,
  path: "/",
  secure: new URL(c.req.url).protocol === "https:",
});
export const sessionToken = (c: Context) => getCookie(c, COOKIE);
export const startSession = (c: Context, token: string) =>
  setCookie(c, COOKIE, token, { ...cookieOptions(c), maxAge: 30 * 24 * 3600 });
export const clearSession = (c: Context) => deleteCookie(c, COOKIE, cookieOptions(c));
