// Prueba el Worker en Node con una D1 simulada sobre SQLite. No reemplaza probar en Cloudflare de verdad.
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const sql = new DatabaseSync(':memory:');
const stmt = (q, args = []) => ({
  bind: (...a) => stmt(q, a),
  async all() { return { results: sql.prepare(q).all(...args), meta: {} }; },
  async first() { return sql.prepare(q).get(...args) ?? null; },
  async run() { const r = sql.prepare(q).run(...args); return { meta: { changes: Number(r.changes) } }; },
  _q: q, _a: args,
});
const DB = {
  prepare: (q) => stmt(q),
  async batch(list) {
    sql.exec('BEGIN');
    try {
      const out = [];
      for (const s of list) {
        if (/^\s*select/i.test(s._q)) out.push({ results: sql.prepare(s._q).all(...s._a), meta: {} });
        else out.push({ results: [], meta: { changes: Number(sql.prepare(s._q).run(...s._a).changes) } });
      }
      sql.exec('COMMIT');
      return out;
    } catch (e) { sql.exec('ROLLBACK'); throw e; }
  },
};
const env = { DB, ASSETS: { fetch: async (r) => new Response('<html>estático ' + new URL(r.url).pathname + '</html>') } };
const jar = {};
const call = async (who, method, path, body) => {
  const r = await worker.fetch(new Request('https://bookish.test' + path, { method, headers: { 'Content-Type': 'application/json', cookie: jar[who] || '' }, body: body ? JSON.stringify(body) : undefined }), env);
  const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0].replace(/=$/, '=');
  const txt = await r.text(); let d = {}; try { d = JSON.parse(txt); } catch {}
  return { s: r.status, d, h: r.headers, txt };
};
let fails = 0;
const ok = (c, n) => { if (!c) fails++; console.log(c ? 'OK  ' : 'FAIL', n); };

