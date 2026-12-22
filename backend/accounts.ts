// Cuentas: crear, entrar, salir, contraseña y correo.
import { createRoute } from "@hono/zod-openapi";
import type { DbUser } from "../db/collections.ts";
import type { Deps } from "./context.ts";
import { uid } from "./common/utils.ts";
import { resetEmail, verificationEmail } from "./emails.ts";
import { fail, newRoutes, startSession, clearSession, sessionToken } from "./common/http.ts";
import { json, ok, text } from "./common/schemas.ts";

const VERIFY_HOURS = 24,
  RESEND_WAIT_MS = 60 * 1000,
  EMAILS_PER_DAY = 6;

const validEmail = (e: string) =>
  e.length <= 254 && /^[^\s@,;:<>"()\[\]\\]+@[^\s@,;:<>"()\[\]\\]+\.[^\s@,;:<>"()\[\]\\]+$/.test(e);

const sha256 = async (t: string) =>
  [...new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");

// Cada tipo de correo tiene su tope diario (emailSends, resetSends), así pedir uno no gasta el otro.
type SendKind = "emailSends" | "resetSends";
const sentToday = (u: DbUser, k: SendKind = "emailSends") =>
  u[k]?.day === new Date().toISOString().slice(0, 10) ? u[k]!.count : 0;

const countSend = (u: DbUser, k: SendKind = "emailSends") => {
  u[k] = { day: new Date().toISOString().slice(0, 10), count: sentToday(u, k) + 1 };
};

const accountTools = ({ db, sendMail, baseUrl }: Deps) => {
  const emailTaken = (email: string, u: DbUser) => db.users.some((x) => x !== u && x.email === email);
  // Prepara el enlace (en la base queda solo su hash) y devuelve cómo mandarlo; se manda recién después de guardar.
  async function prepareVerification(u: DbUser, email: string) {
    const token = uid() + uid();
    u.emailToken = {
      hash: await sha256(token),
      email,
      sentAt: Date.now(),
      expiresAt: Date.now() + VERIFY_HOURS * 3600000,
    };
    countSend(u);
    return () =>
      sendMail!({
        to: email,
        ...verificationEmail({
          name: u.displayName,
          username: u.username,
          link: `${baseUrl}/?verificar=${token}`,
          hours: VERIFY_HOURS,
        }),
      });
  }
  return { emailTaken, prepareVerification };
};

// Lo que se puede pedir sin haber entrado.
export const signedOutRoutes = newRoutes();

signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/register",
    summary: "Crear una cuenta",
    request: {
      body: json({
        username: text("De 3 a 20 letras, números o _"),
        email: text("Correo"),
        password: text("Al menos 8 caracteres"),
        displayName: text("Nombre visible"),
      }),
    },
    responses: ok("{ user: OwnUser, emailSent: boolean }", 201),
  }),
  async (c) => {
    const { db, persist, sessions, auth, sendMail } = c.env;
    const { prepareVerification } = accountTools(c.env);
    const { ownUser } = c.var.views;
    const b = c.req.valid("json"),
      username = String(b.username || "")
        .trim()
        .toLowerCase(),
      email = String(b.email || "")
        .trim()
        .toLowerCase(),
      password = String(b.password || "");
    if (!/^[a-z0-9_]{3,20}$/.test(username))
      return fail(c, 400, "El usuario debe tener 3 a 20 caracteres (letras, números o _).");
    if (!validEmail(email)) return fail(c, 400, "Ingresá un email válido.");
    if (password.length < 8) return fail(c, 400, "La contraseña debe tener al menos 8 caracteres.");
    if (db.users.some((u) => u.username === username || u.email === email))
      return fail(c, 409, "Ese usuario o email ya está registrado.");
    const cred = await auth.hash(password),
      u: DbUser = {
        id: uid(),
        username,
        email,
        ...cred,
        displayName: String(b.displayName || username)
          .trim()
          .slice(0, 50),
        bio: "",
        createdAt: new Date().toISOString(),
      };
    db.users.push(u);
    const mail = sendMail && (await prepareVerification(u, email));
    await persist();
    const emailSent = mail ? await mail() : false;
    const token = uid();
    sessions.set(token, u.id);
    startSession(c, token);
    return c.json({ user: ownUser(u), emailSent }, 201);
  },
);

signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/login",
    summary: "Iniciar sesión",
    request: { body: json({ login: text("Usuario o correo"), password: text("Contraseña") }) },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { db, sessions, auth } = c.env;
    const { ownUser } = c.var.views;
    const b = c.req.valid("json"),
      key = String(b.login || "")
        .trim()
        .toLowerCase(),
      u = db.users.find((x) => x.username === key || x.email === key);
    if (!u) return fail(c, 401, "Usuario/email o contraseña incorrectos.");
    if (!(await auth.verify(String(b.password || ""), u)))
      return fail(c, 401, "Usuario/email o contraseña incorrectos.");
    const token = uid();
    sessions.set(token, u.id);
    startSession(c, token);
    return c.json({ user: ownUser(u) }, 200);
  },
);

signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/logout",
    summary: "Cerrar sesión",
    responses: ok("{ ok: true }"),
  }),
  (c) => {
    const { sessions } = c.env;
    const token = sessionToken(c);
    if (token) sessions.delete(token);
    clearSession(c);
    return c.json({ ok: true }, 200);
  },
);

signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "get",
    path: "/me",
    summary: "Quién tiene la sesión abierta",
    responses: ok("{ user: OwnUser | null, canSendEmail: boolean }"),
  }),
  (c) => {
    const { sendMail } = c.env;
    const user = c.var.user;
    const { ownUser } = c.var.views;
    return c.json({ user: ownUser(user), canSendEmail: !!sendMail }, 200);
  },
);

// Sin sesión a propósito: el enlace del correo se puede abrir en otro navegador.
signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/email/verify",
    summary: "Confirmar un correo con el enlace que llegó",
    request: { body: json({ token: text("El código del enlace") }) },
    responses: ok("{ email: string }"),
  }),
  async (c) => {
    const { db, persist } = c.env;
    const { emailTaken } = accountTools(c.env);
    const b = c.req.valid("json"),
      hash = await sha256(String(b.token || "")),
      u = db.users.find((x) => x.emailToken?.hash === hash),
      t = u?.emailToken;
    if (!u || !t || t.expiresAt < Date.now() || (t.email !== u.email && t.email !== u.pendingEmail))
      return fail(c, 400, "Este enlace ya se usó o venció. Pedí uno nuevo desde Configuración.");
    if (emailTaken(t.email, u)) return fail(c, 409, "Ese correo ya lo usa otra cuenta.");
    u.email = t.email;
    u.emailVerifiedAt = new Date().toISOString();
    delete u.pendingEmail;
    delete u.emailToken;
    await persist();
    return c.json({ email: u.email }, 200);
  },
);

// Responde siempre lo mismo, exista o no la cuenta, para no revelar quién tiene una.
signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/password/forgot",
    summary: 'Pedir el enlace de "Olvidé mi contraseña"',
    request: { body: json({ login: text("Usuario o correo") }) },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { db, persist, sendMail, baseUrl } = c.env;
    const b = c.req.valid("json"),
      key = String(b.login || "")
        .trim()
        .toLowerCase()
        .replace(/^@/, "");
    if (!sendMail) return fail(c, 503, "Todavía no se pueden mandar correos. Probá más adelante.");
    if (!key) return fail(c, 400, "Escribí tu usuario o tu email.");
    const u = db.users.find((x) => x.username === key || x.email === key);
    if (
      u?.email &&
      Date.now() - (u.resetToken?.sentAt || 0) >= RESEND_WAIT_MS &&
      sentToday(u, "resetSends") < EMAILS_PER_DAY
    ) {
      const token = uid() + uid();
      u.resetToken = {
        hash: await sha256(token),
        email: u.email,
        sentAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      };
      countSend(u, "resetSends");
      await persist();
      await sendMail({
        to: u.email,
        ...resetEmail({ name: u.displayName, username: u.username, link: `${baseUrl}/?clave=${token}` }),
      });
    }
    return c.json({ ok: true }, 200);
  },
);

signedOutRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/password/reset",
    summary: "Elegir una contraseña nueva con el enlace que llegó",
    request: { body: json({ token: text("El código del enlace"), next: text("La contraseña nueva") }) },
    responses: ok("{ user: OwnUser }"),
  }),
  async (c) => {
    const { db, persist, sessions, auth, endOtherSessions } = c.env;
    const { ownUser } = c.var.views;
    const b = c.req.valid("json"),
      next = String(b.next || ""),
      hash = await sha256(String(b.token || "")),
      u = db.users.find((x) => x.resetToken?.hash === hash),
      t = u?.resetToken;
    if (!u || !t || t.expiresAt < Date.now() || t.email !== u.email)
      return fail(c, 400, "Este enlace ya se usó o venció. Pedí uno nuevo.");
    if (next.length < 8) return fail(c, 400, "La contraseña nueva debe tener al menos 8 caracteres.");
    Object.assign(u, await auth.hash(next));
    delete u.resetToken;
    // Quien abrió el enlace recibió el correo, así que también queda confirmado.
    if (!u.emailVerifiedAt) {
      u.emailVerifiedAt = new Date().toISOString();
      delete u.emailToken;
    }
    await persist();
    await endOtherSessions(u.id, "");
    const token = uid();
    sessions.set(token, u.id);
    startSession(c, token);
    return c.json({ user: ownUser(u) }, 200);
  },
);

