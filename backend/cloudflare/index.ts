// El backend en internet: la entrada que usa Cloudflare. Guarda en D1 y las fotos en R2.
import type { D1Database, Fetcher, R2Bucket } from "@cloudflare/workers-types";
import type { Lang } from "../../shared/types.ts";
import { api } from "../api.ts";
import { SaveConflict } from "../context.ts";
import { makeAuth } from "../passwords.ts";
import { makeMailer, type MailEnv } from "../emails.ts";
import { type Ai, makeModerator, makePhotos, makeR2Store, PHOTO_HEADERS, PHOTO_PATH } from "../photo-filter.ts";
import { init, loadDb, saveDb, loadSession, saveSessions, deleteOtherSessions } from "../../db/cloudflare.ts";
import { translatedSynopsis } from "./synopsis.ts";

// Lo que Cloudflare le da al backend: está configurado en wrangler.jsonc.
export interface Env extends MailEnv {
  DB: D1Database;
  ASSETS: Fetcher; // los archivos del frontend
  AI?: Ai;
  PHOTOS?: R2Bucket;
  ADMIN_USERNAMES?: string;
}

const auth = makeAuth();
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const tokenOf = (cookie: string | null) =>
  (cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("bookish_session="))
    ?.slice(16) || "";

const store = (env: Env) => (env.PHOTOS && env.AI ? makeR2Store(env.PHOTOS) : null);
// Las fotos se sirven aparte, sin leer toda la base. Solo las ve quien tiene la sesión iniciada.
async function handlePhoto(request: Request, env: Env, key: string) {
  await init(env.DB);
  if (!(await loadSession(env.DB, tokenOf(request.headers.get("cookie")))))
    return json(401, { error: "Iniciá sesión para continuar." });
  const data = await store(env)?.get(key);
  return data ? new Response(data, { headers: PHOTO_HEADERS }) : json(404, { error: "No encontramos esa foto." });
}

async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url);
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.text();
  const token = tokenOf(request.headers.get("cookie"));
  await init(env.DB);
  const files = store(env);
  const shared = {
    auth,
    sendMail: makeMailer(env),
    photos: files && makePhotos({ store: files, moderate: makeModerator(env.AI!) }),
    admins: (env.ADMIN_USERNAMES || "")
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
    baseUrl: url.origin,
    endOtherSessions: (userId: string, keep: string) => deleteOtherSessions(env.DB, userId, keep),
  };
  const userId = await loadSession(env.DB, token);
  // Si dos personas guardan a la vez, la segunda reintenta con los datos nuevos.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { db, raw, version } = await loadDb(env.DB);
    const sessions = new Map<string, string>(userId ? [[token, userId]] : []);
    const before = new Map(sessions);
    // Se guarda acá mismo, así un correo o un cierre de sesiones sale solo si el cambio quedó guardado.
    const persist = async () => {
      if (!(await saveDb(env.DB, db, raw, version))) throw new SaveConflict();
    };
    let response: Response;
    try {
      const again = new Request(url, { method: request.method, headers: request.headers, body });
      response = await api.fetch(again, { ...shared, db, sessions, persist });
    } catch (e) {
      if (e instanceof SaveConflict) continue;
      throw e;
    }
    const added = new Map([...sessions].filter(([t, u]) => before.get(t) !== u));
    const removed = [...before.keys()].filter((t) => !sessions.has(t));
    await saveSessions(env.DB, added, removed);
    return response;
  }
  return json(503, { error: "Hay mucha actividad en este momento. Probá de nuevo." });
}

// Va aparte de api porque no usa los datos de Bookish, solo la sesión.
async function handleSynopsis(request: Request, env: Env, url: URL) {
  await init(env.DB);
  if (!(await loadSession(env.DB, tokenOf(request.headers.get("cookie")))))
    return json(401, { error: "Iniciá sesión para continuar." });
  const id = url.searchParams.get("id") || "",
    lang = (url.searchParams.get("lang") || "") as Lang;
  if (!/^\/works\/OL\d{1,12}W$/.test(id) || !["es", "en"].includes(lang))
    return json(400, { error: "No pudimos traducir esta sinopsis por ahora." });
  try {
    return json(200, { text: await translatedSynopsis(env, id, lang) });
  } catch (e) {
    console.error("Sinopsis sin traducir", id, lang, e);
    return json(503, { error: "No pudimos traducir esta sinopsis por ahora." });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request as never) as unknown as Response;
    try {
      const photo = request.method === "GET" && PHOTO_PATH.exec(url.pathname);
      if (photo) return await handlePhoto(request, env, photo[1]);
      if (url.pathname === "/api/synopsis" && request.method === "GET") return await handleSynopsis(request, env, url);
      return await handleApi(request, env);
    } catch (e) {
      console.error(e);
      return json(500, { error: "Algo salió mal. Probá de nuevo." });
    }
  },
};