let r = await call('x', 'GET', '/');
ok(r.txt.includes('estático'), 'estáticos pasan a ASSETS');
r = await call('x', 'GET', '/api/me');
ok(r.s === 200 && r.d.user === null, 'sin sesión: /api/me');
r = await call('a', 'POST', '/api/register', { username: 'ana', email: 'a@a.com', password: '12345678', displayName: 'Ana' });
ok(r.s === 201 && /Secure/.test(r.h.get('set-cookie')), 'registro + cookie Secure');
r = await call('a', 'GET', '/api/me');
ok(r.d.user?.username === 'ana', 'sesión persiste en D1');
r = await call('a', 'POST', '/api/register', { username: 'ana', email: 'z@z.com', password: '12345678' });
ok(r.s === 409, 'usuario repetido');
jar.a2 = '';
r = await call('a2', 'POST', '/api/login', { login: 'ana', password: 'mala' });
ok(r.s === 401, 'clave incorrecta');
r = await call('a2', 'POST', '/api/login', { login: 'ana', password: '12345678' });
ok(r.s === 200, 'login correcto');
await call('b', 'POST', '/api/register', { username: 'beto', email: 'b@b.com', password: '12345678' });
// lectura y lista
r = await call('a', 'POST', '/api/readings', { book: { key: '/works/1', title: 'Libro 1', author: 'X', cover: '' }, startedAt: '2026-11-01', finishedAt: '2026-11-10', rating: 4.5, format: 'paper', medium: 'own' });
ok(r.s === 200 || r.s === 201, 'registrar lectura ' + r.s);
const rid = r.d.reading.id;
ok(r.d.reading.loved === false, 'una lectura nueva arranca sin corazón');
await call('a', 'PATCH', '/api/readings/' + rid, { loved: true });
r = await call('b', 'GET', '/api/profile?username=ana');
ok(r.d.readings[0].loved === true && r.d.readings[0].rating === 4.5 && r.d.readings[0].likes === 0, 'el corazón se guarda aparte de las estrellas y de los me gusta');
await call('a', 'PATCH', '/api/readings/' + rid, { rating: 5 });
r = await call('a', 'GET', '/api/readings');
ok(r.d.readings[0].loved === true, 'cambiar las estrellas no borra el corazón');
await call('a', 'PATCH', '/api/readings/' + rid, { loved: false });
r = await call('a', 'GET', '/api/readings');
ok(r.d.readings[0].loved === false && r.d.readings[0].rating === 5, 'se puede sacar el corazón');
r = await call('a', 'POST', '/api/lists', { title: 'Top', ranked: true });
const lid = r.d.list.id; ok(r.s === 201, 'crear lista');
r = await call('a', 'POST', `/api/lists/${lid}/books`, { book: { key: '/works/1', title: 'Libro 1', author: 'X' } });
ok(r.d.list.count === 1, 'agregar libro a la lista');
// abandonar un libro
const book2 = { key: '/works/2', title: 'Libro 2', author: 'Y' };
r = await call('a', 'POST', '/api/readings', { book: book2, startedAt: '2026-11-01' });
const leftId = r.d.reading.id;
r = await call('a', 'PATCH', `/api/readings/${leftId}`, { abandonedAt: '2026-10-01' });
ok(r.s === 400, 'no se puede abandonar antes de empezar');
r = await call('a', 'PATCH', `/api/readings/${leftId}`, { abandonedAt: '2026-11-20', abandonedPage: '84', abandonedReason: 'No era el momento' });
ok(r.d.reading.abandonedAt === '2026-11-20' && r.d.reading.abandonedPage === '84' && r.d.reading.abandonedReason === 'No era el momento', 'abandonar guarda fecha, página y motivo');
r = await call('a', 'GET', '/api/profile');
ok(r.d.profile.readings === 1, 'un abandonado no suma como leído');
r = await call('a', 'GET', '/api/book?id=' + encodeURIComponent('/works/2'));
ok(r.d.readingNow === 0 && r.d.readers === 0, 'un abandonado no figura como en curso');
r = await call('b', 'GET', '/api/profile?username=ana');
const seen = r.d.readings.find((x) => x.id === leftId);
ok(seen.abandonedAt && !('abandonedPage' in seen) && !('abandonedReason' in seen), 'los demás no ven la página ni el motivo');
r = await call('a', 'POST', '/api/readings', { book: book2, startedAt: '2026-12-01' });
r = await call('a', 'GET', '/api/readings');
ok(r.d.readings.filter((x) => x.bookId === '/works/2').length === 2, 'retomar conserva el intento anterior');
r = await call('a', 'PATCH', `/api/readings/${leftId}`, { finishedAt: '2026-11-25' });
ok(r.d.reading.finishedAt && !r.d.reading.abandonedAt && !r.d.reading.abandonedReason, 'terminado y abandonado son excluyentes');
// favoritos del perfil
const fav = (n) => ({ key: '/works/' + n, title: 'Libro ' + n, author: 'X', cover: '' });
r = await call('b', 'GET', '/api/profile?username=ana');
ok(r.d.profile.favorites.length === 0, 'perfil sin favoritos devuelve una lista vacía');
r = await call('a', 'PUT', '/api/favorites', { books: [3, 1, 2, 4, 3].map(fav) });
ok(r.s === 200 && r.d.favorites.length === 4, 'guardar 4 favoritos sin repetidos');
r = await call('a', 'PUT', '/api/favorites', { books: [1, 2, 3, 4, 5].map(fav) });
ok(r.s === 400, 'no deja elegir más de 4 favoritos');
await call('a', 'PATCH', '/api/profile', { displayName: 'Ana', bio: 'hola' });
r = await call('b', 'GET', '/api/profile?username=ana');
ok(r.d.profile.favorites.map((b) => b.key).join() === '/works/3,/works/1,/works/2,/works/4', 'otra persona ve los favoritos en orden');
// concurrencia: dos escrituras a la vez no se pisan
const [c1, c2, c3] = await Promise.all([
  call('a', 'POST', '/api/lists', { title: 'Concurrente A' }),
  call('b', 'POST', '/api/lists', { title: 'Concurrente B' }),
  call('a', 'POST', `/api/lists/${lid}/like`),
]);
const ma = (await call('a', 'GET', '/api/lists?scope=mine')).d.lists, mb = (await call('b', 'GET', '/api/lists?scope=mine')).d.lists;
ok(c1.s === 201 && c2.s === 201 && c3.s === 200, 'las 3 escrituras concurrentes respondieron bien');
ok(ma.some((l) => l.title === 'Concurrente A') && mb.some((l) => l.title === 'Concurrente B') && ma.find((l) => l.id === lid)?.likes === 1, 'ninguna escritura se perdió');
// sinopsis: se traduce una sola vez por libro e idioma, y solo si hace falta
const works = {
  '/works/OL1W': { description: { value: 'This is the story of a woman who leaves her home and finds that the sea is not what she was told.\r\n----------\r\nAlso contained in: other' } },
  '/works/OL2W': { description: 'Esta es la historia de una mujer que deja su casa y descubre que el mar no es como le contaron.' },
  '/works/OL3W': { description: 'The end of the world, and what comes after it for the people who are left.' },
};
let asked = 0, sentText = '';
const libFetch = globalThis.fetch;
globalThis.fetch = async (u, ...rest) => {
  const path = String(u).match(/^https:\/\/openlibrary\.org(\/works\/\w+)\.json$/)?.[1];
  return path ? new Response(JSON.stringify(works[path] || {}), { status: works[path] ? 200 : 404 }) : libFetch(u, ...rest);
};
env.AI = { run: async (model, { messages }) => { asked++; sentText = messages.at(-1).content; return { choices: [{ message: { content: 'Una traducción' }, finish_reason: sentText.startsWith('The end') ? 'length' : 'stop' }] }; } };
const syn = (who, id, lang) => call(who, 'GET', `/api/synopsis?id=${encodeURIComponent(id)}&lang=${lang}`);
r = await syn('nadie', '/works/OL1W', 'es');
ok(r.s === 401 && asked === 0, 'sin sesión no se traduce');
r = await syn('a', '/works/OL1W', 'es');
ok(r.d.text === 'Una traducción' && !sentText.includes('Also contained'), 'traduce la sinopsis sin las notas de la fuente');
await syn('b', '/works/OL1W', 'es');
ok(asked === 1, 'la segunda vez usa la traducción guardada');
r = await syn('a', '/works/OL2W', 'es');
ok(r.s === 200 && r.d.text === '' && asked === 1, 'si ya está en ese idioma no la traduce');
r = await syn('a', '/works/OL3W', 'es');
ok(r.s === 503, 'una traducción cortada no se guarda ni se muestra');
r = await syn('a', '/works/../x', 'es');
ok(r.s === 400, 'solo acepta libros de Open Library');
globalThis.fetch = libFetch;
// textos en inglés: que no falte ninguno y que conserven los mismos {datos}
globalThis.window = {};
await import('../public/en.js');
const EN = globalThis.window.BOOKISH_EN;
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const texts = [
  ...[...src('public/app.js').matchAll(/\btr\(((?:"(?:[^"\\]|\\.)*"|[^"(),{])*)/g)].flatMap((m) => [...m[1].matchAll(/"(?:[^"\\]|\\.)*"/g)].map((x) => JSON.parse(x[0]))),
  ...['src/core.js', 'worker/index.mjs'].flatMap((f) => [...src(f).matchAll(/(?:fail\(res,\s*\d+,\s*|error: )'([^']+)'/g)].map((m) => m[1])),
];
const missing = [...new Set(texts)].filter((k) => !Object.hasOwn(EN, k));
ok(texts.length > 400 && !missing.length, 'todos los textos están en inglés' + (missing.length ? ': falta ' + missing.join(' | ') : ''));
const slots = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
const uneven = Object.keys(EN).filter((k) => slots(k) !== slots(EN[k]));
ok(!uneven.length, 'el inglés conserva los datos entre llaves' + (uneven.length ? ': ' + uneven.join(' | ') : ''));
// logout
r = await call('a', 'POST', '/api/logout');
r = await call('a', 'GET', '/api/me');
ok(r.d.user === null, 'logout borra la sesión en D1');
r = await call('a2', 'GET', '/api/me');
ok(r.d.user?.username === 'ana', 'otra sesión sigue activa');

// contraseña y correo
r = await call('a2', 'GET', '/api/me');
ok(r.d.user.email === 'a@a.com' && r.d.user.emailVerified === false && r.d.user.canVerifyEmail === false && !r.d.user.passwordHash, 'cada persona ve su correo, sin confirmar');
r = await call('b', 'GET', '/api/profile?username=ana');
ok(!('email' in r.d.profile) && !r.txt.includes('a@a.com'), 'los demás no ven el correo');
r = await call('a2', 'POST', '/api/email/resend');
ok(r.s === 503, 'sin Resend configurado avisa que no se puede mandar');
await call('a3', 'POST', '/api/login', { login: 'ana', password: '12345678' });
r = await call('a2', 'POST', '/api/password', { current: 'otra', next: 'nueva-clave' });
ok(r.s === 400, 'cambiar contraseña pide la actual');
r = await call('a2', 'POST', '/api/password', { current: '12345678', next: 'corta' });
ok(r.s === 400, 'la contraseña nueva tiene mínimo 8 caracteres');
r = await call('a2', 'POST', '/api/password', { current: '12345678', next: 'nueva-clave' });
ok(r.s === 200, 'cambiar contraseña');
ok((await call('a2', 'GET', '/api/me')).d.user && !(await call('a3', 'GET', '/api/me')).d.user && (await call('b', 'GET', '/api/me')).d.user, 'cierra las otras sesiones de esa cuenta y ninguna más');
ok((await call('a4', 'POST', '/api/login', { login: 'ana', password: '12345678' })).s === 401 && (await call('a4', 'POST', '/api/login', { login: 'ana', password: 'nueva-clave' })).s === 200, 'entra solo con la nueva');

const mails = [], realFetch = globalThis.fetch;
let mailOk = true;
globalThis.fetch = async (u, o) => { mails.push({ u, ...JSON.parse(o.body), key: o.headers.Authorization }); return new Response('{}', { status: mailOk ? 200 : 403 }); };
env.RESEND_API_KEY = 'clave'; env.MAIL_FROM = 'Bookish <hola@bookish.test>';
const linkOf = (m) => m.text.match(/https:\/\/bookish\.test\/\?verificar=(\S+)/)[1];
const verify = (token) => call('nadie', 'POST', '/api/email/verify', { token });
const userRow = (name) => JSON.parse(sql.prepare("select json from docs where name = 'users'").get().json).find((u) => u.username === name);
const editUser = (name, fn) => { const us = JSON.parse(sql.prepare("select json from docs where name = 'users'").get().json); fn(us.find((u) => u.username === name)); sql.prepare("update docs set json = ? where name = 'users'").run(JSON.stringify(us)); };
r = await call('c', 'POST', '/api/register', { username: 'caro', email: 'c@c.com', password: '12345678', displayName: '<b>Caro</b>' });
ok(r.d.emailSent && mails.length === 1 && mails[0].to[0] === 'c@c.com' && mails[0].key === 'Bearer clave', 'al registrarse sale el correo');
ok(mails[0].html.includes('&lt;b&gt;Caro') && !mails[0].html.includes('<b>Caro'), 'el nombre va escapado en el correo');
ok(!JSON.stringify(userRow('caro')).includes(linkOf(mails[0])), 'el enlace no queda guardado, solo su hash');
r = await call('c', 'POST', '/api/email/resend');
ok(r.s === 429 && mails.length === 1, 'no deja pedir otro enseguida');
ok((await verify('cualquiera')).s === 400 && (await verify('')).s === 400, 'un enlace inventado no sirve');
ok((await verify(linkOf(mails[0]))).s === 200 && (await call('c', 'GET', '/api/me')).d.user.emailVerified, 'el enlace confirma el correo, sin sesión');
ok((await verify(linkOf(mails[0]))).s === 400, 'el enlace sirve una sola vez');
r = await call('c', 'POST', '/api/email', { email: 'nuevo@c.com', password: 'mala' });
ok(r.s === 400, 'cambiar correo pide la contraseña');
r = await call('c', 'POST', '/api/email', { email: 'b@b.com', password: '12345678' });
ok(r.s === 409, 'no deja usar el correo de otra cuenta');
r = await call('c', 'POST', '/api/email', { email: 'a@x.com,b@x.com', password: '12345678' });
ok(r.s === 400, 'no acepta dos correos juntos');
r = await call('c', 'POST', '/api/email', { email: 'nuevo@c.com', password: '12345678' });
ok(r.d.user.email === 'c@c.com' && r.d.user.pendingEmail === 'nuevo@c.com' && r.d.user.emailVerified, 'el correo verificado vale hasta confirmar el nuevo');
await verify(linkOf(mails.at(-1)));
r = await call('c', 'GET', '/api/me');
ok(r.d.user.email === 'nuevo@c.com' && !r.d.user.pendingEmail, 'al confirmar pasa a ser el correo nuevo');
// una cuenta de antes, sin confirmar
r = await call('b', 'POST', '/api/email/resend');
ok(r.s === 200 && mails.at(-1).to[0] === 'b@b.com', 'una cuenta vieja puede pedir el enlace');
const old = linkOf(mails.at(-1));
editUser('beto', (u) => { u.emailToken.expiresAt = 1; });
ok((await verify(old)).s === 400, 'el enlace vence');
r = await call('b', 'POST', '/api/email', { email: 'beto@b.com', password: '12345678' });
ok(r.d.user.email === 'beto@b.com' && !r.d.user.emailVerified && (await verify(old)).s === 400, 'corregir un correo sin confirmar lo reemplaza y anula el enlace anterior');
editUser('beto', (u) => { u.emailToken.sentAt = 0; u.emailSends.count = 6; });
ok((await call('b', 'POST', '/api/email/resend')).s === 429, 'hay un tope de correos por día');
editUser('beto', (u) => { u.emailSends.count = 0; });
mailOk = false;
r = await call('b', 'POST', '/api/email/resend');
ok(r.s === 502, 'si Resend falla, avisa');
r = await call('d', 'POST', '/api/register', { username: 'dani', email: 'd@d.com', password: '12345678' });
ok(r.s === 201 && r.d.emailSent === false, 'si Resend falla, igual se crea la cuenta');
mailOk = true;
editUser('beto', (u) => { u.emailToken.sentAt = 0; });
const n0 = mails.length;
const both = await Promise.all([call('b', 'POST', '/api/email/resend'), call('b', 'POST', '/api/lists', { title: 'A la vez' }), call('c', 'POST', '/api/lists', { title: 'A la vez' })]);
ok(both.every((x) => x.s < 300) && mails.length === n0 + 1, 'con escrituras a la vez sale un solo correo');
ok((await verify(linkOf(mails.at(-1)))).s === 200, 'y su enlace sirve');
globalThis.fetch = realFetch;
console.log('filas en docs:', sql.prepare('select count(*) c from docs').get().c, '| sesiones:', sql.prepare('select count(*) c from sessions').get().c);

// importar JSON local → D1
fs.writeFileSync('/tmp/seed-src.json', JSON.stringify({ users: [{ id: 'u1', username: 'juana', email: 'j@j.com', displayName: "Juana O'Neil", bio: '', createdAt: 'x', passwordHash: 'viejo', salt: 'viejo' }], readings: [], lists: [] }));
const seed = execFileSync('node', ['scripts/importar-json.js', '/tmp/seed-src.json', '--password', 'ClaveNueva123'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
sql.exec(seed);
r = await call('j', 'POST', '/api/login', { login: 'juana', password: 'ClaveNueva123' });
ok(r.s === 200 && r.d.user.displayName === "Juana O'Neil", 'cuenta importada entra con la clave nueva');
r = await call('j2', 'POST', '/api/login', { login: 'ana', password: '12345678' });
ok(r.s === 401, 'el import reemplazó los datos previos (aviso en el script)');
console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
