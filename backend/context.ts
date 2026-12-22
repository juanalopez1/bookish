// Lo que reciben las rutas del backend para trabajar.
import type { Db, DbUser } from "../db/collections.ts";
import type { PhotoKind } from "../shared/types.ts";
import type { Views } from "./common/views.ts";
import type { Auth } from "./passwords.ts";
import type { SendMail } from "./emails.ts";

export interface Photos {
  check(base64: string): Promise<boolean>;
  save(kind: PhotoKind, bytes: Uint8Array): Promise<string>;
  remove(key: string): Promise<void>;
}

// Lo que cambia según dónde corra el backend.
export interface Deps {
  db: Db; // los datos en memoria
  sessions: Map<string, string>; // quién tiene la sesión abierta: código -> id de la persona
  persist: () => Promise<void>; // guarda los cambios
  auth: Auth; // contraseñas
  photos: Photos | null; // null: no se pueden subir fotos
  admins: string[]; // quiénes revisan las fotos reportadas
  sendMail: SendMail | null; // manda un correo y responde si salió. null: el envío no está configurado
  baseUrl: string; // la dirección de la app, para los enlaces de los correos
  endOtherSessions: (userId: string, keepToken: string) => Promise<void>; // cierra las demás sesiones de una cuenta
}
// Lo que cada ruta tiene a mano: c.env.db, c.var.user…
export interface AppEnv {
  Bindings: Deps;
  Variables: {
    user: DbUser; // quien hizo el pedido. En las rutas sin sesión (signedOutRoutes) puede faltar
    views: Views;
  };
}

// Dos personas guardaron a la vez: hay que empezar el pedido de nuevo, con los datos frescos.
export class SaveConflict extends Error {}
