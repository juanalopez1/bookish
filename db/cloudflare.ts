// Guarda la base de Bookish en D1: cada colección (users, readings, lists…) es una fila con su JSON.
// Es un paso intermedio simple; más adelante se puede pasar a tablas propias.
import type { D1Database } from "@cloudflare/workers-types";
import { COLLECTIONS, type Db, EMPTY_DB } from "./collections.ts";

const SESSION_MS = 30 * 24 * 3600 * 1000;
const INIT = [
  "CREATE TABLE IF NOT EXISTS docs (name TEXT PRIMARY KEY, json TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY, v INTEGER NOT NULL, token TEXT)",
  "INSERT OR IGNORE INTO meta (id, v, token) VALUES (1, 0, '')",
  "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS synopses (id TEXT NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (id, lang))",
  "CREATE INDEX IF NOT EXISTS sessions_created ON sessions (created_at)",
];
let ready: Promise<unknown> | null = null;
export function init(DB: D1Database) {
  if (!ready)
    ready = DB.batch(INIT.map((q) => DB.prepare(q))).catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}
type Raw = Partial<Record<keyof Db, string>>;
// Lee todas las colecciones y la versión en una sola consulta atómica.
export async function loadDb(DB: D1Database) {
  const [docs, meta] = await DB.batch([
    DB.prepare("SELECT name, json FROM docs"),
    DB.prepare("SELECT v FROM meta WHERE id = 1"),
  ]);
  const raw: Raw = {},
    db = EMPTY_DB();
  for (const r of docs.results as { name: keyof Db; json: string }[]) raw[r.name] = r.json;
  for (const k of COLLECTIONS) db[k] = raw[k] ? JSON.parse(raw[k]) : [];
  return { db, raw, version: (meta.results as { v: number }[])[0]?.v ?? 0 };
}
// Guarda solo lo que cambió. Si alguien más guardó en el medio, devuelve false (hay que reintentar).
export async function saveDb(DB: D1Database, db: Db, raw: Raw, version: number) {
  const dirty = COLLECTIONS.map((k) => [k, JSON.stringify(db[k])] as const).filter(([k, j]) => j !== (raw[k] ?? "[]"));
  if (!dirty.length) return true;
  const token = crypto.randomUUID();
  const res = await DB.batch([
    DB.prepare("UPDATE meta SET v = v + 1, token = ? WHERE id = 1 AND v = ?").bind(token, version),
    ...dirty.map(([k, j]) =>
      DB.prepare(
        "INSERT INTO docs (name, json) SELECT ?, ? WHERE (SELECT token FROM meta WHERE id = 1) = ? ON CONFLICT (name) DO UPDATE SET json = excluded.json",
      ).bind(k, j, token),
    ),
  ]);
  return res[0].meta.changes === 1;
}
export async function loadSession(DB: D1Database, token: string) {
  if (!token) return null;
  const r = await DB.prepare("SELECT user_id FROM sessions WHERE token = ? AND created_at > ?")
    .bind(token, Date.now() - SESSION_MS)
    .first<{ user_id: string }>();
  return r ? r.user_id : null;
}
export async function saveSessions(DB: D1Database, added: Map<string, string>, removed: string[]) {
  const st = [];
  for (const [t, u] of added)
    st.push(
      DB.prepare("INSERT OR REPLACE INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").bind(
        t,
        u,
        Date.now(),
      ),
    );
  for (const t of removed) st.push(DB.prepare("DELETE FROM sessions WHERE token = ?").bind(t));
  if (added.size) st.push(DB.prepare("DELETE FROM sessions WHERE created_at < ?").bind(Date.now() - SESSION_MS));
  if (st.length) await DB.batch(st);
}
export async function deleteOtherSessions(DB: D1Database, userId: string, keep: string) {
  await DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token <> ?").bind(userId, keep).run();
}
