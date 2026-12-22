// Guarda los datos en tu compu cuando usás "npm start": data/bookish.json y las fotos en data/fotos.
// La carpeta data/ no se sube a GitHub.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { PhotoStore } from "../backend/photo-filter.ts";
import { EMPTY_DB } from "./collections.ts";

const DATA = fileURLToPath(new URL("../data/", import.meta.url));
const DATA_FILE = path.join(DATA, "bookish.json");

export const db = EMPTY_DB();
export async function load() {
  try {
    Object.assign(db, JSON.parse(await fs.readFile(DATA_FILE, "utf8")));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    await persist();
  }
}
// Escribe primero en un archivo aparte, así un corte a mitad de camino no rompe los datos.
export async function persist() {
  await fs.mkdir(DATA, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, DATA_FILE);
}

const photoFile = (key: string) => path.join(DATA, "fotos", key);
export const photoStore: PhotoStore<Buffer> = {
  put: async (key, bytes) => {
    await fs.mkdir(path.dirname(photoFile(key)), { recursive: true });
    await fs.writeFile(photoFile(key), bytes);
  },
  get: (key) => fs.readFile(photoFile(key)).catch(() => null),
  delete: (key) => fs.rm(photoFile(key), { force: true }),
};
