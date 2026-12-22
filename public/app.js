const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
let myPosts = [];
const postCache = new Map();
let openListId = null,
  listTab = "mine",
  listEditing = false;
let me = null,
  currentPage = "home",
  myReadings = [],
  myShelf = [],
  myLists = [],
  ratingValue = 0,
  authMode = "login";
const api = async (path, opt = {}) => {
  const r = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(opt.headers || {}) },
    ...opt,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(tr(data.error || "Algo salió mal.")), { status: r.status });
  return data;
};
const esc = (s) =>
  String(s || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const cover = (src, title, ref = "") =>
  src
    ? `<img class="book-cover" ${ref ? `data-open-book="${ref}"` : ""} loading="lazy" src="${esc(src)}" data-title="${esc(title)}" alt="${tr("Tapa de {title}", { title: esc(title) })}" onerror="this.onerror=null;const d=document.createElement('div');d.className='book-cover cover-placeholder';d.textContent=this.dataset.title;if(this.dataset.openBook)d.dataset.openBook=this.dataset.openBook;this.replaceWith(d)">`
    : `<div class="book-cover cover-placeholder" ${ref ? `data-open-book="${ref}"` : ""}>${esc(title)}</div>`;
const svg = (d, size = 18) => `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  flag: svg('<path d="M6 21V4h12l-3 4.5 3 4.5H6"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4.2 4.2 0 0 1 7-3 4.2 4.2 0 0 1 7 3c0 5.6-7 10-7 10z"/>'),
  heartFill: svg('<path d="M12 20s-7-4.4-7-10a4.2 4.2 0 0 1 7-3 4.2 4.2 0 0 1 7 3c0 5.6-7 10-7 10z" fill="currentColor"/>'),
  comment: svg('<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>'),
  repost: svg('<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>'),
  more: svg('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  quote: svg('<path d="M9 7H6a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v1a3 3 0 0 1-3 3"/><path d="M19 7h-3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v1a3 3 0 0 1-3 3"/>'),
  list: svg('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  book: svg('<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>'),
  pencil: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
  trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  search: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>'),
  home: svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>'),
  diary: svg('<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 4v16M12 9h4M12 13h4"/>'),
  shelf: svg('<path d="M5 4v16M10 4v16M15 6l4 14"/>'),
  users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5a3 3 0 0 1 0 6M18 14c2 .8 3 2.6 3 6"/>'),
  user: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>'),
};
ico.grid = svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>');
ico.gear = svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.88 1.2V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-2.91-1.2l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0-1.2-2.88H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.2-2.91l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 2.88-1.2V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 2.88 1.2l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0 1.2 2.88H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>', 20);
ico.rows = svg('<path d="M4 6h16M4 12h16M4 18h16"/>');
const moreMenu = (items) => `<div class="more-wrap"><button class="action-btn more-btn" data-more aria-haspopup="menu" aria-expanded="false" aria-label="${tr("Más opciones")}">${ico.more}</button><div class="pop-menu" role="menu">${items}</div></div>`;
function pl(u) {
  return u?.username ? ` data-open-profile="${esc(u.username)}"` : "";
}
const avatarFace = (u) => (u?.avatar ? `<img src="${esc(u.avatar)}" alt="">` : esc((u?.displayName || u?.username || "b").trim().charAt(0).toUpperCase()));
const avatar = (u, cls = "avatar") => `<div class="${cls}"${pl(u)}>${avatarFace(u)}</div>`;
const decimal = (s) => (LANG === "es" ? String(s).replace(".", ",") : String(s));
const fmtRate = decimal;
const stars = (n) =>
  n
    ? `<span class="stars" aria-label="${tr("{n} de 5", { n: fmtRate(n) })}">${[1, 2, 3, 4, 5].map((i) => `<i class="st ${n >= i ? "on" : n === i - 0.5 ? "half" : ""}" style="--k:${i}">★</i>`).join("")}</span>`
    : "";
// Corazón del libro: aparte de las estrellas y del "me gusta" que otras personas le dan a la entrada.
const ratingLine = (r) => stars(+r.rating) + (r.loved ? `<span class="loved" role="img" aria-label="${tr("Con corazón")}">${ico.heartFill}</span>` : "");
const when = (d) => {
  if (!d) return "";
  let dt = new Date(d),
    now = new Date(),
    days = Math.floor((now - dt) / 86400000);
  return days === 0
    ? tr("Hoy")
    : days === 1
      ? tr("Ayer")
      : days < 7
        ? tr("Hace {n} días", { n: days })
        : dt.toLocaleDateString(LOCALE, {
            day: "numeric",
            month: "short",
            year:
              dt.getFullYear() === now.getFullYear() ? undefined : "numeric",
          });
};
// Para usar la fecha en medio de una oración: "hoy", "hace 3 días".
const whenMid = (d) => when(d).replace(/^(Hoy|Ayer|Hace|Today|Yesterday)/, (w) => w.toLowerCase());
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const localDay = (iso) => new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtDay = (d) => d ? new Date(d.length > 10 ? d : d + "T12:00:00").toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) : "";
// Duración de la lectura en años, meses y días de calendario.
function readingSpan(start, end) {
  if (!start || !end || end < start) return "";
  const [y, m, d] = start.split("-").map(Number),
    to = new Date(end + "T12:00:00"),
    plus = (n) => new Date(y, m - 1 + n, Math.min(d, new Date(y, m + n, 0).getDate()), 12);
  let n = (to.getFullYear() - y) * 12 + to.getMonth() - (m - 1);
  if (plus(n) > to) n--;
  const days = Math.round((to - plus(n)) / 86400000),
    unit = (v, one, many) => (v ? `${v} ${v === 1 ? one : many}` : ""),
    parts = [unit(Math.floor(n / 12), tr("año"), tr("años")), unit(n % 12, tr("mes"), tr("meses")), unit(days, tr("día"), tr("días"))].filter(Boolean);
  return parts.length ? parts.join(", ").replace(/, ([^,]*)$/, " " + tr("y") + " $1") : tr("el mismo día");
}
const spanOf = (r) => readingSpan(r.startedAt, r.finishedAt);
// Libros abandonados.
const isOpen = (r) => !r.finishedAt && !r.abandonedAt;
const readingsOf = (key) => myReadings.filter((r) => r.bookId === key);
// La lectura abandonada desde la que se puede volver a empezar: la última, si no hay otra en curso.
const canRestart = (r) => !!r.abandonedAt && !readingsOf(r.bookId).some((x) => x.id !== r.id && (isOpen(x) || x.createdAt > r.createdAt));
function leftText(r, mine = true) {
  const span = readingSpan(r.startedAt, r.abandonedAt),
    page = r.abandonedPage ? " " + tr("en la pág. {n}", { n: esc(r.abandonedPage) }) : "",
    after = span ? (span === tr("el mismo día") ? tr(mine ? "el mismo día que lo empezaste" : "el mismo día que lo empezó") : tr("después de {span}", { span })) : "";
  return `${tr(mine ? "Lo dejaste" : "Lo dejó")}${page}${after ? (page ? ", " : " ") + after : page ? "" : " " + tr("el {date}", { date: fmtDay(r.abandonedAt) })}`;
}
const leftReason = (r) => (r.abandonedReason ? `<div class="left-why">${esc(r.abandonedReason)}</div>` : "");
async function restartReading(r) {
  await api("/api/readings", { method: "POST", body: JSON.stringify({ book: bookOfReading(r), startedAt: today(), finishedAt: "", format: r.format, medium: r.medium, reread: readingsOf(r.bookId).some((x) => x.finishedAt) }) });
  await loadOwn();
  toast(tr("¡A leer! Empezás de cero, desde hoy"));
}
const spanText = (s) => (s === tr("el mismo día") ? s : tr("en {span}", { span: s }));
function finishedModal(r, after) {
  openModal(
    tr("¡Terminaste el libro!"),
    tr("TU DIARIO"),
    `<div class="done-card">${cover(r.book?.cover, r.book?.title || tr("Libro"))}<div><strong class="done-title">${esc(r.book?.title || "")}</strong><small>${esc(r.book?.author || "")}</small><span class="done-label">${spanOf(r) === tr("el mismo día") ? tr("Lo leíste") : tr("Lo leíste en")}</span><b class="done-span">${spanOf(r)}</b><small>${tr("Del {start} al {end}", { start: fmtDay(r.startedAt), end: fmtDay(r.finishedAt) })}</small></div></div><div class="modal-actions"><button type="button" class="button primary" data-close>${tr("Listo")}</button></div>`,
    async () => {},
  );
  if (after) $("#modal-content [data-close]").addEventListener("click", () => setTimeout(after, 0));
}
const bookRef = (b, key) => encodeURIComponent(JSON.stringify({ key: key || b.key || b.id || "", title: b.title || "", author: b.author || "", cover: b.cover || "" }));
const bookOfReading = (r) => ({ key: r.bookId, title: r.book?.title, author: r.book?.author, cover: r.book?.cover });
const commentHtml = (c) => `<div class="comment">${c.userId === me?.id ? `<button class="comment-del" data-del-comment="${esc(c.id)}" aria-label="${tr("Borrar comentario")}">×</button>` : ""}<strong${pl(c.user)}>${esc(c.user?.displayName || c.user?.username)}:</strong> ${esc(c.text)}</div>`;
const refreshPage = () => renderPage(currentPage, true);
let popId = null;
const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function countTo(el, to, ms = 900, dec = 0) {
  if (!el) return;
  const fmtN = (v) => (dec ? decimal(v.toFixed(dec)) : String(Math.round(v))),
    from = Number(el.dataset.v) || 0;
  el.dataset.v = to;
  if (reduceMotion() || from === to || typeof requestAnimationFrame !== "function") {
    el.textContent = fmtN(to);
    return;
  }
  const t0 = performance.now(),
    step = (t) => {
      const p = Math.min(1, (t - t0) / ms),
        k = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtN(from + (to - from) * k);
      if (p < 1) requestAnimationFrame(step);
    };
  requestAnimationFrame(step);
}
function animateNumbers(root) {
  root?.querySelectorAll?.("[data-count]").forEach((el) => {
    el.dataset.v = 0;
    countTo(el, parseFloat(el.dataset.count) || 0, 800, +el.dataset.dec || 0);
  });
}
function toast(s) {
  const t = $("#toast");
  t.textContent = s;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2100);
}
async function init() {
  const resetToken = takeParam("clave");
  if (resetToken) {
    canSendEmail = true;
    syncForgotLink();
    showAuth();
    authStep("reset", resetToken);
    return;
  }
  const verified = await verifyFromLink();
  try {
    const d = await api("/api/me");
    canSendEmail = !!d.canSendEmail;
    syncForgotLink();
    if (d.user) {
      me = d.user;
      await showApp();
    } else showAuth();
  } catch {
    showAuth();
  }
  if (verified) showVerifyResult(verified);
}
function showAuth() {
  $("#auth-screen").classList.add("visible");
}
async function showApp() {
  $("#auth-screen").classList.remove("visible");
  $("#small-name").textContent = me.displayName;
  $("#small-handle").textContent = "@" + me.username;
  $("#small-avatar").innerHTML = $("#mobile-profile").innerHTML = avatarFace(me);
  try {
    await Promise.all([loadOwn(), loadSuggestions()]);
  } catch (e) {
    toast(e.message);
  }
  const hm = location.hash.match(/^#lista-(.+)$/);
  if (hm) {
    openListId = decodeURIComponent(hm[1]);
    renderPage("list");
  } else renderPage("home");
}
async function loadOwn() {
  const [r, s, p, q] = await Promise.all([
    api("/api/readings"),
    api("/api/shelf"),
    api("/api/profile"),
    api("/api/posts"),
  ]);
  myPosts = q.posts || [];
  myReadings = r.readings;
  myShelf = s.shelf;
  myLists = p.lists;
  const yr = new Date().getFullYear(),
    n = myReadings.filter((x) =>
      (x.finishedAt || "").startsWith(String(yr)),
    ).length;
  countTo($("#year-read"), n);
  const goal = me?.goal || 0;
  $("#year-progress").style.width = (goal ? Math.min((n / goal) * 100, 100) : 0) + "%";
  $("#year-goal").innerHTML = goal
    ? `${n >= goal ? tr("¡Meta cumplida!") : tr("Meta: {goal} libros · te faltan {left}", { goal, left: goal - n })} <button class="text-btn" data-action="edit-profile">${tr("Cambiar")}</button>`
    : `<button class="text-btn" data-action="edit-profile">${tr("Definir mi meta del año")}</button>`;
}
let suggestUsers = [];
function suggestionsStripHtml() {
  return suggestUsers.length
    ? suggestUsers.slice(0, 6).map((u) => `<div class="m-person">${avatar(u)}<strong${pl(u)}>${esc(u.displayName)}</strong><small>@${esc(u.username)}</small><button class="follow-mini" data-follow="${esc(u.username)}">${tr("Seguir")}</button></div>`).join("")
    : `<div class="quiet">${tr("Todavía no hay más personas. Invitá a tus amistades a sumarse.")}</div>`;
}
async function loadSuggestions() {
  try {
    const d = await api("/api/users");
    suggestUsers = d.users.filter((u) => !u.following);
    const box = $("#suggestions");
    box.innerHTML =
      suggestUsers
        .slice(0, 4)
        .map(
          (u) =>
            `<div class="mini-person">${avatar(u)}<div class="mini-person-info"${pl(u)}><strong>${esc(u.displayName)}</strong><small>@${esc(u.username)} · ${tr("{n} lecturas", { n: u.readings })}</small></div><button class="follow-mini" data-follow="${esc(u.username)}">${tr("Seguir")}</button></div>`,
        )
        .join("") ||
      `<div class="quiet">${tr("Todavía no hay más personas. Invitá a tus amistades a sumarse.")}</div>`;
    const m = $("#m-suggestions");
    if (m) m.innerHTML = suggestionsStripHtml();
  } catch {}
}
function mobileRailHtml() {
  const yr = String(new Date().getFullYear()),
    n = myReadings.filter((x) => (x.finishedAt || "").startsWith(yr)).length,
    goal = me?.goal || 0,
    pct = goal ? Math.min((n / goal) * 100, 100) : 0;
  return `<section class="m-rail"><div class="m-year"><div class="rail-kicker">${tr("TU AÑO LECTOR")}</div><div class="m-year-row"><strong>${n}</strong><span>${goal ? tr("de {n} libros", { n: goal }) : tr("libros este año")}</span></div><div class="progress-track"><i style="width:${pct}%"></i></div><small>${goal ? (n >= goal ? tr("¡Meta cumplida!") : tr("Te faltan {n}", { n: goal - n })) + ` · <button class="text-btn" data-action="edit-profile">${tr("Cambiar")}</button>` : `<button class="text-btn" data-action="edit-profile">${tr("Definir mi meta del año")}</button>`}</small></div><div class="section-heading"><h2>${tr("Personas lectoras")}</h2><button data-page="discover">${tr("Ver más →")}</button></div><div class="m-people-strip" id="m-suggestions">${suggestionsStripHtml()}</div></section>`;
}
function heading(kicker, title, desc, button = "") {
  return `<div class="page-heading"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${desc}</p></div>${button}</div>`;
}
function empty(emoji, title, desc, btn = "") {
  return `<div class="empty-state"><div class="empty-emoji">${emoji}</div><h3>${title}</h3><p>${desc}</p>${btn}</div>`;
}
const LIB_DEFAULT = () => ({ q: "", scope: "all", st: "", lent: false, fmts: [] });
let libState = {
  ...LIB_DEFAULT(),
  sort: "recent",
  view: (() => {
    try {
      return localStorage.getItem("bookish.view") || "grid";
    } catch {
      return "grid";
    }
  })(),
};
async function renderPage(page, keep) {
  await renderPageCore(page, keep);
  popId = null;
  const root = $("#main-inner");
  if (!root?.classList) return;
  if (keep) root.classList.remove("enter");
  else {
    root.classList.remove("enter");
    void root.offsetWidth;
    root.classList.add("enter");
  }
  root.querySelectorAll?.(".activity-card,.shelf-book,.now-card,.list-card,.start-card").forEach((el, i) => el.style.setProperty("--i", Math.min(i, 12)));
  animateNumbers(root);
}
async function renderPageCore(page, keep) {
  currentPage = page;
  $$("[data-page]").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === (page === "list" || page === "lists" ? "shelf" : page)),
  );
  const root = $("#main-inner");
  try {
    if (page === "home") {
      const d = await api("/api/feed"),
        feed = d.items || [];
      root.innerHTML = `${heading(tr("HOLA, {name}", { name: esc(me.displayName.split(" ")[0]).toUpperCase() }), tr("Lo que estás leyendo"), "")}${verifyCardHtml()}${installCardHtml()}${readingNowHtml(false) || startCard()}${mobileRailHtml()}<div class="section-heading"><h2>${tr("Tu actividad lectora")}</h2><button data-page="discover">${tr("Encontrar lectoras →")}</button></div>${feed.length ? feed.map((i) => (i.type === "post" ? postActivity(i.data) : activity(i.data))).join("") : empty("📚", tr("Tu feed está listo para llenarse"), tr("Seguí a gente lectora para ver qué están leyendo, sus reseñas y publicaciones."), `<button class="button primary" data-page="discover">${tr("Encontrar gente")}</button>`)}</section>`;
    } else if (page === "diary") {
      const entries = [
        ...myReadings.map((r) => ({ at: r.createdAt, html: activity({ ...r, user: me, likes: r.likes || 0, comments: r.comments || [] }) })),
        ...myPosts.filter((p) => p.kind === "quote").map((p) => ({ at: p.createdAt, html: postActivity({ ...p, user: me }) })),
      ].sort((a, b) => (b.at || "").localeCompare(a.at || ""));
      root.innerHTML =
        heading(
          tr("TUS PÁGINAS"),
          tr("Diario lector"),
          tr("Cada lectura, con su propia historia."),
          "",
        ) +
        readingNowHtml() +
        (entries.length
          ? entries.map((x) => x.html).join("")
          : empty("✍️", tr("Todavía no hay entradas"), tr("Registrá una lectura o guardá una frase mientras leés."), `<button class="button primary" data-action="new-reading">${tr("Registrar mi primera lectura")}</button>`));
    } else if (page === "shelf") {
      renderLibrary(keep);
    } else if (page === "wishlist") {
      const wl = myShelf.filter((b) => b.ownership === "wishlist");
      root.innerHTML =
        heading(tr("WISHLIST"), tr("Libros que quiero leer"), "") +
        (wl.length
          ? `<div class="book-grid">${wl.map(wishCard).join("")}<button class="shelf-add" data-action="search-book">${tr("＋ Agregar libro")}</button></div>`
          : empty("♡", tr("Tu wishlist está en blanco"), tr("Guardá acá los libros que querés leer más adelante."), `<button class="button primary" data-action="search-book">${tr("Buscar un libro")}</button>`));
    } else if (page === "discover") {
      root.innerHTML =
        heading(
          tr("GENTE Y LIBROS"),
          tr("Descubrir"),
          tr("Encontrá personas lectoras y libros para tu próxima lectura."),
        ) +
        `<div class="search-bar"><input id="people-query" placeholder="${tr("Buscar por nombre o @usuario…")}"><button class="button" id="people-search">${tr("Buscar")}</button></div><div id="people-list"></div><div class="section-heading"><h2>${tr("Un libro para curiosear")}</h2></div><div class="search-bar"><input id="book-query" placeholder="${tr("Título, autora, tema…")}"><button class="button primary" id="book-search">${tr("Buscar libros")}</button></div><div id="book-results" class="results-row"></div>`;
      await searchPeople("");
    } else if (page === "profile") {
      const d = await api("/api/profile"),
        p = d.profile,
        avg = myReadings.filter((r) => r.rating).length
          ? myReadings.reduce((a, r) => a + (+r.rating || 0), 0) /
            myReadings.filter((r) => r.rating).length
          : 0,
        items = [
          ...d.readings.map((x) => ({
            type: "reading",
            createdAt: x.createdAt,
            html: activity(x),
          })),
          ...(d.posts || []).map((x) => ({
            type: "post",
            createdAt: x.createdAt,
            html: postActivity(x),
          })),
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      root.innerHTML = `<div class="profile-cover${me.banner ? " has-banner" : ""}">${bannerImg(me)}${avatar(me, "avatar profile-avatar")}${me.canUploadPhotos ? photoButton("banner") + photoButton("avatar") : ""}<div class="profile-tools"><button class="button profile-edit" data-action="edit-profile">${tr("Editar perfil")}</button><button class="icon-btn" data-page="settings" aria-label="${tr("Configuración")}" title="${tr("Configuración")}">${ico.gear}</button></div></div><div class="profile-headline"><div><h1>${esc(p.displayName)}</h1><div class="profile-handle">@${esc(p.username)}</div></div></div><p class="profile-bio">${esc(p.bio) || tr("Sumá una pequeña bio para que la comunidad te conozca.")}</p><div class="profile-stats"><span><strong data-count="${p.readings}">${p.readings}</strong> ${tr("lecturas")}</span><span><strong data-count="${p.followers}">${p.followers}</strong> ${tr("seguidores")}</span><span><strong data-count="${p.followingCount}">${p.followingCount}</strong> ${tr("siguiendo")}</span><span><strong>${avg ? decimal(avg.toFixed(1)) : "—"}</strong> ${tr("promedio")}</span></div>${me.reportedPhotos ? `<button type="button" class="button reported-btn" data-photo-reports>${ico.flag} ${tr("Fotos reportadas ({n})", { n: me.reportedPhotos })}</button>` : ""}${favoritesHtml(p.favorites, true)}<div class="section-heading"><h2>${tr("Actividad")}</h2><button data-page="diary">${tr("Ver diario →")}</button></div>${items.length ? items.map((x) => x.html).join("") : empty("📖", tr("Todavía no hay actividad"), tr("Tu perfil va a guardar tus lecturas y publicaciones."))}`;
    } else if (page === "settings") {
      root.innerHTML = settingsHtml();
    } else if (page === "lists") {
      const d = await api("/api/lists?scope=" + listTab),
        tabs = [["mine", tr("Mis listas")], ["following", tr("De tu gente")], ["popular", tr("Populares")]],
        emp = {
          mine: empty("☷", tr("Todavía no tenés listas"), tr("Armá una para tus favoritos, un mood o una pila de pendientes."), `<button class="button primary" data-action="new-list">${tr("＋ Crear mi primera lista")}</button>`),
          following: empty("☷", tr("Nadie de tu gente armó listas todavía"), tr("Cuando las personas que seguís creen listas públicas, aparecen acá."), `<button class="button" data-page="discover">${tr("Encontrar lectoras")}</button>`),
          popular: empty("☷", tr("Todavía no hay listas públicas"), tr("Sé la primera persona en compartir una.")),
        };
      root.innerHTML =
        heading(tr("COLECCIONES"), tr("Listas"), tr("Armá listas de libros y descubrí las de otras personas."), `<button class="button primary" data-action="new-list">${tr("＋ Nueva lista")}</button>`) +
        booksTabs("lists") +
        `<div class="list-tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${k === listTab}" class="${k === listTab ? "on" : ""}" data-list-tab="${k}">${t}</button>`).join("")}</div>` +
        (d.lists.length ? `<div class="lists-grid">${d.lists.map(listCard).join("")}</div>` : emp[listTab]);
    } else if (page === "list") {
      const l = (await api("/api/lists/" + openListId)).list,
        mine = l.mine,
        ed = mine && listEditing,
        key = (b) => encodeURIComponent(b.key || b.id || b.title);
      root.innerHTML = `<button class="text-btn back-btn" data-page="lists">${tr("← Listas")}</button><header class="list-head"><div class="eyebrow">${tr("LISTA")}${l.public ? "" : " · " + tr("PRIVADA")}${l.ranked ? " · " + tr("RANKING") : ""}</div><h1>${esc(l.title)}</h1><div class="list-by"><span data-open-profile="${esc(l.owner.username)}" class="list-owner">${avatar(l.owner)}<strong>${esc(l.owner.displayName)}</strong></span><small>${booksN(l.count)} · ${tr("actualizada {when}", { when: whenMid(l.updatedAt) })}</small></div>${l.description ? `<p class="list-desc">${esc(l.description)}</p>` : ""}<div class="list-actions"><button class="chip-btn ${l.liked ? "on" : ""}" data-list-like aria-pressed="${l.liked}">${l.liked ? ico.heartFill : ico.heart} ${l.likes}</button><a class="chip-btn" href="#list-comments">${ico.comment} ${l.comments.length}</a><button class="chip-btn" data-list-share>${tr("Compartir")}</button>${mine ? `<button class="chip-btn" data-list-add>${ico.plus} ${tr("Agregar libros")}</button><button class="chip-btn ${ed ? "on" : ""}" data-list-sort>${ed ? tr("Listo") : tr("Ordenar")}</button><button class="chip-btn" data-list-edit>${tr("Editar")}</button>` : ""}</div></header>${
        l.books.length
          ? `<div class="list-books">${l.books.map((b, i) => `<div class="lb-item">${l.ranked ? `<span class="lb-n">${i + 1}</span>` : ""}${cover(b.cover, b.title, ed ? "" : bookRef(b))}<div class="lb-t"><strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></div>${ed ? `<div class="lb-ctl"><button data-list-move="${key(b)}:-1" aria-label="${tr("Subir")}" ${i === 0 ? "disabled" : ""}>↑</button><button data-list-move="${key(b)}:1" aria-label="${tr("Bajar")}" ${i === l.books.length - 1 ? "disabled" : ""}>↓</button><button data-list-rm="${key(b)}" aria-label="${tr("Quitar de la lista")}">×</button></div>` : ""}</div>`).join("")}</div>`
          : empty("☷", tr("Esta lista está vacía"), mine ? tr("Agregá libros para empezar.") : tr("Todavía no tiene libros."), mine ? `<button class="button primary" data-list-add>${tr("＋ Agregar libros")}</button>` : "")
      }<section class="list-comments" id="list-comments"><h2>${tr("Comentarios")}</h2>${l.comments.map((c) => `<div class="lc"><strong${pl(c.user)}>${esc(c.user?.displayName || c.user?.username)}</strong> <small class="quiet">${when(c.createdAt)}</small>${c.userId === me.id || mine ? `<button class="comment-del" data-list-cdel="${esc(c.id)}" aria-label="${tr("Borrar comentario")}">×</button>` : ""}<p>${esc(c.text)}</p></div>`).join("") || `<div class="quiet">${tr("Todavía no hay comentarios.")}</div>`}<form data-list-comment><input name="text" maxlength="800" placeholder="${tr("Escribí un comentario…")}" aria-label="${tr("Comentario")}" required><button class="button primary">${tr("Publicar")}</button></form></section>`;
    }
  } catch (e) {
    root.innerHTML = empty(
      "☁️",
      tr("Uy, algo pasó"),
      esc(e.message),
      `<button class="button" onclick="location.reload()">${tr("Volver a intentar")}</button>`,
    );
  }
}
function readingNowHtml(withHeading = true) {
  const open = myReadings.filter(isOpen);
  if (!open.length) return "";
  return `${withHeading ? `<div class="section-heading"><h2>${tr("Leyendo ahora")}</h2></div>` : ""}<div class="now-row">${open
    .map((r) => {
      const b = r.book || {}, ref = bookRef(b, r.bookId),
        lastQ = myPosts.find((p) => p.kind === "quote" && p.book?.key === r.bookId && p.page);
      return `<div class="now-card"><div class="now-top">${cover(b.cover, b.title || tr("Libro"), ref)}<div class="now-info"><strong data-open-book="${ref}">${esc(b.title || "")}</strong><small>${esc(b.author || "")}</small><small>${tr("Desde el {date}", { date: fmtDay(r.startedAt || r.createdAt) })}${lastQ ? " · " + tr("última frase en la pág. {n}", { n: esc(lastQ.page) }) : ""}</small><div class="now-btns"><button class="button primary small finish-btn" data-finish="${r.id}">${ico.check} ${tr("Terminé")}</button><button class="button small finish-btn" data-leave="${r.id}">${tr("Abandonar")}</button></div></div></div><form class="quick-quote" data-quick-quote="${r.id}"><input name="text" placeholder="${tr("Guardar una frase…")}" maxlength="1600" aria-label="${tr("Frase de {title}", { title: esc(b.title || tr("este libro")) })}"><input name="page" class="qp" inputmode="numeric" maxlength="6" placeholder="${tr("pág.")}" aria-label="${tr("Página")}"><label class="qs"><input type="checkbox" name="spoilers"> ${tr("spoiler")}</label><button class="button primary small" aria-label="${tr("Guardar frase")}">${ico.plus}</button></form></div>`;
    })
    .join("")}</div>`;
}
function startCard() {
  return `<section class="start-card"><h2>${tr("¿Qué libro vas a leer?")}</h2><p>${tr("Buscalo y empezá a guardar tus frases mientras leés.")}</p><button class="button primary add-btn" data-action="find-book">${ico.search} ${tr("Buscar un libro")}</button></section>`;
}
function activity(r) {
  const u = r.user || me,
    book = r.book || {},
    title = book.title || tr("Libro sin título"),
    open = isOpen(r),
    left = !!r.abandonedAt,
    mine = r.userId ? r.userId === me.id : u.username === me.username,
    date = left ? r.abandonedAt : open ? r.startedAt || r.createdAt : r.finishedAt || r.createdAt,
    ref = bookRef(book, r.bookId),
    review = r.review
      ? r.spoilers && !mine
        ? `<details class="spoiler"><summary>${tr("Reseña con spoilers · tocá para verla")}</summary><div>${esc(r.review)}</div></details>`
        : `<div style="margin-top:6px">${esc(r.review)}</div>`
      : "";
  return `<article class="activity-card" data-reading="${r.id}"><div class="activity-top">${avatar(u)}<div class="activity-by"><strong${pl(u)}>${esc(u.displayName || u.username)}</strong> ${left ? tr("abandonó un libro") : open ? tr("empezó a leer") : tr("terminó un libro")}<small>${when(date)} ${r.format === "audio" ? tr("· Audiolibro") : r.format === "ebook" ? tr("· Ebook") : tr("· Papel")}${r.reread ? (" " + tr("· Relectura")) : ""}</small></div><span class="activity-tag">${r.medium === "library" ? tr("Biblioteca") : r.medium === "borrowed" ? tr("Me lo prestaron") : r.medium === "app" ? tr("En app") : tr("Propio")}</span></div><div class="activity-body">${cover(book.cover, title, ref)}<div class="review-copy"><div class="book-name" data-open-book="${ref}">${esc(title)}</div><div class="book-author">${esc(book.author || tr("Autoría desconocida"))}</div>${ratingLine(r)}${open ? `<div class="reading-since">${tr("Leyéndolo desde el {date}", { date: fmtDay(r.startedAt || r.createdAt) })}</div>` : ""}${spanOf(r) ? `<div class="reading-since read-span">${mine ? tr("Lo leíste") : tr("Lo leyó")} ${spanText(spanOf(r))}</div>` : ""}${left ? `<div class="reading-since left-span">${leftText(r, mine)}</div>${leftReason(r)}` : ""}${review}${mine && open ? `<div class="now-btns"><button class="button primary small finish-btn" data-finish="${r.id}">${ico.check} ${tr("Terminé")}</button><button class="button small finish-btn" data-leave="${r.id}">${tr("Abandonar")}</button></div>` : ""}${mine && left && canRestart(r) ? `<button class="button small finish-btn" data-restart="${r.id}">${tr("Empezar de nuevo")}</button>` : ""}</div></div><div class="activity-actions"><button class="action-btn ${r.liked ? "liked" : ""}${r.id === popId ? " pop" : ""}" data-like="${r.id}" aria-label="${tr("Me gusta, {n}", { n: r.likes || 0 })}">${r.liked ? ico.heartFill : ico.heart}<span>${r.likes || 0}</span></button><button class="action-btn" data-focus-comment="${r.id}" aria-label="${tr("Comentarios, {n}", { n: r.comments?.length || 0 })}">${ico.comment}<span>${r.comments?.length || 0}</span></button>${mine ? moreMenu(`<button role="menuitem" data-edit-reading="${r.id}">${ico.pencil} ${tr("Editar")}</button><button role="menuitem" class="danger" data-del-reading="${r.id}">${ico.trash} ${tr("Borrar")}</button>`) : ""}</div><div class="comments" id="comments-${r.id}">${(r.comments || []).slice(-3).map(commentHtml).join("")}<form class="comment-form" data-comment="${r.id}"><input name="text" placeholder="${tr("Dejá un comentario…")}" maxlength="800"><button>${tr("Enviar")}</button></form></div></article>`;
}
function quoteBlock(p, mine) {
  const inner = `<blockquote>${esc(p.text)}</blockquote>`;
  return p.spoilers && !mine ? `<details class="spoiler"><summary>${tr("Frase con spoilers · tocá para verla")}</summary>${inner}</details>` : inner;
}
function sharedBook(book, page) {
  if (!book) return "";
  const ref = bookRef(book);
  return `<div class="shared-book">${cover(book.cover, book.title || tr("Libro"), ref)}<div><strong data-open-book="${ref}">${esc(book.title || "")}</strong><small>${esc(book.author || "")}${page ? " · " + tr("pág. {n}", { n: esc(page) }) : ""}</small></div></div>`;
}
function originalPostContent(o) {
  if (o.kind === "quote")
    return `${quoteBlock(o, o.userId === me.id)}${sharedBook(o.book, o.page)}`;
  return `<div class="shared-note">${esc(o.text)}</div>${sharedBook(o.book)}`;
}
function postActivity(p) {
  const u = p.user || me,
    o = p.original,
    mine = p.userId === me.id;
  postCache.set(p.id, p);
  let content = "";
  if (p.kind === "repost" && o) {
    const ou = o.user || {};
    content = `<div class="shared-post"><div class="shared-by">${avatar(ou)}<div><strong${pl(ou)}>${esc(ou.displayName || ou.username)}</strong><small>@${esc(ou.username || "")}</small></div></div>${originalPostContent(o)}</div>`;
  } else if (p.kind === "quote") {
    content = `${quoteBlock(p, mine)}${sharedBook(p.book, p.page)}`;
  } else {
    content = `<div class="post-note">${esc(p.text)}</div>${sharedBook(p.book)}`;
  }
  const comments = (p.comments || [])
    .slice(-3)
    .map(
      (c) =>
        commentHtml(c),
    )
    .join("");
  return `<article class="activity-card post-card${p.kind === "quote" ? " quote-card" : ""}" data-post="${p.id}"><div class="activity-top">${avatar(u)}<div class="activity-by"><strong${pl(u)}>${esc(u.displayName || u.username)}</strong> ${p.kind === "repost" ? tr("reposteó") : p.kind === "quote" ? tr("guardó una frase") : tr("compartió algo")}<small>${when(p.createdAt)}${p.spoilers ? (" " + tr("· Spoiler")) : ""}</small></div>${p.kind === "quote" ? "" : `<span class="activity-tag">${p.kind === "repost" ? tr("Repost") : tr("Nota")}</span>`}</div>${p.kind === "repost" && p.text ? `<div class="repost-note">${esc(p.text)}</div>` : ""}${content}<div class="activity-actions"><button class="action-btn ${p.liked ? "liked" : ""}${p.id === popId ? " pop" : ""}" data-like-post="${p.id}" aria-label="${tr("Me gusta, {n}", { n: p.likes || 0 })}">${p.liked ? ico.heartFill : ico.heart}<span>${p.likes || 0}</span></button><button class="action-btn" data-focus-post-comment="${p.id}" aria-label="${tr("Comentarios, {n}", { n: p.comments?.length || 0 })}">${ico.comment}<span>${p.comments?.length || 0}</span></button><button class="action-btn" data-repost="${p.id}" aria-label="${tr("Repostear")}">${ico.repost}</button>${mine ? moreMenu(`<button role="menuitem" data-edit-post="${p.id}">${ico.pencil} ${tr("Editar")}</button><button role="menuitem" class="danger" data-del-post="${p.id}">${ico.trash} ${tr("Borrar")}</button>`) : ""}</div><div class="comments" id="post-comments-${p.id}">${comments}<form class="comment-form" data-post-comment="${p.id}"><input name="text" placeholder="${tr("Dejá un comentario…")}" maxlength="800"><button>${tr("Enviar")}</button></form></div></article>`;
}
function wishCard(b) {
  const ref = bookRef(b);
  return `<article class="shelf-book wish-book">${cover(b.cover, b.title, ref)}<strong data-open-book="${ref}">${esc(b.title)}</strong><small>${esc(b.author || tr("Autoría desconocida"))}</small><div class="wish-actions"><button class="button primary small" data-start-wish="${esc(b.id)}">${ico.book} ${tr("Empezar a leer")}</button>${moreMenu(`<button role="menuitem" data-edit-shelf="${esc(b.id)}">${ico.pencil} ${tr("Editar")}</button><button role="menuitem" class="danger" data-del-wish="${esc(b.id)}">${ico.trash} ${tr("Quitar")}</button>`)}</div></article>`;
}
const booksN = (n) => tr(n === 1 ? "{n} libro" : "{n} libros", { n });
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const fmtKind = (b) => (b.format === "audio" ? "audio" : b.format === "ebook" || b.format === "digital" ? "ebook" : "paper");
const shelfStatus = (b) => (b.physicalStatus === "read" ? "read" : readingsOf(b.id)[0]?.abandonedAt ? "left" : "unread");
function shelfTags(b) {
  const f = fmtKind(b),
    st = shelfStatus(b);
  return `<span class="tag fmt-${f}">${f === "audio" ? tr("Audiolibro") : f === "ebook" ? tr("Ebook") : tr("Papel")}</span><span class="tag t-${st}">${{ read: tr("Leído"), left: tr("Abandonado"), unread: tr("Sin leer") }[st]}</span>${b.ownership === "borrowed" ? `<span class="tag t-lent">${tr("Me lo prestaron")}</span>` : ""}`;
}
function shelfCard(b) {
  const ref = bookRef(b);
  return `<article class="shelf-book">${cover(b.cover, b.title, ref)}<strong data-open-book="${ref}">${esc(b.title)}</strong><small>${esc(b.author || tr("Autoría desconocida"))}</small><div class="tags">${shelfTags(b)}</div><div class="card-foot"><button class="text-btn" data-edit-shelf="${esc(b.id)}">${tr("Editar")}</button></div></article>`;
}
function shelfRow(b) {
  const ref = bookRef(b);
  return `<article class="lib-row">${cover(b.cover, b.title, ref)}<div class="lib-main"><strong data-open-book="${ref}">${esc(b.title)}</strong><small>${esc(b.author || tr("Autoría desconocida"))}</small></div><div class="tags">${shelfTags(b)}</div><button class="text-btn" data-edit-shelf="${esc(b.id)}">${tr("Editar")}</button></article>`;
}
// Pestañas de "Mis libros": la biblioteca y las listas.
const booksTabs = (page) => `<div class="lib-tabs page-tabs" role="group" aria-label="${tr("Mis libros")}">${[["shelf", tr("Biblioteca")], ["lists", tr("Listas")]].map(([v, l]) => `<button class="lib-tab${v === page ? " active" : ""}" data-page="${v}" aria-pressed="${v === page}">${l}</button>`).join("")}</div>`;
function libPreds(s) {
  return {
    scope: (b) => s.scope === "all" || (s.scope === "paper" ? fmtKind(b) === "paper" : fmtKind(b) !== "paper"),
    q: (b) => !s.q || norm(b.title + " " + (b.author || "")).includes(norm(s.q)),
    st: (b) => !s.st || shelfStatus(b) === s.st,
    lent: (b) => !s.lent || b.ownership === "borrowed",
    fmt: (b) => !s.fmts.length || s.fmts.includes(fmtKind(b)),
  };
}
function libFilter(list, skip = "") {
  const p = libPreds(libState);
  return list.filter((b) => Object.keys(p).every((k) => k === skip || p[k](b)));
}
function renderLibrary(keep) {
  if (!keep) libState = { ...libState, ...LIB_DEFAULT() };
  const s = libState;
  $("#main-inner").innerHTML =
    heading(tr("MIS LIBROS"), tr("Mi biblioteca"), "") +
    booksTabs("shelf") +
    `<div class="lib-bar"><label class="lib-search">${ico.search}<span class="sr-only">${tr("Buscar en tu biblioteca")}</span><input id="lib-q" data-lib-q type="search" placeholder="${tr("Buscar por título o autor")}" value="${esc(s.q)}" autocomplete="off"></label><label class="lib-sort"><span class="sr-only">${tr("Ordenar")}</span><select data-lib-sort aria-label="${tr("Ordenar")}">${[["recent", tr("Más recientes")], ["title", tr("Título A–Z")], ["author", tr("Autor A–Z")]].map(([v, l]) => `<option value="${v}" ${s.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select></label><div class="lib-view" role="group" aria-label="${tr("Vista")}"><button data-lib="view:grid" aria-pressed="${s.view !== "list"}" aria-label="${tr("Cuadrícula")}">${ico.grid}</button><button data-lib="view:list" aria-pressed="${s.view === "list"}" aria-label="${tr("Lista")}">${ico.rows}</button></div></div><div id="lib-scope" class="lib-scope"></div><div id="lib-chips" class="lib-chips"></div><div id="lib-summary" class="lib-summary" aria-live="polite"></div><div id="lib-results"></div>`;
  libUpdate();
}
function libUpdate() {
  const s = libState,
    mine = myShelf.filter((b) => b.ownership !== "wishlist"),
    items = libFilter(mine).slice();
  if (s.sort === "recent") items.reverse();
  else items.sort((a, b) => (s.sort === "author" ? (a.author || "").localeCompare(b.author || "", LANG) : 0) || a.title.localeCompare(b.title, LANG));
  const cnt = (skip, pred) => libFilter(mine, skip).filter(pred).length,
    tab = (v, label, n) => `<button class="lib-tab${s.scope === v ? " active" : ""}" data-lib="scope:${v}" aria-pressed="${s.scope === v}">${label} · ${n}</button>`,
    chip = (v, label, n, on) => `<button class="shelf-tab${on ? " active" : ""}" data-lib="chip:${v}" aria-pressed="${on}">${label} · ${n}</button>`,
    chips = [
      s.scope !== "digital" || true ? chip("read", tr("Leídos"), cnt("st", (b) => b.physicalStatus === "read"), s.st === "read") : "",
      chip("unread", tr("Sin leer"), cnt("st", (b) => shelfStatus(b) === "unread"), s.st === "unread"),
      chip("left", tr("Abandonados"), cnt("st", (b) => shelfStatus(b) === "left"), s.st === "left"),
      s.scope !== "digital" ? chip("lent", tr("Me lo prestaron"), cnt("lent", (b) => b.ownership === "borrowed"), s.lent) : "",
      s.scope !== "paper" ? chip("ebook", tr("Ebook"), cnt("fmt", (b) => fmtKind(b) === "ebook"), s.fmts.includes("ebook")) : "",
      s.scope !== "paper" ? chip("audio", tr("Audiolibro"), cnt("fmt", (b) => fmtKind(b) === "audio"), s.fmts.includes("audio")) : "",
    ].join(""),
    active = s.q || s.st || s.lent || s.fmts.length;
  $("#lib-scope").innerHTML = `<div class="lib-tabs" role="group" aria-label="${tr("Dónde están")}">${tab("all", tr("Todos"), cnt("scope", () => true))}${tab("paper", tr("Papel"), cnt("scope", (b) => fmtKind(b) === "paper"))}${tab("digital", tr("Digital"), cnt("scope", (b) => fmtKind(b) !== "paper"))}</div>`;
  $("#lib-chips").innerHTML = chips + (active ? `<button class="text-btn lib-clear" data-lib="clear">${tr("Limpiar filtros")}</button>` : "");
  $("#lib-summary").textContent = items.length === mine.length ? booksN(mine.length) : tr("{n} de {total} libros", { n: items.length, total: mine.length });
  $("#lib-results").innerHTML = items.length
    ? s.view === "list"
      ? `<div class="lib-list">${items.map(shelfRow).join("")}</div>`
      : `<div class="book-grid">${items.map(shelfCard).join("")}${s.q ? "" : `<button class="shelf-add" data-action="search-book">${tr("＋ Agregar libro")}</button>`}</div>`
    : mine.length
      ? empty("▥", tr("No hay libros con esos filtros"), tr("Probá sacando algún filtro o cambiando la búsqueda."), `<button class="button" data-lib="clear">${tr("Limpiar filtros")}</button>`)
      : empty("▥", tr("Todavía no hay libros"), tr("Agregá los que tenés, en papel o digitales."), `<button class="button primary" data-action="search-book">${tr("Buscar libros")}</button>`);
}
function openModal(title, eyebrow, html, submit) {
  $("#modal .modal").classList.remove("wide");
  $("#modal-title").textContent = title;
  $("#modal-eyebrow").textContent = eyebrow;
  $("#modal-content").innerHTML = html;
  $("#modal").classList.add("open");
  $("#modal-content form")?.addEventListener("submit", async (e) => {
    if (e.target.matches("[data-comment],[data-post-comment]")) return;
    e.preventDefault();
    try {
      await submit(new FormData(e.target), e.target);
      $("#modal").classList.remove("open");
    } catch (err) {
      toast(err.message);
    }
  });
}
function postComposer(repost = null) {
  let selectedBook = null;
  if (repost) {
    const orig = repost.original;
    openModal(
      tr("Repostear"),
      tr("COMPARTIR CON TU GENTE"),
      `<div class="repost-preview">${orig ? postActivity(orig) : ""}</div><form id="post-form"><div class="field"><label>${tr("Sumá un comentario (opcional)")}</label><textarea name="text" maxlength="1600" placeholder="${tr("¿Qué te gustaría agregar?")}"></textarea></div><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Repostear")}</button></div></form>`,
      async (fd) => {
        await api("/api/posts", {
          method: "POST",
          body: JSON.stringify({
            kind: "repost",
            originalPostId:
              repost.kind === "repost" && repost.original
                ? repost.original.id
                : repost.id,
            text: fd.get("text"),
          }),
        });
        toast(tr("Reposteado en tu perfil ✨"));
        await loadOwn();
        refreshPage();
      },
    );
    return;
  }
  openModal(
    tr("Compartir algo"),
    tr("UNA NOTA, UNA FRASE, UNA IDEA"),
    `<form id="post-form"><div class="field"><label>${tr("¿Qué querés compartir?")}</label><select name="kind" id="post-kind"><option value="note">${tr("Una nota o idea")}</option><option value="quote">${tr("Una frase de un libro")}</option></select></div><div class="field"><label><input type="checkbox" id="link-post-book"> ${tr("Vincular a un libro (opcional)")}</label></div><div class="field hidden" id="quote-book-picker"><label id="post-book-label">${tr("Libro relacionado")}</label><div class="search-bar"><input id="post-book-query" placeholder="${tr("Buscá el título o la autora…")}"><button type="button" class="button" id="post-book-search">${tr("Buscar")}</button></div><div id="post-book-selected"></div><div id="post-book-results" class="results-row"></div></div><div class="field"><label id="post-text-label">${tr("Tu nota")}</label><textarea name="text" required maxlength="1600" placeholder="${tr("Una idea, una recomendación, algo que te quedó resonando…")}"></textarea></div><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Publicar")}</button></div></form>`,
    async (fd) => {
      const kind = fd.get("kind");
      if (kind === "quote" && !selectedBook)
        throw Error(tr("Elegí el libro al que pertenece la frase."));
      await api("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          kind,
          text: fd.get("text"),
          book: selectedBook,
        }),
      });
      toast(kind === "quote" ? tr("Frase compartida ✨") : tr("Nota publicada ✨"));
      await loadOwn();
      refreshPage();
    },
  );
  $("#post-kind").onchange = (e) => {
    const quote = e.target.value === "quote";
    $("#link-post-book").checked = quote;
    $("#link-post-book").disabled = quote;
    $("#quote-book-picker").classList.toggle(
      "hidden",
      !quote && !$("#link-post-book").checked,
    );
    $("#post-book-label").textContent = quote
      ? tr("Libro de la frase")
      : tr("Libro relacionado");
    $("#post-text-label").textContent = quote ? tr("La frase") : tr("Tu nota");
    $("textarea[name=text]").placeholder = quote
      ? tr("Escribí la frase tal como aparece en el libro…")
      : tr("Una idea, una recomendación, algo que te quedó resonando…");
  };
  $("#link-post-book").onchange = (e) =>
    $("#quote-book-picker").classList.toggle(
      "hidden",
      !e.target.checked && $("#post-kind").value !== "quote",
    );
  const search = async () => {
    const q = $("#post-book-query").value.trim();
    if (!q) return;
    $("#post-book-results").innerHTML = `<small>${tr("Buscando…")}</small>`;
    try {
      const d = await fetch(
        "https://openlibrary.org/search.json?q=" +
          encodeURIComponent(q) +
          "&limit=8&fields=key,title,author_name,cover_i",
      ).then((r) => r.json());
      $("#post-book-results").innerHTML =
        d.docs
          .map((x) => {
            const b = {
              key: x.key,
              title: x.title || tr("Sin título"),
              author: (x.author_name || []).slice(0, 2).join(", "),
              cover: x.cover_i
                ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`
                : "",
            };
            return `<div class="search-result" data-post-book="${encodeURIComponent(JSON.stringify(b))}">${cover(b.cover, b.title)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></div>`;
          })
          .join("") || `<small>${tr("No encontramos títulos.")}</small>`;
    } catch {
      $("#post-book-results").innerHTML =
        `<small>${tr("No pudimos conectar con Open Library.")}</small>`;
    }
  };
  $("#post-book-search").onclick = search;
  $("#post-book-query").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      search();
    }
  };
  $("#post-book-results").onclick = (e) => {
    const item = e.target.closest("[data-post-book]");
    if (!item) return;
    selectedBook = JSON.parse(decodeURIComponent(item.dataset.postBook));
    $("#post-book-selected").innerHTML =
      `<div class="selected-book">${cover(selectedBook.cover, selectedBook.title)}<div><strong>${esc(selectedBook.title)}</strong><small>${esc(selectedBook.author || "")}</small></div><button type="button" id="remove-post-book">×</button></div>`;
    $("#post-book-results").innerHTML = "";
    $("#remove-post-book").onclick = () => {
      selectedBook = null;
      $("#post-book-selected").innerHTML = "";
    };
  };
}
const starPicker = (v = 0, id = "rate-stars") =>
  `<div class="star-picker" id="${id}" data-value="${v}" role="group" aria-label="${tr("Tu puntuación")}">${[1, 2, 3, 4, 5].map((i) => `<span class="star ${v >= i ? "on" : v === i - 0.5 ? "half" : ""}">★<button type="button" class="hl" data-rating="${i - 0.5}" aria-label="${tr("{n} estrellas", { n: fmtRate(i - 0.5) })}"></button><button type="button" class="hr" data-rating="${i}" aria-label="${tr(i === 1 ? "{n} estrella" : "{n} estrellas", { n: i })}"></button></span>`).join("")}<span class="rate-val">${v ? fmtRate(v) + " / 5" : tr("Sin puntuar")}</span></div>`;
const paintStars = (box, n, preview = false) => {
  box.querySelectorAll(".star").forEach((s, k) => {
    s.classList.toggle("on", n >= k + 1);
    s.classList.toggle("half", n === k + 0.5);
  });
  if (!preview) box.dataset.value = n;
  const val = box.querySelector(".rate-val");
  if (val) val.textContent = n ? fmtRate(n) + " / 5" : tr("Sin puntuar");
};
function popStars(box, n) {
  if (!box || !n || reduceMotion()) return;
  box.querySelectorAll(".star").forEach((s, k) => {
    if (k + 1 <= Math.ceil(n)) {
      s.style.setProperty("--k", k);
      s.classList.remove("pop");
      void s.offsetWidth;
      s.classList.add("pop");
    }
  });
  const val = box.querySelector(".rate-val");
  if (val) {
    val.classList.remove("roll");
    void val.offsetWidth;
    val.classList.add("roll");
  }
  setTimeout(() => box.querySelectorAll(".pop").forEach((s) => s.classList.remove("pop")), 900);
}
const loveButton = (on, id) => `<button type="button" class="love-btn" id="${id}" aria-pressed="${!!on}" aria-label="${tr("Ponerle un corazón")}" title="${tr("Ponerle un corazón")}">${ico.heartFill}</button>`;
function popLove(btn) {
  if (!btn || reduceMotion()) return;
  btn.classList.add("pop");
  setTimeout(() => btn.classList.remove("pop"), 600);
}
const ratingPicker = (v = 0, loved = false) => `<div class="rate-row">${starPicker(v)}${loveButton(loved, "rate-love")}</div><input type="hidden" name="rating" value="${v}"><input type="hidden" name="loved" value="${loved ? 1 : ""}">`;
function bindRating() {
  const box = $("#rate-stars");
  if (!box) return;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rating]");
    if (!b) return;
    let n = +b.dataset.rating;
    const input = $("input[name=rating]");
    if (+input.value === n) n = 0;
    input.value = n;
    paintStars(box, n);
    popStars(box, n);
  });
  const love = $("#rate-love");
  love.addEventListener("click", () => {
    const input = $("input[name=loved]");
    input.value = input.value ? "" : "1";
    love.setAttribute("aria-pressed", String(!!input.value));
    if (input.value) popLove(love);
  });
}
function readingForm(book = {}, opts = {}) {
  if (!book.title) {
    searchBookModal({ label: tr("¿Qué libro es?"), pick: (b) => readingForm(b, opts) });
    return;
  }
  const r = opts.finish || opts.leave || opts.edit || null,
    finishing = !!opts.finish,
    leaving = !!opts.leave,
    lastPage = myPosts.find((p) => p.kind === "quote" && p.book?.key === (book.key || book.id) && p.page)?.page,
    editing = !!opts.edit,
    key = book.key || book.id || "",
    again = !r && myReadings.some((x) => x.bookId === key && x.finishedAt),
    status = finishing ? "finished" : leaving ? "left" : editing ? (r.finishedAt ? "finished" : r.abandonedAt ? "left" : "reading") : opts.status || "reading",
    seg = r
      ? ""
      : `<div class="segmented three" role="radiogroup" aria-label="${tr("Estado de la lectura")}"><label><input type="radio" name="status" value="reading" ${status === "reading" ? "checked" : ""}><span>${tr("Estoy leyéndolo")}</span></label><label><input type="radio" name="status" value="finished" ${status === "finished" ? "checked" : ""}><span>${tr("Ya lo terminé")}</span></label><label><input type="radio" name="status" value="left" ${status === "left" ? "checked" : ""}><span>${tr("Lo abandoné")}</span></label></div>`;
  openModal(
    finishing ? tr("Terminé de leer") : leaving ? tr("Abandonar libro") : editing ? tr("Editar lectura") : tr("Registrar lectura"),
    tr("TU DIARIO"),
    `<div class="modal-book">${cover(book.cover, book.title)}<div><strong>${esc(book.title)}</strong><small>${esc(book.author || "")}</small></div></div><form><input type="hidden" name="bookTitle" value="${esc(book.title)}"><input type="hidden" name="bookAuthor" value="${esc(book.author || "")}"><input type="hidden" name="bookCover" value="${esc(book.cover || "")}"><input type="hidden" name="bookKey" value="${esc(key)}">${seg}<div class="field only-left"><label for="f-page">${tr("¿Hasta qué página llegaste?")} <small class="quiet">${tr("(opcional)")}</small></label><input id="f-page" name="abandonedPage" inputmode="numeric" maxlength="6" placeholder="${tr("Ej. 120")}" value="${esc(r?.abandonedPage || "")}">${lastPage ? `<p class="hint left-hint">${tr("Tu última frase guardada es de la pág. {n}.", { n: esc(lastPage) })}</p>` : ""}</div><div class="field only-left"><label for="f-why">${tr("¿Por qué lo dejaste?")} <small class="quiet">${tr("(opcional)")}</small></label><textarea id="f-why" name="abandonedReason" maxlength="1000" placeholder="${tr("No era el momento, no me enganchó…")}">${esc(r?.abandonedReason || "")}</textarea></div><div class="field only-finished"><label>${tr("Tu puntuación · de 1 a 5")} <small class="quiet">${tr("(podés usar medias estrellas)")}</small></label>${ratingPicker(r?.rating || 0, r?.loved)}</div><div class="field only-finished"><label for="f-review">${tr("Tu reseña")}</label><textarea id="f-review" name="review" maxlength="3000" placeholder="${tr("¿Qué te dejó esta lectura?")}">${esc(r?.review || "")}</textarea></div><div class="field only-finished"><label><input type="checkbox" name="spoilers" ${r?.spoilers ? "checked" : ""}> ${tr("Esta reseña contiene spoilers")}</label></div><div class="field only-finished"><label><input type="checkbox" name="reread" ${(r ? r.reread : again) ? "checked" : ""}> ${tr("Es una relectura")}</label></div><details class="more"><summary>${tr("Fechas · hoy por defecto")}</summary><div class="form-row"><div class="field"><label for="f-start">${tr("Empecé")}</label><input id="f-start" name="startedAt" type="date" max="${today()}" value="${r?.startedAt || (status === "reading" ? today() : "")}"></div><div class="field only-finished"><label for="f-end">${tr("Terminé")}</label><input id="f-end" name="finishedAt" type="date" max="${today()}" value="${r?.finishedAt || today()}"></div><div class="field only-left"><label for="f-left">${tr("Lo dejé")}</label><input id="f-left" name="abandonedAt" type="date" max="${today()}" value="${r?.abandonedAt || today()}"></div></div><p class="hint only-finished">${tr("Si no elegís nada, se guarda con la fecha de hoy. Si te olvidaste de marcarlo en su momento, cambiá el día en que lo terminaste.")}</p></details><details class="more"><summary>${tr("Más detalles")}</summary><div class="form-row"><div class="field"><label>${tr("Formato")}</label><select name="format">${[["paper", tr("Papel")], ["ebook", tr("Ebook")], ["audio", tr("Audiolibro")]].map(([v, l]) => `<option value="${v}" ${(r?.format || "paper") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div><div class="field"><label>${tr("¿De dónde?")}</label><select name="medium">${[["own", tr("Lo tengo")], ["borrowed", tr("Me lo prestaron")], ["library", tr("Biblioteca")], ["app", tr("App / Kindle")]].map(([v, l]) => `<option value="${v}" ${(r?.medium || "own") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div></details><div class="modal-actions">${editing ? `<button type="button" class="button danger" id="del-reading">${tr("Borrar")}</button>` : ""}${editing && r.abandonedAt && canRestart(r) ? `<button type="button" class="button" id="undo-left">${tr("No lo abandoné")}</button>` : ""}<button class="button" type="button" data-close>${tr("Cancelar")}</button><button class="button primary">${finishing ? tr("Terminé") : leaving ? tr("Abandonar") : editing ? tr("Guardar cambios") : tr("Guardar")}</button></div></form>`,
    async (fd) => {
      const t = (fd.get("bookTitle") || "").trim();
      if (!t) throw Error(tr("Escribí el título del libro."));
      const st = r ? status : fd.get("status") || "reading",
        fin = st === "finished",
        left = st === "left";
      let startedAt = fd.get("startedAt") || "";
      const finishedAt = fin ? fd.get("finishedAt") || today() : "";
      const abandonedAt = left ? fd.get("abandonedAt") || today() : "";
      if (st === "reading" && !startedAt) startedAt = today();
      if (left && startedAt && abandonedAt < startedAt) throw Error(tr("La fecha en que lo dejaste no puede ser anterior a la de inicio."));
      if (fin && startedAt && finishedAt < startedAt) throw Error(tr("La fecha de fin no puede ser anterior a la de inicio."));
      const payload = {
        startedAt,
        finishedAt,
        abandonedAt,
        abandonedPage: left ? fd.get("abandonedPage") || "" : "",
        abandonedReason: left ? fd.get("abandonedReason") || "" : "",
        format: fd.get("format"),
        medium: fd.get("medium"),
        rating: fin ? +fd.get("rating") || 0 : r?.rating || 0,
        review: fin ? fd.get("review") || "" : r?.review || "",
        spoilers: fin && fd.has("spoilers"),
        reread: fin ? fd.has("reread") : !!r?.reread,
        loved: fin ? !!fd.get("loved") : !!r?.loved,
      };
      let saved;
      if (r) saved = await api("/api/readings/" + r.id, { method: "PATCH", body: JSON.stringify(payload) });
      else
        saved = await api("/api/readings", {
          method: "POST",
          body: JSON.stringify({ book: { key: fd.get("bookKey"), title: t, author: fd.get("bookAuthor"), cover: fd.get("bookCover") }, ...payload }),
        });
      await loadOwn();
      if (fin && !editing && spanOf(saved.reading)) {
        refreshPage();
        setTimeout(() => finishedModal(saved.reading, opts.after), 0);
        return;
      }
      toast(editing ? tr("Lectura actualizada") : fin ? tr("¡Lectura registrada!") : left ? tr("Listo, quedó como abandonado") : tr("¡A leer! Empezaste hoy"));
      if (opts.after) setTimeout(opts.after, 0);
      else refreshPage();
    },
  );
  const sync = () => {
    const st = r ? status : $("input[name=status]:checked")?.value;
    for (const k of ["finished", "left"])
      $$("#modal-content .only-" + k).forEach((el) => {
        el.classList.toggle("hidden", st !== k);
        el.querySelectorAll("input,textarea").forEach((i) => (i.disabled = st !== k));
      });
  };
  const fs = $("#f-start");
  fs?.addEventListener("input", () => (fs.dataset.touched = "1"));
  $$("input[name=status]").forEach((i) =>
    i.addEventListener("change", () => {
      if (fs && !fs.dataset.touched) fs.value = i.value === "reading" ? today() : "";
      sync();
    }),
  );
  sync();
  bindRating();
  $("#undo-left")?.addEventListener("click", async () => {
    try {
      await api("/api/readings/" + r.id, { method: "PATCH", body: JSON.stringify({ abandonedAt: "" }) });
      await loadOwn();
      $("#modal").classList.remove("open");
      toast(tr("Volvió a “Leyendo ahora”"));
      if (opts.after) setTimeout(opts.after, 0);
      else refreshPage();
    } catch (err) {
      toast(err.message);
    }
  });
  $("#del-reading")?.addEventListener("click", async () => {
    if (!confirm(tr("¿Borrar esta lectura? También se borran sus me gusta y comentarios."))) return;
    try {
      await api("/api/readings/" + r.id, { method: "DELETE" });
      await loadOwn();
      $("#modal").classList.remove("open");
      toast(tr("Lectura borrada"));
      if (opts.after) setTimeout(opts.after, 0);
      else refreshPage();
    } catch (err) {
      toast(err.message);
    }
  });
}
function quoteForm(book, opts = {}) {
  if (!book?.title) {
    const open = myReadings.filter(isOpen),
      other = () => searchBookModal({ label: tr("¿De qué libro es la frase?"), pick: (x) => quoteForm(x, opts) });
    if (open.length === 1) book = bookOfReading(open[0]);
    else if (open.length > 1) {
      openModal(tr("¿De qué libro es la frase?"), tr("NUEVA FRASE"), `<div class="pick-list">${open.map((r) => `<button type="button" class="g-item" data-qpick="${r.id}">${cover(r.book?.cover, r.book?.title || tr("Libro"))}<div><strong>${esc(r.book?.title || "")}</strong><small>${esc(r.book?.author || "")}</small></div></button>`).join("")}<button type="button" class="g-item" data-qpick="other"><div><strong>${tr("Otro libro…")}</strong></div></button></div>`, async () => {});
      $("#modal-content").onclick = (e) => {
        const b = e.target.closest("[data-qpick]");
        if (!b) return;
        $("#modal").classList.remove("open");
        if (b.dataset.qpick === "other") setTimeout(other, 0);
        else {
          const r = myReadings.find((x) => x.id === b.dataset.qpick);
          if (r) setTimeout(() => quoteForm(bookOfReading(r), opts), 0);
        }
      };
      return;
    } else {
      other();
      return;
    }
  }
  openModal(
    tr("Guardar una frase"),
    tr("TU DIARIO DE LECTURA"),
    `<div class="modal-book">${cover(book.cover, book.title)}<div><strong>${esc(book.title)}</strong><small>${esc(book.author || "")}</small></div></div><form><div class="field"><label for="q-text">${tr("La frase")}</label><textarea id="q-text" name="text" required maxlength="1600" placeholder="${tr("La frase que te marcó…")}"></textarea></div><div class="form-row"><div class="field"><label for="q-page">${tr("Página (opcional)")}</label><input id="q-page" name="page" inputmode="numeric" maxlength="6" placeholder="${tr("Ej. 120")}"></div><div class="field"><label><input type="checkbox" name="spoilers"> ${tr("Tiene spoilers")}</label></div></div><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Guardar frase")}</button></div></form>`,
    async (fd) => {
      const text = (fd.get("text") || "").trim();
      if (!text) throw Error(tr("Escribí la frase."));
      await api("/api/posts", { method: "POST", body: JSON.stringify({ kind: "quote", text, page: fd.get("page"), spoilers: fd.has("spoilers"), book: { key: book.key || book.id || "", title: book.title, author: book.author, cover: book.cover } }) });
      await loadOwn();
      toast(tr("Frase guardada en tu diario"));
      if (opts.after) setTimeout(opts.after, 0);
      else refreshPage();
    },
  );
  const ta = $("#q-text");
  ta?.focus();
  ta?.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $("#modal-content form").requestSubmit();
  });
}
function editPost(p, opts = {}) {
  const isQuote = p.kind === "quote";
  openModal(
    p.kind === "repost" ? tr("Editar tu nota") : isQuote ? tr("Editar frase") : tr("Editar publicación"),
    tr("TU PUBLICACIÓN"),
    `<form><div class="field"><label for="f-post">${tr("Texto")}</label><textarea id="f-post" name="text" maxlength="1600" ${p.kind === "repost" ? "" : "required"}>${esc(p.text)}</textarea></div>${isQuote ? `<div class="form-row"><div class="field"><label for="f-page">${tr("Página (opcional)")}</label><input id="f-page" name="page" inputmode="numeric" maxlength="6" value="${esc(p.page || "")}"></div><div class="field"><label><input type="checkbox" name="spoilers" ${p.spoilers ? "checked" : ""}> ${tr("Tiene spoilers")}</label></div></div>` : ""}<div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Guardar")}</button></div></form>`,
    async (fd) => {
      await api("/api/posts/" + p.id, { method: "PATCH", body: JSON.stringify({ text: fd.get("text"), ...(isQuote ? { page: fd.get("page") || "", spoilers: fd.has("spoilers") } : {}) }) });
      await loadOwn();
      toast(tr("Publicación actualizada"));
      if (opts.after) setTimeout(opts.after, 0);
      else refreshPage();
    },
  );
}
// Sinopsis traducidas en esta visita, para no volver a pedirlas cada vez que se redibuja la ficha.
const synopses = new Map();
// Muestra la sinopsis original y la cambia por la traducción cuando llega.
async function showSynopsis(key, original) {
  const box = $("#syn"),
    id = LANG + key;
  const draw = (text, note = "", other = null) => {
    box.innerHTML = `<p class="synopsis" id="synopsis">${esc(text)}</p>${text.length > 320 ? `<button class="text-btn" id="syn-more">${tr("Leer más")}</button>` : ""}${note || other ? `<div class="syn-note" role="status">${note ? `<span>${note}</span>` : ""}${other ? `<button class="text-btn" id="syn-swap">${other.label}</button>` : ""}</div>` : ""}`;
    if (other) $("#syn-swap").onclick = other.show;
  };
  const translated = (text) => draw(text, tr("Traducción automática"), { label: tr("Ver original"), show: () => draw(original, "", { label: tr("Ver traducción"), show: () => translated(text) }) });
  draw(original);
  if (!synopses.has(id)) {
    const slow = setTimeout(() => box.isConnected && draw(original, tr("Traduciendo la sinopsis…")), 500);
    try {
      synopses.set(id, (await api(`/api/synopsis?id=${encodeURIComponent(key)}&lang=${LANG}`)).text);
    } catch (err) {
      // 404: el servidor local no traduce, así que queda la original sin aviso.
      if (box.isConnected) draw(original, err.status === 404 ? "" : tr("No pudimos traducir esta sinopsis por ahora."));
      return;
    } finally {
      clearTimeout(slow);
    }
    if (!box.isConnected) return;
  }
  const text = synopses.get(id);
  if (text) translated(text);
  else draw(original);
}
async function bookPage(ref, o = {}) {
  const popN = o.pop,
    popL = o.popLove;
  o = { ...o, pop: undefined, popLove: undefined };
  const key = ref.key || ref.id || "",
    book = { key, title: ref.title, author: ref.author, cover: ref.cover };
  openModal(ref.title || tr("Libro"), tr("FICHA DEL LIBRO"), `<div class="quiet" style="padding:30px 0">${tr("Cargando ficha…")}</div>`, async () => {});
  $("#modal .modal").classList.add("wide");
  const works = key.startsWith("/works/"),
    getJson = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [info, work] = await Promise.all([
    api("/api/book?id=" + encodeURIComponent(key)).catch(() => ({})),
    works ? getJson("https://openlibrary.org" + key + ".json") : null,
  ]);
  if ($("#modal-eyebrow").textContent !== tr("FICHA DEL LIBRO")) return;
  const mine = myReadings.filter((r) => r.bookId === key),
    open = mine.find(isOpen),
    left = mine.find((r) => r.abandonedAt),
    done = mine.filter((r) => r.finishedAt),
    last = done[0] || open,
    shelf = info.shelf,
    wish = shelf?.ownership === "wishlist",
    owned = !!shelf && !wish,
    avg = info.avg || 0,
    cnt = info.count || 0,
    state = open ? "reading" : done.length ? "read" : left ? "left" : wish ? "wish" : "",
    copyFmt = owned ? (shelf.format === "audio" ? "audio" : shelf.format === "ebook" || shelf.format === "digital" ? "ebook" : "paper") : "none";
  const qs = info.quotes || [];
  qs.forEach((q) => postCache.set(q.id, q));
  const myQ = qs.filter((q) => q.userId === me.id),
    otherQ = qs.filter((q) => q.userId !== me.id),
    evs = [
      ...mine.flatMap((r) => [
        r.startedAt || isOpen(r) ? { at: r.startedAt ? r.startedAt + (mine.some((x) => x !== r && x.abandonedAt === r.startedAt && x.createdAt < r.createdAt) ? "T23:59:58.5" : "T00:00:00") : r.createdAt, t: "start", r, day: r.startedAt || localDay(r.createdAt) } : null,
        r.finishedAt ? { at: r.finishedAt + "T23:59:59", t: "end", r, day: r.finishedAt } : null,
        r.abandonedAt ? { at: r.abandonedAt + "T23:59:58", t: "left", r, day: r.abandonedAt } : null,
      ]).filter(Boolean),
      ...myQ.map((q) => ({ at: q.createdAt, t: "quote", q })),
    ].sort((a, b) => a.at.localeCompare(b.at)),
    journal = evs
      .map((ev) =>
        ev.t === "quote"
          ? `<div class="jr-item"><span class="jr-dot q"></span><div>${quoteBlock(ev.q, true)}<small class="quiet">${fmtDay(localDay(ev.q.createdAt))}${ev.q.page ? " · " + tr("pág. {n}", { n: esc(ev.q.page) }) : ""}${ev.q.spoilers ? (" " + tr("· spoiler")) : ""}</small> <button class="text-btn" data-qedit="${ev.q.id}">${tr("Editar")}</button><button class="text-btn" data-qdel="${ev.q.id}">${tr("Borrar")}</button></div></div>`
          : `<div class="jr-item"><span class="jr-dot${ev.t === "left" ? " left" : ""}"></span><div><strong>${ev.t === "start" ? tr("Empezaste a leerlo") : ev.t === "left" ? leftText(ev.r) : tr("Lo terminaste")}</strong> <small class="quiet">${fmtDay(ev.day)}${ev.t === "end" && spanOf(ev.r) ? ` · <b class="jr-span">${spanText(spanOf(ev.r))}</b>` : ""}${ev.r.reread ? (" " + tr("· relectura")) : ""}</small> ${ev.t === "end" ? ratingLine(ev.r) : ""} <button class="text-btn" data-edit-reading="${ev.r.id}">${tr("Editar")}</button>${ev.t === "left" ? leftReason(ev.r) : ""}</div></div>`,
      )
      .join("");
  let desc = typeof work?.description === "string" ? work.description : work?.description?.value || "";
  desc = desc.split(/\r?\n-{3,}/)[0].replace(/\[([^\]]+)\]\[\d+\]/g, "$1").replace(/\(\[source\][^)]*\)/gi, "").trim();
  const subjects = (work?.subjects || []).slice(0, 6),
    reviews = (info.reviews || [])
      .map((r) => `<article class="bk-review">${avatar(r.user || {})}<div><div><strong${pl(r.user)}>${esc(r.user?.displayName || r.user?.username || "")}</strong> ${ratingLine(r)} <small class="quiet">${when(r.finishedAt || r.createdAt)}</small></div>${r.spoilers && r.userId !== me.id ? `<details class="spoiler"><summary>${tr("Reseña con spoilers · tocá para verla")}</summary><div>${esc(r.review)}</div></details>` : `<p>${esc(r.review)}</p>`}</div></article>`)
      .join("");
  $("#modal-content").innerHTML = `<div class="bk-sheet"><div class="bk-head">${cover(ref.cover, ref.title || tr("Libro"))}<div><h1>${esc(ref.title || "")}</h1><div class="bk-author">${esc(ref.author || tr("Autoría desconocida"))}</div><div class="big-rating tip" tabindex="0" data-tip="${tr("Promedio calculado solo con las puntuaciones de Bookish. No incluye otras plataformas.")}">${cnt ? `<strong data-count="${avg.toFixed(2)}" data-dec="1">${decimal(avg.toFixed(1))}</strong><div>${stars(Math.round(avg * 2) / 2)}<small>${tr(cnt === 1 ? "{n} puntuación en Bookish ⓘ" : "{n} puntuaciones en Bookish ⓘ", { n: cnt })}</small></div>` : `<small>${tr("Todavía sin puntuaciones en Bookish ⓘ")}</small>`}</div><small class="quiet">${tr(info.readers === 1 ? "{n} persona lo leyó" : "{n} personas lo leyeron", { n: info.readers || 0 })} · ${tr("{n} leyéndolo ahora", { n: info.readingNow || 0 })}</small>${subjects.length ? `<div class="chips">${subjects.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : ""}</div></div>${desc ? '<div id="syn"></div>' : `<p class="quiet" style="margin-top:14px">${works ? tr("Todavía no hay sinopsis para este libro en Open Library.") : tr("Este libro se cargó a mano, así que no tiene sinopsis.")}</p>`}<div class="bk-block"><div class="bk-label">${tr("Mi lectura")}</div><div class="seg-btns states" role="group" aria-label="${tr("Estado de lectura")}">${[["wish", tr("Quiero leerlo")], ["reading", tr("Leyendo")], ["read", tr("Leído")], ["left", tr("Abandonado")]].map(([v, l]) => `<button type="button" class="${state === v ? "on" : ""}" aria-pressed="${state === v}" data-bk="state-${v}">${l}</button>`).join("")}</div>${state === "left" ? `<button class="button primary bk-restart" data-bk="state-reading">${tr("Empezar de nuevo")}</button>` : ""}</div><div class="bk-block"><div class="bk-label">${tr("Mi copia")}</div><div class="seg-btns" style="grid-template-columns:repeat(3,1fr)" role="group" aria-label="${tr("Formato de tu copia")}">${[["none", tr("No la tengo")], ["paper", tr("Papel")], ["digital", tr("Digital")]].map(([v, l]) => `<button type="button" class="${(copyFmt === "none" ? "none" : copyFmt === "paper" ? "paper" : "digital") === v ? "on" : ""}" aria-pressed="${(copyFmt === "none" ? "none" : copyFmt === "paper" ? "paper" : "digital") === v}" data-bk="copy-${v}">${l}</button>`).join("")}</div>${copyFmt === "ebook" || copyFmt === "audio" ? `<div class="seg-btns" style="grid-template-columns:repeat(2,1fr);margin-top:6px" role="group" aria-label="${tr("Tipo de digital")}">${[["ebook", tr("Ebook")], ["audio", tr("Audiolibro")]].map(([v, l]) => `<button type="button" class="${copyFmt === v ? "on" : ""}" aria-pressed="${copyFmt === v}" data-bk="copy-${v}">${l}</button>`).join("")}</div>` : ""}${copyFmt === "paper" ? `<label class="chk"><input type="checkbox" data-bk="lent" ${shelf.ownership === "borrowed" ? "checked" : ""}> ${tr("Me lo prestaron")}</label>` : ""}</div><div class="bk-tools"><button class="button" data-bk="list">${ico.list} ${tr("Agregar a lista")}</button><button class="button" data-bk="quote">${ico.quote} ${tr("Guardar una frase")}</button></div>${o.lists ? `<div class="bk-lists">${(info.lists || []).map((l) => `<button class="chip-btn ${l.has ? "on" : ""}" data-bk-list="${l.id}">${l.has ? "✓" : "＋"} ${esc(l.title)}</button>`).join("") || `<span class="quiet">${tr("Todavía no tenés listas.")}</span>`}<button class="chip-btn" data-bk="newlist">${tr("＋ Nueva lista")}</button></div>` : ""}${left && !last ? "" : `<div class="field"><label>${tr("Tu puntuación")}</label><div class="rate-row">${starPicker(last?.rating || 0, "bk-stars")}${loveButton(last?.loved, "bk-love")}</div></div>`}${journal ? `<h3 class="bk-section">${tr("Tu diario de este libro")}</h3><div class="journal">${journal}</div>` : ""}${otherQ.length ? `<h3 class="bk-section">${tr("Frases de otros lectores")}</h3>${otherQ.map((q) => `<article class="bk-review">${avatar(q.user || {})}<div><strong${pl(q.user)}>${esc(q.user?.displayName || q.user?.username || "")}</strong> <small class="quiet">${q.page ? tr("pág. {n}", { n: esc(q.page) }) : ""}</small>${quoteBlock(q, false)}</div></article>`).join("")}` : ""}<h3 class="bk-section">${tr("Reseñas")}</h3>${reviews || `<p class="quiet">${tr("Todavía no hay reseñas de este libro.")}</p>`}</div>`;
  if (desc) showSynopsis(key, desc);
  animateNumbers($("#modal-content"));
  if (popN) popStars($("#bk-stars"), popN);
  if (popL) popLove($("#bk-love"));
  const again = (x) => bookPage(ref, x),
    reload = async (x) => {
      await loadOwn();
      again(x);
    },
    shelfPost = (ownership, physicalStatus, format) => {
      const s = myShelf.find((x) => x.id === key);
      return api("/api/shelf", { method: "POST", body: JSON.stringify({ book, ownership, physicalStatus, format, edition: s?.edition || "", location: s?.location || "" }) });
    };
  $("#modal-content").onclick = async (e) => {
    const star = e.target.closest("#bk-stars [data-rating]"),
      bk = e.target.closest("[data-bk]")?.dataset.bk,
      bl = e.target.closest("[data-bk-list]"),
      er = e.target.closest("[data-edit-reading]"),
      qe = e.target.closest("[data-qedit]"),
      qd = e.target.closest("[data-qdel]");
    try {
      if (e.target.id === "syn-more") {
        $("#synopsis").classList.toggle("full");
        e.target.textContent = $("#synopsis").classList.contains("full") ? tr("Leer menos") : tr("Leer más");
      } else if (star) {
        const n = +star.dataset.rating;
        if (last) await api("/api/readings/" + last.id, { method: "PATCH", body: JSON.stringify({ rating: last.rating === n ? 0 : n }) });
        else {
          await api("/api/readings", { method: "POST", body: JSON.stringify({ book, startedAt: "", finishedAt: today(), rating: n, format: "paper", medium: "own" }) });
          toast(tr("Lectura registrada con tu puntuación"));
        }
        await reload({ ...o, pop: last && last.rating === n ? 0 : n });
      } else if (e.target.closest("#bk-love")) {
        const loved = !last?.loved;
        if (last) await api("/api/readings/" + last.id, { method: "PATCH", body: JSON.stringify({ loved }) });
        else {
          await api("/api/readings", { method: "POST", body: JSON.stringify({ book, startedAt: "", finishedAt: today(), loved, format: "paper", medium: "own" }) });
          toast(tr("Lectura registrada con tu corazón"));
        }
        await reload({ ...o, popLove: loved });
      } else if (bk === "state-wish") {
        if (wish) {
          await api("/api/shelf", { method: "DELETE", body: JSON.stringify({ id: key }) });
          await reload(o);
        } else if (left && !open && !done.length) toast(tr("Lo tenés como abandonado. Tocá «Empezar de nuevo» cuando quieras volver."));
        else if (open || done.length) toast(tr("Ya empezaste este libro. Podés cambiarlo editando tu lectura."));
        else if (owned) toast(tr("Ya lo tenés en tu estantería."));
        else {
          await shelfPost("wishlist", "unread");
          await reload(o);
        }
      } else if (bk === "state-reading" && !open && mine[0]?.abandonedAt) {
        await restartReading(mine[0]);
        again(o);
      } else if (bk === "state-left") {
        const l = !open && mine[0]?.abandonedAt ? mine[0] : null;
        readingForm(book, { ...(open ? { leave: open } : l ? { edit: l } : { status: "left" }), after: () => again(o) });
      } else if (bk === "state-reading") {
        if (!open && (!done.length || confirm(tr("Ya lo leíste. ¿Empezar una relectura?")))) {
          await api("/api/readings", { method: "POST", body: JSON.stringify({ book, startedAt: today(), finishedAt: "", format: "paper", medium: "own", reread: done.length > 0 }) });
          toast(tr("¡A leer! Empezaste hoy"));
          await reload(o);
        }
      } else if (bk === "state-read") readingForm(book, open ? { finish: open, after: () => again(o) } : { status: "finished", after: () => again(o) });
      else if (bk?.startsWith("copy-")) {
        const f = bk.slice(5);
        if (f === "none") {
          if (owned) {
            await api("/api/shelf", { method: "DELETE", body: JSON.stringify({ id: key }) });
            await reload(o);
          }
        } else {
          const nf = f === "digital" ? (copyFmt === "audio" ? "audio" : "ebook") : f;
          await shelfPost(nf === "paper" && shelf?.ownership === "borrowed" ? "borrowed" : "owned", done.length || shelf?.physicalStatus === "read" ? "read" : "unread", nf);
          await reload(o);
        }
      } else if (bk === "lent") {
        await shelfPost(e.target.checked ? "borrowed" : "owned", shelf?.physicalStatus || "unread");
        await reload(o);
      }
      else if (bk === "list") again({ lists: !o.lists });
      else if (bk === "newlist") newList();
      else if (bl) {
        await api("/api/lists/" + bl.dataset.bkList + "/books", { method: "POST", body: JSON.stringify({ book }) });
        await reload({ lists: true });
      } else if (bk === "quote") quoteForm(book, { after: () => again(o) });
      else if (qe) {
        const p = postCache.get(qe.dataset.qedit);
        if (p) editPost(p, { after: () => again(o) });
      } else if (qd) {
        if (confirm(tr("¿Borrar esta frase?"))) {
          await api("/api/posts/" + qd.dataset.qdel, { method: "DELETE" });
          await reload(o);
        }
      } else if (er) {
        const r = myReadings.find((x) => x.id === er.dataset.editReading);
        if (r) readingForm(bookOfReading(r), { edit: r, after: () => again(o) });
      }
    } catch (err) {
      toast(err.message);
    }
  };
}
let gTimer = null,
  gSeq = 0;
async function globalSearch(q) {
  const seq = ++gSeq,
    drop = $("#global-drop");
  drop.classList.add("open");
  drop.innerHTML = `<div class="quiet" style="padding:12px">${tr("Buscando…")}</div>`;
  const [books, people] = await Promise.all([
    fetch("https://openlibrary.org/search.json?q=" + encodeURIComponent(q) + "&limit=6&fields=key,title,author_name,cover_i").then((r) => r.json()).then((d) => d.docs || []).catch(() => null),
    api("/api/users?q=" + encodeURIComponent(q)).then((d) => d.users || []).catch(() => []),
  ]);
  if (seq !== gSeq) return;
  const bookItems = (books || []).map((b) => {
    const bk = { key: b.key, title: b.title, author: (b.author_name || [])[0] || "", cover: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : "" };
    return `<button class="g-item" data-open-book="${bookRef(bk)}">${cover(bk.cover, bk.title)}<div><strong>${esc(bk.title)}</strong><small>${esc(bk.author)}</small></div></button>`;
  });
  drop.innerHTML =
    `<div class="g-title">${tr("LIBROS")}</div>${books === null ? `<div class="quiet" style="padding:8px 10px">${tr("No pudimos conectar con Open Library.")}</div>` : bookItems.join("") || `<div class="quiet" style="padding:8px 10px">${tr("Sin resultados.")}</div>`}` +
    `<div class="g-title">${tr("PERSONAS")}</div>${people.slice(0, 5).map((u) => `<button class="g-item" data-open-profile="${esc(u.username)}">${avatar(u)}<div><strong>${esc(u.displayName)}</strong><small>@${esc(u.username)}</small></div></button>`).join("") || `<div class="quiet" style="padding:8px 10px">${tr("Sin resultados.")}</div>`}`;
}
document.addEventListener("mouseover", (e) => {
  const b = e.target.closest?.(".star-picker [data-rating]");
  if (b) paintStars(b.closest(".star-picker"), +b.dataset.rating, true);
});
document.addEventListener("mouseout", (e) => {
  const box = e.target.closest?.(".star-picker");
  if (box && !box.contains(e.relatedTarget)) paintStars(box, +box.dataset.value || 0);
});
(function authTicker() {
  const items = [...document.querySelectorAll(".auth-ticker .t-item")],
    dots = [...document.querySelectorAll(".auth-ticker .t-dots i")];
  if (items.length < 2 || reduceMotion()) return;
  let i = 0;
  setInterval(() => {
    if (!$("#auth-screen")?.classList.contains("visible")) return;
    items[i].classList.remove("on");
    dots[i]?.classList.remove("on");
    i = (i + 1) % items.length;
    items[i].classList.add("on");
    dots[i]?.classList.add("on");
  }, 3200);
})();
const addMenuHtml = () => `<button role="menuitem" data-action="new-reading">${ico.book} ${tr("Registrar lectura")}</button><button role="menuitem" data-action="new-quote">${ico.quote} ${tr("Guardar una frase")}</button><button role="menuitem" data-action="add-shelf">${ico.plus} ${tr("Libro a mi estantería")}</button><button role="menuitem" data-action="add-wish">${ico.heart} ${tr("Libro a mi wishlist")}</button>`;
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && currentPage === "shelf" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) {
    e.preventDefault();
    $("#lib-q")?.focus();
  }
  if (e.key === "Escape") $$(".add-menu.open,.pop-menu.open").forEach((m) => m.classList.remove("open"));
});
document.addEventListener("change", (e) => {
  const ls = e.target.closest?.("[data-lib-sort]");
  if (ls) {
    libState.sort = ls.value;
    libUpdate();
  }
});
document.addEventListener("input", (e) => {
  const qi = e.target.closest?.("[data-lib-q]");
  if (qi) {
    libState.q = qi.value;
    libUpdate();
  }
});
$("#global-q").addEventListener("input", (e) => {
  clearTimeout(gTimer);
  const q = e.target.value.trim();
  if (q.length < 2) {
    $("#global-drop").classList.remove("open");
    return;
  }
  gTimer = setTimeout(() => globalSearch(q), 350);
});
function shelfDest() {
  if (currentPage === "wishlist") return { ownership: "wishlist", physicalStatus: "unread", format: "paper", label: tr("Sumar a tu wishlist") };
  const s = libState,
    digital = s.scope === "digital";
  return {
    ownership: s.lent && !digital ? "borrowed" : "owned",
    physicalStatus: s.st === "read" ? "read" : "unread",
    format: digital ? (s.fmts.includes("audio") && !s.fmts.includes("ebook") ? "audio" : "ebook") : "paper",
    label: tr("Sumar a mis libros"),
  };
}
async function quickAdd(book, dest) {
  try {
    await api("/api/shelf", {
      method: "POST",
      body: JSON.stringify({ book, ownership: dest.ownership, physicalStatus: dest.physicalStatus, format: dest.format, edition: "", location: "" }),
    });
    await loadOwn();
    $("#modal").classList.remove("open");
    toast(dest.ownership === "wishlist" ? tr("A tu wishlist") : tr("Libro agregado a tu estantería"));
    refreshPage();
  } catch (err) {
    toast(err.message);
  }
}
function searchBookModal(dest) {
  const fmtSeg = dest && !dest.pick && dest.ownership !== "wishlist" ? `<div class="dest-format"><div class="segmented" role="radiogroup" aria-label="${tr("Formato")}"><label><input type="radio" name="dformat" value="paper" ${dest.format === "paper" ? "checked" : ""}><span>${tr("Papel")}</span></label><label><input type="radio" name="dformat" value="digital" ${dest.format !== "paper" ? "checked" : ""}><span>${tr("Digital")}</span></label></div><div class="dest-sub" data-for="paper"><label class="chk"><input type="checkbox" name="dlent" ${dest.ownership === "borrowed" ? "checked" : ""}> ${tr("Me lo prestaron")}</label></div><div class="dest-sub" data-for="digital"><div class="segmented" role="radiogroup" aria-label="${tr("Tipo de digital")}"><label><input type="radio" name="dsub" value="ebook" ${dest.format !== "audio" ? "checked" : ""}><span>${tr("Ebook")}</span></label><label><input type="radio" name="dsub" value="audio" ${dest.format === "audio" ? "checked" : ""}><span>${tr("Audiolibro")}</span></label></div></div></div>` : "";
  openModal(
    dest ? dest.label : tr("Encontrá un libro"),
    tr("CATÁLOGO ABIERTO"),
    `<p style="font-size:11px;color:var(--muted)">${tr("Buscamos en Open Library para que encuentres la ficha correcta.")}</p>${fmtSeg}<div class="search-bar"><input id="modal-book-q" placeholder="${tr("Título o autora…")}"><button class="button primary" id="modal-book-search">${tr("Buscar")}</button></div><div class="results-row" id="modal-book-results"></div><div class="field"><label>${tr("¿No aparece?")}</label><button class="button" id="manual-book">${tr("Agregar título manualmente")}</button></div>`,
    async () => {},
  );
  const withFmt = () => {
    if (!dest || dest.pick || dest.ownership === "wishlist") return dest;
    const digital = $("input[name=dformat]:checked")?.value === "digital";
    return { ...dest, format: digital ? $("input[name=dsub]:checked")?.value || "ebook" : "paper", ownership: !digital && $("input[name=dlent]")?.checked ? "borrowed" : "owned" };
  };
  const syncDestFmt = () => {
    const digital = $("input[name=dformat]:checked")?.value === "digital";
    $$(".dest-sub").forEach((el) => el.classList.toggle("hidden", (el.dataset.for === "digital") !== digital));
  };
  $$("input[name=dformat]").forEach((i) => i.addEventListener("change", syncDestFmt));
  syncDestFmt();
  const doSearch = async () => {
    const q = $("#modal-book-q").value.trim();
    if (!q) return;
    $("#modal-book-results").innerHTML = `<small>${tr("Buscando…")}</small>`;
    try {
      const d = await fetch(
        "https://openlibrary.org/search.json?q=" +
          encodeURIComponent(q) +
          "&limit=10&fields=key,title,author_name,cover_i",
      ).then((r) => r.json());
      $("#modal-book-results").innerHTML =
        d.docs
          .map((x) => {
            const b = {
              key: x.key,
              title: x.title || tr("Sin título"),
              author: (x.author_name || []).slice(0, 2).join(", "),
              cover: x.cover_i
                ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`
                : "",
            };
            return `<div class="search-result" data-book="${encodeURIComponent(JSON.stringify(b))}">${cover(b.cover, b.title)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></div>`;
          })
          .join("") || `<small>${tr("No encontramos títulos.")}</small>`;
    } catch {
      $("#modal-book-results").innerHTML =
        `<small>${tr("No pudimos conectar con Open Library.")}</small>`;
    }
  };
  $("#modal-book-search").onclick = doSearch;
  $("#modal-book-q").onkeydown = (e) => {
    if (e.key === "Enter") doSearch();
  };
  $("#modal-book-results").onclick = (e) => {
    const el = e.target.closest("[data-book]");
    if (el) {
      const b = JSON.parse(decodeURIComponent(el.dataset.book));
      if (dest?.pick) {
        $("#modal").classList.remove("open");
        setTimeout(() => dest.pick(b), 0);
      } else if (dest) quickAdd(b, withFmt());
      else {
        $("#modal").classList.remove("open");
        bookChoice(b);
      }
    }
  };
  $("#manual-book").onclick = () => {
    $("#modal").classList.remove("open");
    bookChoice({}, withFmt());
  };
}
function bookChoice(b, dest) {
  openModal(
    b.title ? tr("¿Qué querés hacer?") : tr("Agregar un libro"),
    tr("TU ESTANTERÍA"),
    `<div class="modal-book">${cover(b.cover, b.title || tr("Tu libro"))}<div><strong>${esc(b.title || tr("Agregar manualmente"))}</strong><small>${esc(b.author || tr("Podés editar estos datos"))}</small></div></div><div class="field"><label>${tr("Título")}</label><input id="choice-title" value="${esc(b.title || "")}" placeholder="${tr("Título del libro")}"></div><div class="field"><label>${tr("Autora o autor")}</label><input id="choice-author" value="${esc(b.author || "")}" placeholder="${tr("Nombre")}"></div><div class="field"><label>${tr("Quiero…")}</label><select id="choice-action"><option value="wishlist">${tr("Guardarlo en mi wishlist")}</option><option value="owned">${tr("Sumarlo a mis libros (sin leer)")}</option><option value="reading">${tr("Registrar que lo leí")}</option></select></div><div class="modal-actions"><button class="button" data-close>${tr("Cancelar")}</button><button class="button primary" id="choice-save">${tr("Continuar")}</button></div>`,
    async () => {},
  );
  if (dest) {
    $("#choice-action").closest(".field").remove();
    $("#choice-save").textContent = dest.pick ? tr("Continuar") : tr("Guardar");
  }
  $("#choice-save").onclick = async () => {
    const book = {
      key:
        b.key ||
        b.id ||
        $("#choice-title").value.toLowerCase().replace(/\W+/g, "-"),
      title: $("#choice-title").value.trim(),
      author: $("#choice-author").value.trim(),
      cover: b.cover || "",
    };
    if (!book.title) {
      toast(tr("El libro necesita título"));
      return;
    }
    if (dest?.pick) {
      $("#modal").classList.remove("open");
      setTimeout(() => dest.pick(book), 0);
      return;
    }
    if (dest) {
      await quickAdd(book, dest);
      return;
    }
    const action = $("#choice-action").value;
    if (action === "reading") {
      $("#modal").classList.remove("open");
      readingForm(book);
      return;
    }
    await api("/api/shelf", {
      method: "POST",
      body: JSON.stringify({
        book,
        ownership: action,
        physicalStatus: "unread",
        edition: "",
        location: "",
      }),
    });
    await loadOwn();
    $("#modal").classList.remove("open");
    toast(
      action === "wishlist"
        ? tr("A tu wishlist ✨")
        : tr("Libro agregado a tu estantería"),
    );
    refreshPage();
  };
}
function editProfile() {
  openModal(
    tr("Editar perfil"),
    tr("TU PERFIL"),
    `<form class="profile-form"><div class="field"><label>${tr("Nombre visible")}</label><input name="displayName" maxlength="50" value="${esc(me.displayName)}"></div><div class="field"><label>${tr("Bio")}</label><textarea name="bio" maxlength="240" placeholder="${tr("Contale algo a tu comunidad")}">${esc(me.bio || "")}</textarea></div><div class="field"><label>${tr("Meta de lectura {year} (libros)", { year: new Date().getFullYear() })}</label><input name="goal" type="number" min="0" max="1000" value="${me.goal || ""}" placeholder="${tr("Ej. 24")}"></div>${photoRemovers()}<div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Guardar cambios")}</button></div></form>`,
    async (fd) => {
      const d = await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: fd.get("displayName"),
          bio: fd.get("bio"),
          goal: fd.get("goal"),
        }),
      });
      me = d.user;
      await showApp();
      toast(tr("Perfil actualizado"));
    },
  );
}
const FAV_MAX = 4;
function favoritesHtml(favs = [], mine = false) {
  if (!favs.length && !mine) return "";
  const slots = favs.map((b) => `<div class="fav-slot">${cover(b.cover, b.title, bookRef(b))}</div>`);
  if (mine)
    while (slots.length < FAV_MAX) slots.push(`<button type="button" class="fav-slot fav-empty" data-action="edit-favorites" aria-label="${tr("Elegir un libro favorito")}">${ico.plus}</button>`);
  return `<section class="favs"><div class="section-heading"><h2>${tr("Libros favoritos")}</h2>${mine ? `<button data-action="edit-favorites">${favs.length ? tr("Editar") : tr("Elegir")}</button>` : ""}</div><div class="fav-row">${slots.join("")}</div></section>`;
}
// Libros propios para sugerir como favoritos: primero los leídos con mejor puntaje, después el resto de la estantería.
function favCandidates() {
  const books = new Map(),
    add = (b) => b.key && !books.has(b.key) && books.set(b.key, b);
  myReadings
    .filter((r) => r.finishedAt)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .forEach((r) => add(bookOfReading(r)));
  myShelf.filter((b) => b.ownership !== "wishlist").forEach((b) => add({ key: b.id, title: b.title, author: b.author, cover: b.cover }));
  return [...books.values()];
}
async function editFavorites() {
  let favs;
  try {
    favs = (await api("/api/profile")).profile.favorites;
  } catch (err) {
    toast(err.message);
    return;
  }
  openModal(
    tr("Tus 4 favoritos"),
    tr("TU PERFIL"),
    `<div class="fav-row" id="fav-slots"></div><div class="field"><label for="fav-q">${tr("Agregar un libro")}</label><input id="fav-q" type="search" placeholder="${tr("Buscá un título o autoría")}" autocomplete="off"></div><div id="fav-out" class="lb-out fav-out"></div><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button type="button" class="button primary" id="fav-save">${tr("Guardar favoritos")}</button></div>`,
    async () => {},
  );
  const slots = $("#fav-slots"),
    out = $("#fav-out"),
    input = $("#fav-q"),
    own = favCandidates(),
    norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let results = own,
    note = own.length ? "" : tr("Escribí para buscar en Open Library."),
    timer;
  const draw = () => {
    slots.innerHTML = Array.from({ length: FAV_MAX }, (_, i) => {
      const b = favs[i];
      if (!b) return `<div class="fav-slot fav-empty" aria-label="${tr("Lugar {n} libre", { n: i + 1 })}">${i + 1}</div>`;
      return `<div class="fav-slot">${cover(b.cover, b.title)}<button type="button" class="fav-rm" data-fav-rm="${i}" aria-label="${tr("Quitar {title}", { title: esc(b.title) })}">×</button><div class="lb-ctl"><button type="button" data-fav-move="${i}:-1" aria-label="${tr("Mover {title} a la izquierda", { title: esc(b.title) })}" ${i === 0 ? "disabled" : ""}>←</button><button type="button" data-fav-move="${i}:1" aria-label="${tr("Mover {title} a la derecha", { title: esc(b.title) })}" ${i === favs.length - 1 ? "disabled" : ""}>→</button></div></div>`;
    }).join("");
    out.innerHTML =
      results
        .map((b, i) => {
          const on = favs.some((x) => x.key === b.key);
          return `<button type="button" class="search-result lb-res ${on ? "added" : ""}" data-fav-pick="${i}" aria-pressed="${on}">${cover(b.cover, b.title)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small><span class="lb-tick">${on ? tr("✓ Favorito") : tr("＋ Elegir")}</span></button>`;
        })
        .join("") + (note ? `<small class="quiet">${note}</small>` : "");
  };
  draw();
  input.addEventListener("input", () => {
    clearTimeout(timer);
    const q = input.value.trim(),
      mine = q ? own.filter((b) => norm(b.title + " " + b.author).includes(norm(q))) : own;
    results = mine;
    note = q.length < 2 ? "" : tr("Buscando…");
    draw();
    if (q.length < 2) return;
    timer = setTimeout(async () => {
      let found = [],
        msg = "";
      try {
        const d = await fetch("https://openlibrary.org/search.json?q=" + encodeURIComponent(q) + "&limit=10&fields=key,title,author_name,cover_i").then((r) => r.json());
        found = (d.docs || []).map((x) => ({ key: x.key, title: x.title || tr("Sin título"), author: (x.author_name || []).slice(0, 2).join(", "), cover: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg` : "" }));
      } catch {
        msg = tr("No pudimos conectar con Open Library.");
      }
      if (input.value.trim() !== q) return;
      results = [...mine, ...found.filter((b) => !mine.some((x) => x.key === b.key))];
      note = msg || (results.length ? "" : tr("No encontramos títulos."));
      draw();
    }, 350);
  });
  slots.onclick = (e) => {
    const rm = e.target.closest("[data-fav-rm]"),
      mv = e.target.closest("[data-fav-move]");
    if (rm) favs.splice(+rm.dataset.favRm, 1);
    else if (mv) {
      const [i, dir] = mv.dataset.favMove.split(":").map(Number);
      [favs[i], favs[i + dir]] = [favs[i + dir], favs[i]];
    } else return;
    draw();
  };
  out.onclick = (e) => {
    const pick = e.target.closest("[data-fav-pick]");
    if (!pick) return;
    const b = results[+pick.dataset.favPick],
      i = favs.findIndex((x) => x.key === b.key);
    if (i >= 0) favs.splice(i, 1);
    else if (favs.length >= FAV_MAX) {
      toast(tr("Ya elegiste 4. Quitá uno para cambiarlo."));
      return;
    } else favs.push(b);
    draw();
  };
  $("#fav-save").onclick = async () => {
    try {
      await api("/api/favorites", { method: "PUT", body: JSON.stringify({ books: favs }) });
      $("#modal").classList.remove("open");
      toast(tr("Favoritos guardados"));
      refreshPage();
    } catch (err) {
      toast(err.message);
    }
  };
}
const listFields = (l = {}) => `<div class="field"><label>${tr("Título")}</label><input name="title" required maxlength="100" value="${esc(l.title || "")}" placeholder="${tr("Ej. libros para un día lluvioso")}"></div><div class="field"><label>${tr("Descripción")}</label><textarea name="description" maxlength="500" placeholder="${tr("¿Qué tienen en común estos libros?")}">${esc(l.description || "")}</textarea></div><label class="check-row"><input type="checkbox" name="ranked" ${l.ranked ? "checked" : ""}> ${tr("Numerar los libros (ranking)")}</label><label class="check-row"><input type="checkbox" name="public" ${l.public === false ? "" : "checked"}> ${tr("Lista pública: la puede ver cualquier persona")}</label>`;
function newList() {
  openModal(
    tr("Crear una lista"),
    tr("TUS COLECCIONES"),
    `<form>${listFields()}<button class="button primary" style="width:100%;margin-top:6px">${tr("Crear lista")}</button></form>`,
    async (fd) => {
      const d = await api("/api/lists", {
        method: "POST",
        body: JSON.stringify({ title: fd.get("title"), description: fd.get("description"), ranked: fd.get("ranked") === "on", public: fd.get("public") === "on", books: [] }),
      });
      await loadOwn();
      toast(tr("Lista creada"));
      openListId = d.list.id;
      listEditing = false;
      renderPage("list");
      setTimeout(() => document.querySelector("[data-list-add]")?.click(), 350);
    },
  );
}
function listCard(l) {
  return `<article class="list-card" data-open-list="${esc(l.id)}" tabindex="0"><div class="list-stack">${l.covers.length ? l.covers.map((c, i) => `<span style="--k:${i}">${cover(c.cover, c.title)}</span>`).join("") : `<span class="list-empty">${tr("Sin libros")}</span>`}</div><div class="list-meta"><h3>${esc(l.title)}</h3><div class="list-by">${avatar(l.owner)}<span>${esc(l.owner.displayName)}</span>${l.public ? "" : `<em class="lock">${tr("Privada")}</em>`}</div><small>${booksN(l.count)}${l.ranked ? " · " + tr("ranking") : ""} · ${ico.heart} ${l.likes} · ${ico.comment} ${l.commentCount}</small></div></article>`;
}
function openList(id) {
  $("#modal").classList.remove("open");
  openListId = id;
  listEditing = false;
  renderPage("list");
  scrollTo?.(0, 0);
}
function listEditModal(l) {
  openModal(
    tr("Editar lista"),
    tr("TUS COLECCIONES"),
    `<form>${listFields(l)}<button class="button primary" style="width:100%;margin-top:6px">${tr("Guardar cambios")}</button><button type="button" class="button danger-link" data-list-del style="width:100%;margin-top:8px">${tr("Borrar lista")}</button></form>`,
    async (fd) => {
      await api("/api/lists/" + l.id, { method: "PATCH", body: JSON.stringify({ title: fd.get("title"), description: fd.get("description"), ranked: fd.get("ranked") === "on", public: fd.get("public") === "on" }) });
      toast(tr("Lista actualizada"));
      await loadOwn();
      refreshPage();
    },
  );
}
function listAddModal(l) {
  const keys = new Set(l.books.map((b) => b.key || b.id));
  openModal(tr("Agregar libros"), l.title.toUpperCase(), `<div class="field"><input id="lb-q" type="search" placeholder="${tr("Buscá un título o autoría")}" autocomplete="off"></div><div id="lb-out" class="lb-out"><small class="quiet">${tr("Escribí para buscar en Open Library.")}</small></div>`, async () => {});
  let t;
  const out = $("#lb-out");
  const draw = (docs) => {
    out.innerHTML = docs.map((x) => {
      const b = { key: x.key, title: x.title || tr("Sin título"), author: (x.author_name || []).slice(0, 2).join(", "), cover: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg` : "" };
      return `<button type="button" class="search-result lb-res ${keys.has(b.key) ? "added" : ""}" data-lb-add="${encodeURIComponent(JSON.stringify(b))}">${cover(b.cover, b.title)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small><span class="lb-tick">${keys.has(b.key) ? tr("✓ En la lista") : tr("＋ Agregar")}</span></button>`;
    }).join("") || `<small>${tr("No encontramos títulos.")}</small>`;
  };
  $("#lb-q").addEventListener("input", (e) => {
    clearTimeout(t);
    const q = e.target.value.trim();
    if (q.length < 2) return;
    t = setTimeout(async () => {
      out.innerHTML = `<small>${tr("Buscando…")}</small>`;
      try {
        const d = await fetch("https://openlibrary.org/search.json?q=" + encodeURIComponent(q) + "&limit=10&fields=key,title,author_name,cover_i").then((r) => r.json());
        draw(d.docs || []);
      } catch {
        out.innerHTML = `<small>${tr("No pudimos conectar con Open Library.")}</small>`;
      }
    }, 350);
  });
  out.onclick = async (e) => {
    const b = e.target.closest("[data-lb-add]");
    if (!b) return;
    try {
      const book = JSON.parse(decodeURIComponent(b.dataset.lbAdd)),
        r = await api("/api/lists/" + l.id + "/books", { method: "POST", body: JSON.stringify({ book }) });
      if (r.added) keys.add(book.key);
      else keys.delete(book.key);
      b.classList.toggle("added", r.added);
      b.querySelector(".lb-tick").textContent = r.added ? tr("✓ En la lista") : tr("＋ Agregar");
      renderPage("list", true);
    } catch (err) {
      toast(err.message);
    }
  };
  setTimeout(() => $("#lb-q")?.focus(), 80);
}
async function searchPeople(q) {
  const d = await api("/api/users?q=" + encodeURIComponent(q));
  const el = $("#people-list");
  if (el)
    el.innerHTML =
      d.users
        .map(
          (u) =>
            `<div class="discover-result">${avatar(u)}<div class="discover-info"><strong>${esc(u.displayName)}</strong><small>@${esc(u.username)} · ${tr("{n} lecturas", { n: u.readings })} · ${tr("{n} seguidores", { n: u.followers })}</small>${u.bio ? `<small>${esc(u.bio)}</small>` : ""}</div><div class="profile-actions"><button class="button small" data-open-profile="${esc(u.username)}">${tr("Ver perfil")}</button><button class="button small ${u.following ? "" : "soft"}" data-follow="${esc(u.username)}">${u.following ? tr("Siguiendo") : tr("Seguir")}</button></div></div>`,
        )
        .join("") ||
      `<div class="quiet" style="padding:18px 0">${tr("No encontramos personas con ese nombre.")}</div>`;
}
async function searchBooks(q, into) {
  const out = $(into);
  out.innerHTML = `<small>${tr("Buscando libros…")}</small>`;
  try {
    const d = await fetch(
      "https://openlibrary.org/search.json?q=" +
        encodeURIComponent(q) +
        "&limit=12&fields=key,title,author_name,cover_i",
    ).then((r) => r.json());
    out.innerHTML =
      d.docs
        .map((x) => {
          const b = {
            key: x.key,
            title: x.title || tr("Sin título"),
            author: (x.author_name || []).slice(0, 2).join(", "),
            cover: x.cover_i
              ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`
              : "",
          };
          return `<div class="search-result" data-book="${encodeURIComponent(JSON.stringify(b))}">${cover(b.cover, b.title)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></div>`;
        })
        .join("") || `<small>${tr("No encontramos títulos.")}</small>`;
    out.onclick = (e) => {
      let x = e.target.closest("[data-book]");
      if (x) bookPage(JSON.parse(decodeURIComponent(x.dataset.book)));
    };
  } catch {
    out.innerHTML = `<small>${tr("No pudimos conectar con Open Library.")}</small>`;
  }
}
function profileView(username) {
  api("/api/profile?username=" + encodeURIComponent(username))
    .then((d) => {
      const p = d.profile,
        entries = [
          ...d.readings.map((r) => ({ at: r.createdAt, html: activity(r) })),
          ...(d.posts || []).map((x) => ({
            at: x.createdAt,
            html: postActivity(x),
          })),
        ].sort((a, b) => b.at.localeCompare(a.at));
      openModal(
        p.displayName.toUpperCase(),
        tr("PERFIL LECTOR"),
        `${p.banner ? `<div class="profile-cover has-banner in-modal">${bannerImg(p)}</div>` : ""}<div class="profile-headline">${avatar(p, "avatar view-avatar")}<div style="flex:1;margin-left:10px"><h1 style="font-size:20px">${esc(p.displayName)}</h1><div class="profile-handle">@${esc(p.username)}</div></div>${p.username === me.username ? "" : `<button class="button small ${p.following ? "" : "soft"}" data-follow="${esc(p.username)}">${p.following ? tr("Siguiendo") : tr("Seguir")}</button>${photoMenu(p)}`}</div><p class="profile-bio">${esc(p.bio || tr("Todavía no agregó una bio."))}</p><div class="profile-stats"><span><strong data-count="${p.readings}">${p.readings}</strong> ${tr("lecturas")}</span><span><strong data-count="${p.followers}">${p.followers}</strong> ${tr("seguidores")}</span></div>${favoritesHtml(p.favorites)}<div class="section-heading"><h2>${tr("Actividad reciente")}</h2></div>${
          entries
            .slice(0, 8)
            .map((x) => x.html)
            .join("") || `<small>${tr("Sin actividad registrada todavía.")}</small>`
        }`,
        async () => {},
      );
      if (d.lists?.length)
        $("#modal-content").insertAdjacentHTML("beforeend", `<div class="section-heading" style="margin-top:18px"><h2>${tr("Listas")}</h2></div>${d.lists.filter((l) => l.books.length || p.username === me.username).map((l) => `<button type="button" class="mini-list" data-open-list="${esc(l.id)}"><strong>${esc(l.title)}</strong><small>${booksN(l.books.length)}</small></button>`).join("")}`);
    })
    .catch((e) => toast(e.message));
}
$("#auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#auth-error").textContent = "";
  const fd = new FormData(e.target),
    mode = authMode;
  try {
    const payload =
      mode === "login"
        ? { login: fd.get("login"), password: fd.get("password") }
        : {
            username: fd.get("login").replace(/^@/, ""),
            email: fd.get("email"),
            password: fd.get("password"),
            displayName: fd.get("displayName"),
          };
    const d = await api(mode === "login" ? "/api/login" : "/api/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    me = d.user;
    $("#auth-note")?.remove();
    e.target.reset();
    await showApp();
    if (d.emailSent) toast(tr("Te mandamos un correo para confirmar tu cuenta"));
  } catch (err) {
    $("#auth-error").textContent = err.message;
  }
});
$$(".auth-tab").forEach(
  (t) =>
    (t.onclick = () => {
      authMode = t.dataset.auth;
      $$(".auth-tab").forEach((x) => x.classList.toggle("active", x === t));
      $("#name-field").classList.toggle("hidden", authMode !== "register");
      $("#email-field").classList.toggle("hidden", authMode !== "register");
      syncForgotLink();
      $("#auth-login").placeholder =
        authMode === "login" ? tr("@tuusuario o tu email") : tr("@tuusuario");
      $("#auth-submit").innerHTML =
        authMode === "login"
          ? `${tr("Entrar a Bookish")} <span>→</span>`
          : `${tr("Crear mi cuenta")} <span>→</span>`;
      $("#auth-form [name=password]").autocomplete =
        authMode === "login" ? "current-password" : "new-password";
      $("#auth-form [name=email]").required = authMode === "register";
      $("#auth-error").textContent = "";
    }),
);
$("#nav").addEventListener("click", (e) => {
  const b = e.target.closest("[data-page]");
  if (b) renderPage(b.dataset.page);
});
$$(".mobile-head [data-page]").forEach(
  (b) => (b.onclick = () => renderPage(b.dataset.page)),
);
document.addEventListener("click", async (e) => {
  const tgl = e.target.closest("[data-add-toggle],[data-more]");
  $$(".add-menu.open,.pop-menu.open").forEach((m) => {
    if (!tgl || m.previousElementSibling !== tgl) m.classList.remove("open");
  });
  if (tgl) {
    tgl.setAttribute("aria-expanded", tgl.nextElementSibling.classList.toggle("open"));
    return;
  }
  const lb = e.target.closest("[data-lib]");
  if (lb) {
    const [k, v] = lb.dataset.lib.split(":"),
      s = libState;
    if (k === "scope") {
      s.scope = v;
      if (v === "paper") s.fmts = [];
      if (v === "digital") s.lent = false;
    } else if (k === "chip") {
      if (v === "read" || v === "unread" || v === "left") s.st = s.st === v ? "" : v;
      else if (v === "lent") s.lent = !s.lent;
      else s.fmts = s.fmts.includes(v) ? s.fmts.filter((x) => x !== v) : [...s.fmts, v];
    } else if (k === "clear") {
      Object.assign(s, { q: "", st: "", lent: false, fmts: [] });
      const qi = $("#lib-q");
      if (qi) qi.value = "";
    } else if (k === "view") {
      s.view = v;
      try {
        localStorage.setItem("bookish.view", v);
      } catch {}
    }
    libUpdate();
    return;
  }
  if (!e.target.closest(".topsearch")) $("#global-drop")?.classList.remove("open");
  const ob = e.target.closest("[data-open-book]");
  if (ob) {
    $("#global-drop")?.classList.remove("open");
    try {
      bookPage(JSON.parse(decodeURIComponent(ob.dataset.openBook)));
    } catch {}
    return;
  }
  const fin = e.target.closest("[data-finish]");
  if (fin) {
    const r = myReadings.find((x) => x.id === fin.dataset.finish);
    if (r) readingForm(bookOfReading(r), { finish: r });
    return;
  }
  const lv = e.target.closest("[data-leave]");
  if (lv) {
    const r = myReadings.find((x) => x.id === lv.dataset.leave);
    if (r) readingForm(bookOfReading(r), { leave: r });
    return;
  }
  const rs = e.target.closest("[data-restart]");
  if (rs) {
    const r = myReadings.find((x) => x.id === rs.dataset.restart);
    if (r)
      try {
        rs.disabled = true;
        await restartReading(r);
        refreshPage();
      } catch (err) {
        rs.disabled = false;
        toast(err.message);
      }
    return;
  }
  const er = e.target.closest("[data-edit-reading]");
  if (er && !e.target.closest("#modal-content .bk-sheet")) {
    const r = myReadings.find((x) => x.id === er.dataset.editReading);
    if (r) readingForm(bookOfReading(r), { edit: r });
    return;
  }
  const sw = e.target.closest("[data-start-wish]");
  if (sw) {
    const b = myShelf.find((x) => x.id === sw.dataset.startWish);
    if (b)
      try {
        await api("/api/readings", { method: "POST", body: JSON.stringify({ book: { key: b.id, title: b.title, author: b.author, cover: b.cover }, startedAt: today(), finishedAt: "", format: b.format === "audio" || b.format === "ebook" ? b.format : "paper", medium: "own" }) });
        await loadOwn();
        toast(tr("¡A leer! Lo pasamos a “Leyendo ahora”"));
        refreshPage();
      } catch (err) {
        toast(err.message);
      }
    return;
  }
  const dw = e.target.closest("[data-del-wish]");
  if (dw) {
    try {
      await api("/api/shelf", { method: "DELETE", body: JSON.stringify({ id: dw.dataset.delWish }) });
      await loadOwn();
      toast(tr("Quitado de tu wishlist"));
      refreshPage();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  const dr = e.target.closest("[data-del-reading]");
  if (dr) {
    if (confirm(tr("¿Borrar esta lectura? También se borran sus me gusta y comentarios."))) {
      try {
        await api("/api/readings/" + dr.dataset.delReading, { method: "DELETE" });
        await loadOwn();
        toast(tr("Lectura borrada"));
        refreshPage();
      } catch (err) {
        toast(err.message);
      }
    }
    return;
  }
  const dc = e.target.closest("[data-del-comment]");
  if (dc) {
    if (confirm(tr("¿Borrar tu comentario?"))) {
      try {
        await api("/api/comments/" + dc.dataset.delComment, { method: "DELETE" });
        refreshPage();
      } catch (err) {
        toast(err.message);
      }
    }
    return;
  }
  const ep = e.target.closest("[data-edit-post]");
  if (ep) {
    const p = postCache.get(ep.dataset.editPost);
    if (p) editPost(p);
    return;
  }
  const dp = e.target.closest("[data-del-post]");
  if (dp) {
    if (confirm(tr("¿Borrar esta publicación?"))) {
      try {
        await api("/api/posts/" + dp.dataset.delPost, { method: "DELETE" });
        toast(tr("Publicación borrada"));
        refreshPage();
      } catch (err) {
        toast(err.message);
      }
    }
    return;
  }
  const page = e.target.closest("[data-page]");
  if (page) {
    renderPage(page.dataset.page);
    return;
  }
  const close = e.target.closest("[data-close]");
  if (close) {
    $("#modal").classList.remove("open");
    return;
  }
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "new-reading") readingForm();
  if (action === "new-post") postComposer();
  if (action === "new-quote") quoteForm();
  if (action === "add-shelf") searchBookModal({ ownership: "owned", physicalStatus: "unread", format: "paper", label: tr("Sumar a mis libros") });
  if (action === "add-wish") searchBookModal({ ownership: "wishlist", physicalStatus: "unread", format: "paper", label: tr("Sumar a tu wishlist") });
  if (action === "find-book") searchBookModal({ label: tr("Buscá tu próximo libro"), pick: (b) => bookPage(b) });
  if (action === "search-book") searchBookModal(shelfDest());
  if (action === "edit-profile") editProfile();
  if (action === "edit-favorites") editFavorites();
  if (action === "new-list") newList();
  if (action === "check-update") checkUpdate(true);
  if (action === "install") installApp();
  if (action === "install-dismiss") {
    try {
      localStorage.setItem("bookish.installDismissed", String(Date.now()));
    } catch {}
    if (currentPage === "home") refreshPage();
  }
  if (action === "logout") doLogout();
  const lt = e.target.closest("[data-list-tab]");
  if (lt) {
    listTab = lt.dataset.listTab;
    renderPage("lists", true);
  }
  const ol = e.target.closest("[data-open-list]");
  if (ol) openList(ol.dataset.openList);
  if (e.target.closest("[data-list-sort]")) {
    listEditing = !listEditing;
    renderPage("list", true);
  }
  const lmv = e.target.closest("[data-list-move],[data-list-rm],[data-list-like],[data-list-share],[data-list-add],[data-list-edit],[data-list-del],[data-list-cdel]");
  if (lmv && (currentPage === "list" || lmv.matches("[data-list-del]"))) {
    try {
      const L = () => api("/api/lists/" + openListId).then((r) => r.list);
      if (lmv.dataset.listLike !== undefined) {
        await api("/api/lists/" + openListId + "/like", { method: "POST" });
        renderPage("list", true);
      } else if (lmv.dataset.listShare !== undefined) {
        const link = location.origin + "/#lista-" + openListId;
        if (navigator.share) await navigator.share({ title: tr("Lista en Bookish"), url: link }).catch(() => {});
        else {
          await navigator.clipboard?.writeText(link);
          toast(tr("Link copiado"));
        }
      } else if (lmv.dataset.listAdd !== undefined) listAddModal(await L());
      else if (lmv.dataset.listEdit !== undefined) listEditModal(await L());
      else if (lmv.dataset.listDel !== undefined) {
        if (confirm(tr("¿Borrar esta lista? No se puede deshacer."))) {
          await api("/api/lists/" + openListId, { method: "DELETE" });
          $("#modal").classList.remove("open");
          await loadOwn();
          toast(tr("Lista borrada"));
          listTab = "mine";
          renderPage("lists");
        }
      } else if (lmv.dataset.listCdel !== undefined) {
        await api("/api/lists/" + openListId + "/comments/" + lmv.dataset.listCdel, { method: "DELETE" });
        renderPage("list", true);
      } else if (lmv.dataset.listRm !== undefined) {
        const l = await L(),
          k = decodeURIComponent(lmv.dataset.listRm),
          b = l.books.find((x) => (x.key || x.id || x.title) === k);
        if (b) await api("/api/lists/" + openListId + "/books", { method: "POST", body: JSON.stringify({ book: b }) });
        renderPage("list", true);
      } else if (lmv.dataset.listMove !== undefined) {
        const [kk, dir] = lmv.dataset.listMove.split(":"),
          k = decodeURIComponent(kk),
          l = await L(),
          order = l.books.map((x) => x.key || x.id || x.title),
          i = order.indexOf(k),
          n = i + +dir;
        if (i >= 0 && n >= 0 && n < order.length) {
          [order[i], order[n]] = [order[n], order[i]];
          await api("/api/lists/" + openListId, { method: "PATCH", body: JSON.stringify({ order }) });
          renderPage("list", true);
        }
      }
    } catch (err) {
      toast(err.message);
    }
  }
  const like = e.target.closest("[data-like]");
  if (like) {
    try {
      popId = like.dataset.like;
      await api("/api/readings/" + like.dataset.like + "/like", {
        method: "POST",
      });
      if (
        currentPage === "home" ||
        currentPage === "diary" ||
        currentPage === "profile"
      )
        refreshPage();
    } catch (err) {
      toast(err.message);
    }
  }
  const likePost = e.target.closest("[data-like-post]");
  if (likePost) {
    try {
      popId = likePost.dataset.likePost;
      await api("/api/posts/" + likePost.dataset.likePost + "/like", {
        method: "POST",
      });
      refreshPage();
    } catch (err) {
      toast(err.message);
    }
  }
  const focus = e.target.closest("[data-focus-comment]");
  if (focus)
    document
      .querySelector(`#comments-${focus.dataset.focusComment} input`)
      ?.focus();
  const focusPost = e.target.closest("[data-focus-post-comment]");
  if (focusPost)
    document
      .querySelector(
        `#post-comments-${focusPost.dataset.focusPostComment} input`,
      )
      ?.focus();
  const repost = e.target.closest("[data-repost]");
  if (repost) {
    try {
      const d = await api("/api/posts/" + repost.dataset.repost);
      postComposer(d.post);
    } catch (err) {
      toast(err.message);
    }
  }
  const follow = e.target.closest("[data-follow]");
  if (follow) {
    try {
      const following = follow.textContent.includes(tr("Siguiendo"));
      await api("/api/follow", {
        method: following ? "DELETE" : "POST",
        body: JSON.stringify({ username: follow.dataset.follow }),
      });
      toast(
        following
          ? tr("Dejaste de seguir")
          : tr("Ahora seguís a @{user}", { user: follow.dataset.follow }),
      );
      if (currentPage === "discover")
        searchPeople($("#people-query")?.value || "");
      loadSuggestions();
      if ($("#modal").classList.contains("open"))
        profileView(follow.dataset.follow);
    } catch (err) {
      toast(err.message);
    }
  }
  const open = e.target.closest("[data-open-profile]");
  if (open) {
    $("#global-drop")?.classList.remove("open");
    if (open.dataset.openProfile === me.username) {
      $("#modal").classList.remove("open");
      renderPage("profile");
    } else profileView(open.dataset.openProfile);
  }
  const edit = e.target.closest("[data-edit-shelf]");
  if (edit) {
    const b = myShelf.find((x) => x.id === edit.dataset.editShelf);
    if (b) editShelf(b);
  }
});
document.addEventListener("submit", async (e) => {
  const qq = e.target.closest("[data-quick-quote]");
  if (qq) {
    e.preventDefault();
    const fd = new FormData(qq), text = (fd.get("text") || "").trim(), r = myReadings.find((x) => x.id === qq.dataset.quickQuote);
    if (!text || !r) return;
    try {
      await api("/api/posts", { method: "POST", body: JSON.stringify({ kind: "quote", text, page: fd.get("page") || "", spoilers: fd.has("spoilers"), book: bookOfReading(r) }) });
      await loadOwn();
      toast(tr("Frase guardada en tu diario"));
      refreshPage();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  const readForm = e.target.closest("[data-comment]"),
    postForm = e.target.closest("[data-post-comment]");
  if (!readForm && !postForm) return;
  e.preventDefault();
  const form = readForm || postForm,
    text = new FormData(form).get("text");
  if (!text.trim()) return;
  try {
    if (readForm)
      await api(`/api/readings/${form.dataset.comment}/comments`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    else
      await api(`/api/posts/${form.dataset.postComment}/comments`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    refreshPage();
  } catch (err) {
    toast(err.message);
  }
});
function editShelf(b) {
  const kind = fmtKind(b),
    wish = b.ownership === "wishlist";
  openModal(
    tr("Editar libro"),
    tr("TU COLECCIÓN"),
    `<div class="modal-book">${cover(b.cover, b.title)}<div><strong>${esc(b.title)}</strong><small>${esc(b.author || "")}</small></div></div><form><div class="field"><label for="e-list">${tr("Dónde va")}</label><select id="e-list" name="list"><option value="mine" ${wish ? "" : "selected"}>${tr("Mi biblioteca")}</option><option value="wish" ${wish ? "selected" : ""}>${tr("Wishlist")}</option></select></div><div id="e-owned"><div class="field"><label>${tr("Formato")}</label><div class="segmented" role="radiogroup" aria-label="${tr("Formato")}"><label><input type="radio" name="fmt" value="paper" ${kind === "paper" ? "checked" : ""}><span>${tr("Papel")}</span></label><label><input type="radio" name="fmt" value="digital" ${kind !== "paper" ? "checked" : ""}><span>${tr("Digital")}</span></label></div></div><div class="dest-sub" data-for="paper"><label class="chk"><input type="checkbox" name="borrowed" ${b.ownership === "borrowed" ? "checked" : ""}> ${tr("Me lo prestaron")}</label></div><div class="dest-sub" data-for="digital"><div class="field"><label>${tr("Tipo de digital")}</label><div class="segmented" role="radiogroup" aria-label="${tr("Tipo de digital")}"><label><input type="radio" name="sub" value="ebook" ${kind !== "audio" ? "checked" : ""}><span>${tr("Ebook")}</span></label><label><input type="radio" name="sub" value="audio" ${kind === "audio" ? "checked" : ""}><span>${tr("Audiolibro")}</span></label></div></div></div><div class="field"><label for="e-status">${tr("Estado")}</label><select id="e-status" name="physicalStatus"><option value="unread" ${b.physicalStatus === "read" ? "" : "selected"}>${tr("Sin leer")}</option><option value="read" ${b.physicalStatus === "read" ? "selected" : ""}>${tr("Leído")}</option></select></div></div><div class="modal-actions"><button type="button" class="button danger" id="shelf-remove">${tr("Quitar")}</button><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Guardar")}</button></div></form>`,
    async (fd) => {
      const toWish = fd.get("list") === "wish",
        digital = fd.get("fmt") === "digital";
      await api("/api/shelf", {
        method: "POST",
        body: JSON.stringify({
          book: { id: b.id, title: b.title, author: b.author, cover: b.cover },
          ownership: toWish ? "wishlist" : !digital && fd.has("borrowed") ? "borrowed" : "owned",
          physicalStatus: toWish ? "unread" : fd.get("physicalStatus") || "unread",
          format: digital ? fd.get("sub") || "ebook" : "paper",
          edition: "",
          location: "",
        }),
      });
      await loadOwn();
      toast(tr("Biblioteca actualizada"));
      refreshPage();
    },
  );
  const sync = () => {
    const toWish = $("#e-list").value === "wish",
      digital = $("input[name=fmt]:checked")?.value === "digital";
    $("#e-owned").classList.toggle("hidden", toWish);
    $$("#e-owned input,#e-owned select").forEach((i) => (i.disabled = toWish));
    $$("#e-owned .dest-sub").forEach((el) => {
      const off = (el.dataset.for === "digital") !== digital;
      el.classList.toggle("hidden", off);
      el.querySelectorAll("input").forEach((i) => (i.disabled = toWish || off));
    });
  };
  $("#e-list").addEventListener("change", sync);
  $$("input[name=fmt]").forEach((i) => i.addEventListener("change", sync));
  sync();
  $("#shelf-remove").onclick = async () => {
    try {
      await api("/api/shelf", { method: "DELETE", body: JSON.stringify({ id: b.id }) });
      await loadOwn();
      $("#modal").classList.remove("open");
      toast(tr("Quitado de tu biblioteca"));
      refreshPage();
    } catch (err) {
      toast(err.message);
    }
  };
}
async function doLogout() {
  try {
    await api("/api/logout", { method: "POST" });
  } catch {}
  $("#modal").classList.remove("open");
  me = null;
  location.hash = "";
  showAuth();
}
// ---- Configuración ----
function settingsHtml() {
  const choice = (name, value, options) => `<div class="segmented${options.length === 3 ? " three" : ""}" role="radiogroup" aria-labelledby="set-${name}">${options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" data-pref="${name}" ${v === value ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>`,
    item = (action, icon, label, cls = "") => `<button type="button" class="acct-item ${cls}" data-action="${action}">${icon}<span>${label}</span></button>`;
  return `<button class="text-btn back-btn" data-page="profile">${tr("← Mi perfil")}</button>${heading(tr("TU BOOKISH"), tr("Configuración"), tr("Dejá la app a tu gusto."))}
    <section class="set-block"><h2 id="set-theme">${tr("Apariencia")}</h2>${choice("theme", THEME, [["light", tr("Claro")], ["dark", tr("Nocturno")], ["auto", tr("Según el dispositivo")]])}</section>
    <section class="set-block"><h2 id="set-lang">${tr("Idioma")}</h2>${choice("lang", LANG, [["es", "Español"], ["en", "English"]])}<p class="hint">${tr("Las sinopsis también se traducen a este idioma.")}</p></section>
    ${accountSettingsHtml()}
    <section class="set-block"><h2>${tr("La app")}</h2><div class="set-list">${canInstall() ? item("install", svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', 20), tr("Instalar app")) : ""}${item("check-update", svg('<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/>', 20), `${tr("Buscar actualizaciones")} <small>v${APP_VERSION}</small>`)}${item("logout", svg('<path d="M9 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h3M15 8l4 4-4 4M19 12H9"/>', 20), tr("Cerrar sesión"), "out")}</div></section>`;
}
async function changeLang(lang) {
  setLang(lang);
  showLang();
  if (!me) return;
  await Promise.all([loadOwn(), loadSuggestions()]).catch((err) => toast(err.message));
  refreshPage();
}
// Pasa al idioma elegido lo que está fuera de las páginas: menús, pantalla de entrada y textos de index.html.
function showLang() {
  translateStatic();
  $$(".add-menu").forEach((m) => (m.innerHTML = addMenuHtml()));
  $$(".auth-lang [data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === LANG)));
  $(".auth-tab.active").click();
  redrawAuthStep?.();
}
document.addEventListener("change", (e) => {
  const { pref } = e.target.dataset;
  if (pref === "theme") setTheme(e.target.value);
  if (pref === "lang") changeLang(e.target.value);
});
$$(".auth-lang [data-lang]").forEach((b) => (b.onclick = () => changeLang(b.dataset.lang)));
$("#modal-close").onclick = () => $("#modal").classList.remove("open");
$("#modal").onclick = (e) => {
  if (e.target.id === "modal") $("#modal").classList.remove("open");
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("#modal").classList.remove("open");
});
$("#suggestions").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-follow]");
  if (!b) return;
  await api("/api/follow", {
    method: "POST",
    body: JSON.stringify({ username: b.dataset.follow }),
  });
  b.textContent = tr("Siguiendo");
  b.disabled = true;
  toast(tr("Ahora seguís a @{user}", { user: b.dataset.follow }));
});
document.addEventListener("click", (e) => {
  if (e.target.id === "people-search") searchPeople($("#people-query").value);
  if (e.target.id === "book-search") {
    const q = $("#book-query").value.trim();
    if (q) searchBooks(q, "#book-results");
  }
});
document.addEventListener("keydown", (e) => {
  if (e.target.id === "people-query" && e.key === "Enter")
    searchPeople(e.target.value);
  if (
    e.target.id === "book-query" &&
    e.key === "Enter" &&
    e.target.value.trim()
  )
    searchBooks(e.target.value.trim(), "#book-results");
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest?.("form[data-list-comment]");
  if (!f) return;
  e.preventDefault();
  const text = new FormData(f).get("text");
  try {
    await api("/api/lists/" + openListId + "/comments", { method: "POST", body: JSON.stringify({ text }) });
    renderPage("list", true);
  } catch (err) {
    toast(err.message);
  }
});
// ---- Cuenta: correo y contraseña ----
// Los enlaces de los correos sirven una sola vez: el código se saca de la barra para que no quede en el historial.
function takeParam(name) {
  const v = new URLSearchParams(location.search).get(name);
  if (v) history.replaceState(null, "", location.pathname + location.hash);
  return v;
}
// Sin el envío de correos configurado, "¿Olvidaste tu contraseña?" no se muestra: el enlace no llegaría nunca.
let canSendEmail = false;
function syncForgotLink() {
  $("#forgot-link").classList.toggle("hidden", !canSendEmail || authMode === "register");
}
// Pasos de "Olvidé mi contraseña" en la pantalla de entrada: "forgot" pide el enlace y "reset" elige la nueva.
let redrawAuthStep = null;
function authStep(kind, token) {
  redrawAuthStep = kind ? () => authStep(kind, token) : null;
  $("#auth-step")?.remove();
  $("#auth-note")?.remove();
  $(".auth-tabs").classList.toggle("hidden", !!kind);
  $("#auth-form").classList.toggle("hidden", !!kind);
  if (!kind) return;
  const forgot = kind === "forgot",
    fields = forgot
      ? `<div class="field"><label for="step-login">${tr("Usuario o email")}</label><input id="step-login" name="login" placeholder="${tr("@tuusuario o tu email")}" autocomplete="username" required></div>`
      : passField("next", tr("Contraseña nueva"), "new-password", `minlength="8" placeholder="${tr("Al menos 8 caracteres")}"`) + passField("repeat", tr("Repetí la contraseña nueva"), "new-password");
  $("#auth-form").insertAdjacentHTML("afterend", `<form id="auth-step" class="auth-step"><h2>${forgot ? tr("¿Olvidaste tu contraseña?") : tr("Elegí una contraseña nueva")}</h2><p>${forgot ? tr("Te mandamos un enlace por correo para que elijas otra.") : tr("Al guardarla entrás a tu cuenta y se cierra la sesión en tus otros dispositivos.")}</p>${fields}<button class="button primary auth-submit">${forgot ? tr("Mandarme el enlace") : tr("Guardar y entrar")} <span>→</span></button><div class="auth-error" role="alert"></div><button type="button" class="text-btn" data-auth-step="">${tr("← Volver a iniciar sesión")}</button></form>`);
  const form = $("#auth-step"),
    err = form.querySelector(".auth-error"),
    btn = form.querySelector(".auth-submit");
  if (forgot) form.elements.login.value = $("#auth-login").value;
  form.querySelector("input").focus();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    const fd = new FormData(form);
    btn.disabled = true;
    try {
      if (forgot) {
        await api("/api/password/forgot", { method: "POST", body: JSON.stringify({ login: fd.get("login") }) });
        authStep("");
        authNote(tr("Revisá tu correo"), tr("Si hay una cuenta con ese dato, te mandamos un enlace que dura 1 hora. Si no lo ves en unos minutos, fijate en spam o pedí otro."));
      } else {
        if (fd.get("next") !== fd.get("repeat")) throw Error(tr("Las contraseñas no coinciden."));
        me = (await api("/api/password/reset", { method: "POST", body: JSON.stringify({ token, next: fd.get("next") }) })).user;
        authStep("");
        await showApp();
        toast(tr("Contraseña cambiada"));
      }
    } catch (x) {
      err.textContent = x.message;
    }
    btn.disabled = false;
  });
}
function authNote(title, text) {
  $("#auth-note")?.remove();
  $(".auth-tabs").insertAdjacentHTML("beforebegin", `<div class="auth-note" id="auth-note" role="status"><strong>${esc(title)}</strong><span>${esc(text)}</span></div>`);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-auth-step]");
  if (b) authStep(b.dataset.authStep);
});
async function verifyFromLink() {
  const token = takeParam("verificar");
  if (!token) return null;
  try {
    return { ok: true, text: tr("{email} ya es el correo de tu cuenta.", { email: (await api("/api/email/verify", { method: "POST", body: JSON.stringify({ token }) })).email }) };
  } catch (e) {
    return { ok: false, text: e.message };
  }
}
function showVerifyResult(v) {
  const title = v.ok ? tr("Correo confirmado") : tr("No pudimos confirmar tu correo");
  if (me) {
    openModal(title, tr("TU CUENTA"), `<p class="acc-text">${esc(v.text)}</p><div class="modal-actions"><button type="button" class="button primary" data-close>${tr("Listo")}</button></div>`);
    return;
  }
  $("#auth-note")?.remove();
  $(".auth-tabs").insertAdjacentHTML("beforebegin", `<div class="auth-note" id="auth-note" role="status"><strong>${title}</strong><span>${esc(v.text)}${v.ok ? (" " + tr("Iniciá sesión para seguir.")) : ""}</span></div>`);
}
const needsVerify = () => !!me?.canVerifyEmail && !!me.email && !me.emailVerified;
function verifyCardHtml() {
  let hidden = false;
  try {
    hidden = sessionStorage.getItem("bookish.verifyLater") === me?.id;
  } catch {}
  if (hidden || !needsVerify()) return "";
  return `<section class="install-card"><div class="install-copy"><strong>${tr("Confirmá tu correo")}</strong><p>${tr("Queremos saber que {email} es tuyo. Si ya te llegó nuestro correo, abrí el enlace. Si no, pedilo acá.", { email: `<b class="acc-mail">${esc(me.email)}</b>` })}</p><div class="install-actions"><button class="button primary" data-account="resend">${tr("Mandarme el enlace")}</button><button class="text-btn" data-account="email">${tr("Cambiar correo")}</button><button class="text-btn" data-account="later">${tr("Ahora no")}</button></div></div></section>`;
}
function accountSettingsHtml() {
  const tag = !me.email ? "" : me.emailVerified ? `<span class="acc-tag ok">${tr("Confirmado")}</span>` : `<span class="acc-tag">${tr("Sin confirmar")}</span>`,
    pending = me.pendingEmail ? `<p>${tr("Falta confirmar {email}. Hasta entonces seguís con el correo de arriba.", { email: `<b class="acc-mail">${esc(me.pendingEmail)}</b>` })}</p>` : "",
    resend = me.canVerifyEmail && (me.pendingEmail || needsVerify());
  return `<section class="acc-section"><h2 class="bk-section">${tr("Cuenta")}</h2><div class="acc-card"><div class="acc-row"><div class="acc-copy"><strong>${tr("Correo")}</strong><div class="acc-value"><span class="acc-mail">${esc(me.email) || tr("Todavía no agregaste un correo")}</span> ${tag}</div>${pending}</div><div class="acc-actions">${resend ? `<button class="button" data-account="resend">${tr("Mandarme el enlace")}</button>` : ""}<button class="button" data-account="email">${me.email ? tr("Cambiar correo") : tr("Agregar correo")}</button></div></div><div class="acc-row"><div class="acc-copy"><strong>${tr("Contraseña")}</strong><p>${tr("Al cambiarla se cierra tu sesión en los demás dispositivos.")}</p></div><div class="acc-actions"><button class="button" data-account="password">${tr("Cambiar contraseña")}</button></div></div></div></section>`;
}
const passField = (name, label, auto, extra = "") => `<div class="field"><label for="acc-${name}">${label}</label><input id="acc-${name}" name="${name}" type="password" autocomplete="${auto}" required ${extra}></div>`;
const accountForm = (fields, button) => `<form class="profile-form">${fields}<div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${button}</button></div></form>`;
function passwordModal() {
  openModal(
    tr("Cambiar contraseña"),
    tr("TU CUENTA"),
    accountForm(passField("current", tr("Contraseña actual"), "current-password") + passField("next", tr("Contraseña nueva"), "new-password", `minlength="8" placeholder="${tr("Al menos 8 caracteres")}"`) + passField("repeat", tr("Repetí la contraseña nueva"), "new-password"), tr("Cambiar contraseña")),
    async (fd) => {
      if (fd.get("next") !== fd.get("repeat")) throw Error(tr("Las contraseñas nuevas no coinciden."));
      await api("/api/password", { method: "POST", body: JSON.stringify({ current: fd.get("current"), next: fd.get("next") }) });
      toast(tr("Contraseña cambiada"));
    },
  );
}
function emailModal() {
  openModal(
    me.email ? tr("Cambiar correo") : tr("Agregar correo"),
    tr("TU CUENTA"),
    accountForm(`<div class="field"><label for="acc-email">${tr("Correo nuevo")}</label><input id="acc-email" name="email" type="email" maxlength="254" autocomplete="email" placeholder="${tr("hola@ejemplo.com")}" required></div>${passField("password", tr("Tu contraseña"), "current-password")}`, tr("Guardar correo")),
    async (fd) => {
      const d = await api("/api/email", { method: "POST", body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }) });
      me = d.user;
      toast(d.emailSent ? tr("Te mandamos un enlace para confirmarlo") : me.canVerifyEmail ? tr("Correo guardado, pero no pudimos mandarte el enlace") : tr("Correo guardado"));
      refreshPage();
    },
  );
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-account]");
  if (!b) return;
  const what = b.dataset.account;
  if (what === "password") passwordModal();
  if (what === "email") emailModal();
  if (what === "later") {
    try {
      sessionStorage.setItem("bookish.verifyLater", me.id);
    } catch {}
    b.closest(".install-card")?.remove();
  }
  if (what === "resend") {
    b.disabled = true;
    try {
      const d = await api("/api/email/resend", { method: "POST" });
      toast(tr("Te mandamos el enlace a {email}", { email: d.email }));
    } catch (err) {
      toast(err.message);
    }
    b.disabled = false;
  }
});
// ---- Foto de perfil y banner ----
// Tamaño en que se guarda cada una: se achican acá, antes de subirlas.
const PHOTO = {
  avatar: { w: 400, h: 400 },
  banner: { w: 1200, h: 400 },
};
const photoName = (kind) => (kind === "avatar" ? tr("foto de perfil") : tr("banner"));
const bannerImg = (u) => (u.banner ? `<img class="cover-img" src="${esc(u.banner)}" alt="">` : "");
// Botón transparente encima de la foto o del banner propios: tocarlos abre la elección de archivo o, si ya hay foto, las opciones.
const photoButton = (kind) => `<button type="button" class="photo-tap photo-tap-${kind}" data-photo-edit="${kind}" aria-label="${tr("Cambiar {photo}", { photo: photoName(kind) })}">${kind === "banner" && !me.banner ? tr("Tocá para poner un banner") : ""}</button>`;
// En el perfil de otra persona: reportar, y sacar la foto para quien administra.
function photoMenu(p) {
  const kinds = Object.keys(PHOTO).filter((k) => p[k]);
  if (!kinds.length) return "";
  return moreMenu(
    kinds
      .map((k) => {
        const at = `data-photo-user="${esc(p.username)}" data-photo-url="${esc(p[k])}"`;
        return `<button role="menuitem" data-photo-report="${k}" ${at}>${ico.flag} ${tr("Reportar {photo}", { photo: photoName(k) })}</button>${me.isAdmin ? `<button role="menuitem" class="danger" data-photo-remove="${k}" ${at}>${ico.trash} ${tr("Sacar {photo}", { photo: photoName(k) })}</button>` : ""}`;
      })
      .join(""),
  );
}
// En "Editar perfil": borrar la foto o el banner propios.
function photoRemovers() {
  const kinds = Object.keys(PHOTO).filter((k) => me[k]);
  return kinds.length ? `<div class="photo-removers">${kinds.map((k) => `<button type="button" class="text-btn" data-photo-remove="${k}">${tr("Borrar {photo}", { photo: photoName(k) })}</button>`).join("")}</div>` : "";
}
// Al tocar una foto que ya está: verla, cambiarla o borrarla.
function photoModal(kind) {
  openModal(
    kind === "avatar" ? tr("Foto de perfil") : tr("Banner"),
    tr("TU PERFIL"),
    `<img class="photo-now photo-now-${kind}" src="${esc(me[kind])}" alt="${tr("Tu {photo}", { photo: photoName(kind) })}"><div class="modal-actions"><button type="button" class="button danger" data-photo-remove="${kind}">${ico.trash} ${tr("Borrar")}</button><button type="button" class="button primary" data-photo-edit="${kind}" data-photo-pick>${tr("Cambiar")}</button></div>`,
  );
}
function pickPhoto(kind) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
    } catch {
      return toast(tr("No pudimos abrir esa foto. Probá con otra."));
    }
    cropModal(kind, img);
  };
  input.click();
}
// Encuadre: la foto siempre cubre todo el recorte; se mueve arrastrando y se acerca con la barra.
function cropModal(kind, img) {
  const { w, h } = PHOTO[kind],
    name = photoName(kind),
    base = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  openModal(
    kind === "avatar" ? tr("Encuadrá tu foto") : tr("Encuadrá tu banner"),
    tr("TU PERFIL"),
    `<form><canvas class="crop crop-${kind}" width="${w}" height="${h}" tabindex="0" role="img" aria-label="${tr("Tu {photo}. Movela arrastrando o con las flechas.", { photo: name })}"></canvas><div class="field"><label for="crop-zoom">${tr("Acercar")}</label><input id="crop-zoom" type="range" min="1" max="4" step="0.01" value="1"></div><p class="photo-note">${tr("La ven las demás personas de Bookish. Antes de publicarla pasa por un filtro automático que rechaza fotos ofensivas.")}</p><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Guardar")}</button></div></form>`,
    async (_, form) => {
      const btn = form.querySelector(".primary");
      if (btn.disabled) throw Error(tr("Ya la estamos subiendo."));
      btn.disabled = true;
      btn.textContent = tr("Revisando la foto…");
      try {
        const data = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
        me = (await api("/api/photo", { method: "PUT", body: JSON.stringify({ kind, data }) })).user;
      } finally {
        btn.disabled = false;
        btn.textContent = tr("Guardar");
      }
      URL.revokeObjectURL(img.src);
      photosChanged();
      toast(kind === "avatar" ? tr("Foto de perfil actualizada") : tr("Banner actualizado"));
    },
  );
  const canvas = $("#modal-content canvas"),
    ctx = canvas.getContext("2d");
  let zoom = 1,
    cx = 0.5,
    cy = 0.5;
  const draw = () => {
    const iw = img.naturalWidth * base * zoom,
      ih = img.naturalHeight * base * zoom,
      keep = (c, view, size) => Math.min(1 - view / size / 2, Math.max(view / size / 2, c));
    cx = keep(cx, w, iw);
    cy = keep(cy, h, ih);
    // Fondo blanco: las fotos con transparencia se guardan en JPEG, que no la tiene.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, w / 2 - cx * iw, h / 2 - cy * ih, iw, ih);
  };
  const move = (dx, dy) => {
    cx -= dx / (img.naturalWidth * base * zoom);
    cy -= dy / (img.naturalHeight * base * zoom);
    draw();
  };
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    const k = w / canvas.clientWidth;
    move(e.movementX * k, e.movementY * k);
  };
  canvas.onkeydown = (e) => {
    const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!d) return;
    e.preventDefault();
    move(...d);
  };
  $("#crop-zoom").oninput = (e) => {
    zoom = +e.target.value;
    draw();
  };
  draw();
}
function photosChanged() {
  $("#small-avatar").innerHTML = $("#mobile-profile").innerHTML = avatarFace(me);
  refreshPage();
}
function reportModal(kind, username) {
  openModal(
    tr("Reportar {photo}", { photo: photoName(kind) }),
    "@" + username.toUpperCase(),
    `<form><p class="photo-note">${tr("Vamos a revisarla. La otra persona no se entera de quién la reportó.")}</p><div class="field"><label for="report-reason">${tr("¿Qué tiene de malo? (opcional)")}</label><textarea id="report-reason" name="reason" maxlength="300"></textarea></div><div class="modal-actions"><button type="button" class="button" data-close>${tr("Cancelar")}</button><button class="button primary">${tr("Reportar")}</button></div></form>`,
    async (fd) => {
      await api("/api/reports", { method: "POST", body: JSON.stringify({ kind, username, reason: fd.get("reason") }) });
      toast(tr("Gracias, ya nos llegó tu reporte"));
    },
  );
}
async function reportsModal() {
  const { items } = await api("/api/reports");
  if (!items.length) {
    $("#modal").classList.remove("open");
    return toast(tr("No quedan fotos reportadas"));
  }
  openModal(
    tr("Fotos reportadas"),
    tr("ADMINISTRACIÓN"),
    items
      .map(
        (x) =>
          `<article class="report-item"><img class="photo-now photo-now-${x.kind}" src="${esc(x.photo)}" alt="${photoName(x.kind)}"><div><strong>${esc(x.user?.displayName)}</strong> <small>@${esc(x.user?.username)} · ${photoName(x.kind)}</small></div>${x.reports.map((r) => `<p class="photo-note">@${esc(r.user?.username)}: ${esc(r.reason) || tr("sin motivo")}</p>`).join("")}<div class="modal-actions"><button type="button" class="button" data-photo-keep="${esc(x.photo)}">${tr("Está bien, dejarla")}</button><button type="button" class="button primary" data-photo-remove="${x.kind}" data-photo-user="${esc(x.user?.username)}" data-photo-url="${esc(x.photo)}" data-from-reports>${tr("Sacarla")}</button></div></article>`,
      )
      .join(""),
  );
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-photo-edit],[data-photo-report],[data-photo-remove],[data-photo-keep],[data-photo-reports]");
  if (!b) return;
  const d = b.dataset;
  try {
    if (d.photoEdit) return me[d.photoEdit] && !("photoPick" in d) ? photoModal(d.photoEdit) : pickPhoto(d.photoEdit);
    if (d.photoReport) return reportModal(d.photoReport, d.photoUser);
    if ("photoReports" in d) return await reportsModal();
    b.disabled = true;
    const send = (path, body) => api(path, { method: "DELETE", body: JSON.stringify(body) });
    me = (d.photoKeep ? await send("/api/reports", { photo: d.photoKeep }) : await send("/api/photo", { kind: d.photoRemove, username: d.photoUser, photo: d.photoUrl })).user;
    photosChanged();
    if (d.photoKeep || "fromReports" in d) await reportsModal();
    else if (b.closest(".profile-form")) b.remove(); // sigue editando, sin perder lo que escribió
    else $("#modal").classList.remove("open");
    if (d.photoRemove) toast(d.photoUser ? tr("Listo, la sacamos") : tr("Listo, quedó borrada"));
  } catch (err) {
    toast(err.message);
  }
  b.disabled = false;
});
// ---- Instalar la app en el celu ----
let installEvt = null;
const isStandalone = () => (typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const canInstall = () => !isStandalone() && (!!installEvt || isIOS());
function installDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem("bookish.installDismissed") || 0) < 14 * 86400000;
  } catch {
    return false;
  }
}
function installCardHtml() {
  if (!canInstall() || installDismissed()) return "";
  return `<section class="install-card"><div class="install-icon"><img src="/icons/icon-192.png" alt="" width="48" height="48"></div><div class="install-copy"><strong>${tr("Instalá Bookish en tu celu")}</strong><p>${tr("Se instala desde el navegador: sin tienda, sin descargas raras y sin permisos extra. Queda en tu pantalla de inicio como cualquier app.")}</p><div class="install-actions"><button class="button primary" data-action="install">${installEvt ? tr("Instalar") : tr("Cómo instalar")}</button><button class="text-btn" data-action="install-dismiss">${tr("Ahora no")}</button></div></div></section>`;
}
function syncInstallUi() {
  const b = $("#install-btn");
  if (b) b.hidden = !canInstall();
}
async function installApp() {
  if (installEvt) {
    const e = installEvt;
    installEvt = null;
    try {
      await e.prompt();
      const r = await e.userChoice;
      if (r?.outcome !== "accepted") toast(tr("Cuando quieras, la instalás desde el menú de tu cuenta."));
    } catch {}
    syncInstallUi();
    if (currentPage === "home") refreshPage();
    return;
  }
  if (isIOS())
    openModal(
      tr("Instalar Bookish"),
      tr("EN TU IPHONE O IPAD"),
      `<ol class="ios-steps"><li><span>1</span><div>${tr("Abrí Bookish en")} <strong>Safari</strong>.</div></li><li><span>2</span><div>${tr("Tocá el botón")} <strong>${tr("Compartir")}</strong> ${svg('<path d="M12 15V4M8 8l4-4 4 4M6 12H5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1"/>', 20)} ${tr("(abajo en el iPhone, arriba en el iPad).")}</div></li><li><span>3</span><div>${tr("Deslizá y tocá")} <strong>${tr("Agregar a pantalla de inicio")}</strong>.</div></li><li><span>4</span><div>${tr("Tocá")} <strong>${tr("Agregar")}</strong>. <span>${tr("¡Listo! Bookish queda como un ícono más.")}</span></div></li></ol><p class="quiet">${tr("Es una app web: no pasa por la App Store ni pide permisos del teléfono.")}</p>`,
      async () => {},
    );
  else toast(tr("Tu navegador no permite instalarla desde acá. Probá con Chrome."));
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvt = e;
  syncInstallUi();
  if (currentPage === "home" && me) refreshPage();
});
window.addEventListener("appinstalled", () => {
  installEvt = null;
  syncInstallUi();
  toast(tr("¡Bookish quedó instalada!"));
  if (currentPage === "home") refreshPage();
});
syncInstallUi();
// ---- App instalable (PWA) y botón "Actualizar" ----
const APP_VERSION = "20";
let swReg = null;
function showUpdateBar() {
  if ($("#update-bar")) return;
  const b = document.createElement("div");
  b.id = "update-bar";
  b.className = "update-bar";
  b.setAttribute("role", "status");
  b.innerHTML = `<span>${tr("Hay una versión nueva de Bookish")}</span><button class="button primary" id="update-now">${tr("Actualizar")}</button><button class="text-btn" id="update-later">${tr("Después")}</button>`;
  document.body.appendChild(b);
  $("#update-now").onclick = () => {
    $("#update-now").textContent = tr("Actualizando…");
    if (swReg?.waiting) swReg.waiting.postMessage({ type: "SKIP_WAITING" });
    else location.reload();
    setTimeout(() => location.reload(), 4000);
  };
  $("#update-later").onclick = () => b.remove();
}
function watchWorker(w) {
  w.addEventListener("statechange", () => {
    if (w.state === "installed" && navigator.serviceWorker.controller) showUpdateBar();
  });
}
async function checkUpdate(manual) {
  if (!swReg) {
    if (manual) toast(tr("Las actualizaciones no están disponibles en este navegador."));
    return;
  }
  try {
    await swReg.update();
    const w = swReg.installing;
    if (w && w.state !== "installed")
      await new Promise((res) => w.addEventListener("statechange", () => ["installed", "redundant", "activated"].includes(w.state) && res()));
  } catch {
    if (manual) toast(tr("No pudimos buscar actualizaciones. Revisá tu conexión."));
    return;
  }
  if (swReg.waiting) showUpdateBar();
  else if (manual) toast(tr("Ya tenés la última versión (v{n})", { n: APP_VERSION }));
}
if ("serviceWorker" in navigator) {
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((r) => {
        swReg = r;
        if (r.waiting && navigator.serviceWorker.controller) showUpdateBar();
        if (r.installing) watchWorker(r.installing);
        r.addEventListener("updatefound", () => r.installing && watchWorker(r.installing));
        r.update().catch(() => {});
      })
      .catch(() => {});
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) swReg?.update().catch(() => {});
  });
}
showLang();
init();
