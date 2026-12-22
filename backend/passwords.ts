// Contraseñas con PBKDF2 (WebCrypto), que anda igual en Node y en Cloudflare Workers.
// Si en Workers Free aparece el error "exceeded CPU time", bajá ITER (las cuentas viejas siguen funcionando,
// porque cada hash guarda sus propias iteraciones).
import type { DbUser } from "../db/collections.ts";

const ITER = 60000;
const hex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => Uint8Array.from(String(h).match(/../g) || [], (x) => parseInt(x, 16));
async function pbkdf2(password: string, saltHex: string, iter: number) {
  const key = await globalThis.crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return new Uint8Array(
    await globalThis.crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: unhex(saltHex), iterations: iter },
      key,
      256,
    ),
  );
}
function same(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
export type Credentials = Pick<DbUser, "salt" | "passwordHash" | "algo">;
export type Auth = ReturnType<typeof makeAuth>;
// legacyVerify(password, user) sirve para cuentas creadas con la versión anterior (scrypt); solo existe en el servidor Node.
export function makeAuth({
  legacyVerify,
}: { legacyVerify?: (password: string, u: Credentials) => Promise<boolean> } = {}) {
  return {
    async hash(password: string) {
      const salt = hex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
      return { salt, passwordHash: hex(await pbkdf2(password, salt, ITER)), algo: "pbkdf2-sha256:" + ITER };
    },
    async verify(password: string, u: Credentials) {
      const m = /^pbkdf2-sha256:(\d+)$/.exec(u.algo || "");
      if (m) return same(await pbkdf2(password, u.salt, +m[1]), unhex(u.passwordHash));
      return legacyVerify ? legacyVerify(password, u) : false;
    },
  };
}
