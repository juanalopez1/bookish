// El backend en tu compu: es lo que arranca "npm start". Usa las mismas reglas que en internet, pero guarda en data/.
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { createServer as createVite } from "vite";
import { getRequestListener } from "@hono/node-server";
import { api } from "../api.ts";
import { makeAuth, type Credentials } from "../passwords.ts";
import { makeMailer, type SendMail } from "../emails.ts";
import { makePhotos, PHOTO_HEADERS, PHOTO_PATH } from "../photo-filter.ts";
import { docs } from "./docs.ts";
import { db, load, persist, photoStore } from "../../db/local.ts";

const scrypt = promisify<string, string, number, Buffer>(crypto.scrypt);
const PORT = Number(process.env.PORT || 4173);
const sessions = new Map<string, string>();

// Cuentas viejas (scrypt) siguen entrando en el servidor local.
const legacyVerify = async (password: string, u: Credentials) => {
  if (!u.salt || !u.passwordHash) return false;
  const h = await scrypt(password, u.salt, 64);
  const o = Buffer.from(u.passwordHash, "hex");
  return h.length === o.length && crypto.timingSafeEqual(h, o);
};
function fail(res: ServerResponse, status: number, message: string) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: message }));
}
// Sin un servicio de correo configurado, el servidor local muestra el correo en la consola para poder probar el enlace.
const logMail: SendMail = async ({ to, subject, text }) => {
  console.log(`\n--- Correo para ${to}: ${subject}\n${text}---`);
  return true;
};
const sendMail = makeMailer(process.env) || logMail;
const endOtherSessions = async (userId: string, keep: string) => {
  for (const [t, u] of sessions) if (u === userId && t !== keep) sessions.delete(t);
};
// Acá no está el filtro de Cloudflare, así que las fotos se prenden a propósito con FOTOS_SIN_FILTRO=1 y solo sirve para probar.
const newPhotos = () =>
  process.env.FOTOS_SIN_FILTRO === "1" ? makePhotos({ store: photoStore, moderate: async () => true }) : null;
const admins = (process.env.ADMIN_USERNAMES || "").toLowerCase().split(",").filter(Boolean);

async function sendPhoto(req: IncomingMessage, res: ServerResponse, key: string) {
  const token = (req.headers.cookie || "").match(/bookish_session=([^;]+)/)?.[1];
  const data = token && sessions.has(token) && newPhotos() ? await photoStore.get(key) : null;
  if (!data) return fail(res, 404, "No encontramos esa foto.");
  res.writeHead(200, PHOTO_HEADERS);
  res.end(data);
}

const sendApi = getRequestListener((request) =>
  api.fetch(request, {
    db,
    sessions,
    persist,
    auth: makeAuth({ legacyVerify }),
    photos: newPhotos(),
    admins,
    sendMail,
    baseUrl: process.env.APP_URL || `http://localhost:${PORT}`,
    endOtherSessions,
  }),
);
const sendDocs = getRequestListener(docs.fetch);

// El frontend lo sirve Vite: convierte React y TypeScript en el momento y actualiza el navegador cuando guardás un archivo.
const vite = await createVite({ server: { middlewareMode: true, hmr: { port: PORT + 1 } } });

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url!, "http://localhost");
    const photo = req.method === "GET" && PHOTO_PATH.exec(url.pathname);
    if (photo) return await sendPhoto(req, res, photo[1]);
    if (url.pathname.startsWith("/api/")) return await sendApi(req, res);
    if (url.pathname.startsWith("/swagger")) return await sendDocs(req, res);
    vite.middlewares(req, res);
  } catch (e) {
    console.error(e);
    fail(res, 500, "Algo salió mal. Probá de nuevo.");
  }
});

load()
  .then(() =>
    server.listen(PORT, () =>
      console.log(`Bookish está en http://localhost:${PORT} (y las rutas del backend en /swagger)`),
    ),
  )
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
