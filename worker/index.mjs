import core from '../src/core.js';
import authMod from '../src/auth.js';
import mailMod from '../src/email.js';
import photosMod from '../src/photos.js';
import { init, loadDb, saveDb, loadSession, saveSessions, deleteOtherSessions } from './d1store.mjs';
import { translatedSynopsis } from './synopsis.mjs';

const { createApi } = core;
const auth = authMod.makeAuth();
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const tokenOf = (cookie) => (cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith('bookish_session='))?.slice(16) || '';

const store = (env) => (env.PHOTOS && env.AI ? photosMod.makeR2Store(env.PHOTOS) : null);
// Las fotos se sirven aparte, sin leer toda la base. Solo las ve quien tiene la sesión iniciada.
async function handlePhoto(request, env, key) {
  await init(env.DB);
  if (!(await loadSession(env.DB, tokenOf(request.headers.get('cookie'))))) return json(401, { error: 'Iniciá sesión para continuar.' });
  const data = await store(env)?.get(key);
  return data ? new Response(data, { headers: photosMod.PHOTO_HEADERS }) : json(404, { error: 'No encontramos esa foto.' });
}

const CONFLICT = Symbol('conflict');

async function handleApi(request, env) {
  const url = new URL(request.url);
  const text = ['GET', 'HEAD'].includes(request.method) ? '' : await request.text();
  const cookie = request.headers.get('cookie') || '';
  const token = tokenOf(cookie);
  await init(env.DB);
  const sendMail = mailMod.makeMailer({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM });
  const photos = store(env) && photosMod.makePhotos({ store: store(env), moderate: photosMod.makeModerator(env.AI) });
  const admins = (env.ADMIN_USERNAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const uid0 = await loadSession(env.DB, token);
  // Si dos personas guardan a la vez, la segunda reintenta con los datos nuevos.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { db, raw, version } = await loadDb(env.DB);
    const sessions = new Map(uid0 ? [[token, uid0]] : []);
    const before = new Map(sessions);
    let status = 200, headers = {}, out = '';
    const req = { method: request.method, headers: { cookie }, async *[Symbol.asyncIterator]() { yield text; } };
    const res = {
      secure: url.protocol === 'https:',
      setHeader(k, v) { headers[k] = v; },
      writeHead(s, h) { status = s; headers = { ...headers, ...h }; },
      end(b) { out = b || ''; },
    };
    // Se guarda acá mismo, así un correo o un cierre de sesiones sale solo si el cambio quedó guardado.
    const persist = async () => { if (!(await saveDb(env.DB, db, raw, version))) throw CONFLICT; };
    const api = createApi({ db, sessions, persist, auth, photos, admins, sendMail, baseUrl: url.origin, endOtherSessions: (userId, keep) => deleteOtherSessions(env.DB, userId, keep) });
    try {
      await api(req, res, url);
    } catch (e) {
      if (e === CONFLICT) continue;
      throw e;
    }
    const added = new Map([...sessions].filter(([t, u]) => before.get(t) !== u));
    const removed = [...before.keys()].filter((t) => !sessions.has(t));
    await saveSessions(env.DB, added, removed);
    return new Response(out, { status, headers });
  }
  return json(503, { error: 'Hay mucha actividad en este momento. Probá de nuevo.' });
}

// Va aparte de createApi porque no usa los datos de Bookish, solo la sesión.
async function handleSynopsis(request, env, url) {
  await init(env.DB);
  if (!(await loadSession(env.DB, tokenOf(request.headers.get('cookie'))))) return json(401, { error: 'Iniciá sesión para continuar.' });
  const id = url.searchParams.get('id') || '', lang = url.searchParams.get('lang') || '';
  if (!/^\/works\/OL\d{1,12}W$/.test(id) || !['es', 'en'].includes(lang)) return json(400, { error: 'No pudimos traducir esta sinopsis por ahora.' });
  try {
    return json(200, { text: await translatedSynopsis(env, id, lang) });
  } catch (e) {
    console.error('Sinopsis sin traducir', id, lang, e);
    return json(503, { error: 'No pudimos traducir esta sinopsis por ahora.' });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      const photo = request.method === 'GET' && photosMod.PHOTO_PATH.exec(url.pathname);
      if (photo) return await handlePhoto(request, env, photo[1]);
      if (url.pathname === '/api/synopsis' && request.method === 'GET') return await handleSynopsis(request, env, url);
      return await handleApi(request, env);
    } catch (e) {
      console.error(e);
      return json(500, { error: 'Algo salió mal. Probá de nuevo.' });
    }
  },
};
