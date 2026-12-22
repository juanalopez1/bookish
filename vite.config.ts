// Vite arma el frontend: en tu compu lo sirve mientras programás ("npm start") y para publicar lo deja listo en dist/ ("npm run build").
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const { version } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));
const APP_VERSION = version.split(".")[0]; // la versión que ve la gente: 21, 22, 23…

// El service worker (frontend/sw.js) guarda la app para que abra sin conexión: acá se le pasa la versión y la lista de archivos.
const serviceWorker: Plugin = {
  name: "bookish-service-worker",
  apply: "build",
  generateBundle(_, bundle) {
    const files = Object.keys(bundle)
      .filter((name) => name !== "index.html")
      .map((name) => "/" + name);
    const source = readFileSync(new URL("frontend/sw.js", import.meta.url), "utf8")
      .replace('"__APP_VERSION__"', JSON.stringify(APP_VERSION))
      .replace('["__BUILT_FILES__"]', JSON.stringify(files));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
};

export default defineConfig({
  root: "frontend",
  plugins: [react(), serviceWorker],
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  build: { outDir: "../dist", emptyOutDir: true },
});