// Lo que necesita la sesión iniciada.
export const accountsRoutes = newRoutes();

accountsRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/password",
    summary: "Cambiar la contraseña",
    request: { body: json({ current: text("La actual"), next: text("La nueva, de al menos 8 caracteres") }) },
    responses: ok("{ ok: true }"),
  }),
  async (c) => {
    const { persist, auth, endOtherSessions } = c.env;
    const user = c.var.user;
    const b = c.req.valid("json"),
      next = String(b.next || "");
    if (next.length < 8) return fail(c, 400, "La contraseña nueva debe tener al menos 8 caracteres.");
    if (!(await auth.verify(String(b.current || ""), user)))
      return fail(c, 400, "La contraseña actual no es correcta.");
    if (next === b.current) return fail(c, 400, "La contraseña nueva tiene que ser distinta de la actual.");
    Object.assign(user, await auth.hash(next));
    delete user.resetToken;
    await persist();
    await endOtherSessions(user.id, sessionToken(c) || "");
    return c.json({ ok: true }, 200);
  },
);

accountsRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/email",
    summary: "Cambiar el correo",
    request: { body: json({ email: text("El correo nuevo"), password: text("Tu contraseña") }) },
    responses: ok("{ emailSent: boolean, user: OwnUser }"),
  }),
  async (c) => {
    const { persist, auth, sendMail } = c.env;
    const { emailTaken, prepareVerification } = accountTools(c.env);
    const user = c.var.user;
    const { ownUser } = c.var.views;
    const b = c.req.valid("json"),
      email = String(b.email || "")
        .trim()
        .toLowerCase();
    if (!validEmail(email)) return fail(c, 400, "Ingresá un email válido.");
    if (!(await auth.verify(String(b.password || ""), user))) return fail(c, 400, "La contraseña no es correcta.");
    if (email === user.email) return fail(c, 400, "Ese ya es tu correo.");
    if (emailTaken(email, user)) return fail(c, 409, "Ese correo ya lo usa otra cuenta.");
    if (user.emailVerifiedAt && !sendMail)
      return fail(c, 503, "Todavía no se puede cambiar un correo verificado. Probá más adelante.");
    if (sendMail && sentToday(user) >= EMAILS_PER_DAY)
      return fail(c, 429, "Ya pediste varios correos hoy. Probá de nuevo mañana.");
    // Un correo verificado sigue valiendo hasta que se confirme el nuevo.
    if (user.emailVerifiedAt) user.pendingEmail = email;
    else user.email = email;
    const mail = sendMail && (await prepareVerification(user, email));
    await persist();
    return c.json({ emailSent: mail ? await mail() : false, user: ownUser(user) }, 200);
  },
);

accountsRoutes.openapi(
  createRoute({
    tags: ["Cuenta"],
    method: "post",
    path: "/email/resend",
    summary: "Volver a mandar el enlace para confirmar el correo",
    responses: ok("{ email: string }"),
  }),
  async (c) => {
    const { persist, sendMail } = c.env;
    const { prepareVerification } = accountTools(c.env);
    const user = c.var.user;
    const email = user.pendingEmail || (user.emailVerifiedAt ? "" : user.email);
    if (!sendMail) return fail(c, 503, "Todavía no se pueden mandar correos. Probá más adelante.");
    if (!email) return fail(c, 400, "No tenés ningún correo para confirmar.");
    if (Date.now() - (user.emailToken?.sentAt || 0) < RESEND_WAIT_MS)
      return fail(c, 429, "Recién te mandamos uno. Esperá un minuto y probá de nuevo.");
    if (sentToday(user) >= EMAILS_PER_DAY) return fail(c, 429, "Ya pediste varios correos hoy. Probá de nuevo mañana.");
    const mail = await prepareVerification(user, email);
    await persist();
    if (!(await mail())) return fail(c, 502, "No pudimos mandar el correo. Probá de nuevo en un rato.");
    return c.json({ email }, 200);
  },
);
