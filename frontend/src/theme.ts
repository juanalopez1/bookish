// Apariencia: claro, nocturno o según el dispositivo.
// index.html hace lo mismo antes de cargar la app, para que el modo nocturno no parpadee.
import { readPref, savePref } from "./lib/storage.ts";

export type Theme = "light" | "dark" | "auto";
const systemDark = matchMedia("(prefers-color-scheme: dark)");
let theme = readPref<Theme>("theme", ["light", "dark", "auto"]);

function applyTheme() {
  const dark = theme === "dark" || (theme === "auto" && systemDark.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#161b17" : "#f8f9f5");
}
export const getTheme = () => theme;
export function setTheme(next: Theme) {
  theme = next;
  savePref("theme", next);
  applyTheme();
}
systemDark.addEventListener("change", applyTheme);
applyTheme();
