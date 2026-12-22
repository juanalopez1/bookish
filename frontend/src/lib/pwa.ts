// Instalar la app en el celu y avisar cuando hay una versión nueva.
import { useSyncExternalStore } from "react";
import { tr } from "../i18n/index.tsx";
import { readLocal, saveLocal } from "./storage.ts";

export const APP_VERSION = __APP_VERSION__;

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installEvent: InstallEvent | null = null;
let registration: ServiceWorkerRegistration | null = null;
let updateReady = false;
let onInstalled = () => {};

// Avisa a las pantallas que muestran algo de acá.
const listeners = new Set<() => void>();
let version = 0;
function changed() {
  version++;
  listeners.forEach((redraw) => redraw());
}
export function usePwa() {
  useSyncExternalStore(
    (redraw) => {
      listeners.add(redraw);
      return () => listeners.delete(redraw);
    },
    () => version,
  );
  return { canInstall: canInstall(), hasInstallButton: !!installEvent, dismissed: installDismissed(), updateReady };
}

// ---- Instalar ----
const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const canInstall = () => !isStandalone() && (!!installEvent || isIOS());
const installDismissed = () => Date.now() - Number(readLocal("installDismissed") || 0) < 14 * 86400000;
export function dismissInstall() {
  saveLocal("installDismissed", String(Date.now()));
  changed();
}
// Abre la ventana de instalación del navegador y devuelve si la persona aceptó, o null si este navegador no la tiene.
export async function promptInstall(): Promise<boolean | null> {
  const e = installEvent;
  if (!e) return null;
  installEvent = null;
  let accepted = true;
  try {
    await e.prompt();
    accepted = (await e.userChoice)?.outcome === "accepted";
  } catch {}
  changed();
  return accepted;
}
export const whenInstalled = (action: () => void) => {
  onInstalled = action;
};
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e as InstallEvent;
  changed();
});
window.addEventListener("appinstalled", () => {
  installEvent = null;
  changed();
  onInstalled();
});

// ---- Versión nueva ----
function showUpdate() {
  updateReady = true;
  changed();
}
export function hideUpdate() {
  updateReady = false;
  changed();
}
export function applyUpdate() {
  if (registration?.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
  else location.reload();
  setTimeout(() => location.reload(), 4000);
}
function watch(worker: ServiceWorker) {
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed" && navigator.serviceWorker.controller) showUpdate();
  });
}
// Busca una versión nueva cuando la persona lo pide. Devuelve el aviso para mostrar, o "" si apareció la barra.
export async function checkUpdate() {
  if (!registration) return tr("Las actualizaciones no están disponibles en este navegador.");
  try {
    await registration.update();
    const worker = registration.installing;
    if (worker && worker.state !== "installed")
      await new Promise<void>((done) =>
        worker.addEventListener("statechange", () => {
          if (["installed", "redundant", "activated"].includes(worker.state)) done();
        }),
      );
  } catch {
    return tr("No pudimos buscar actualizaciones. Revisá tu conexión.");
  }
  if (!registration.waiting) return tr("Ya tenés la última versión (v{n})", { n: APP_VERSION });
  showUpdate();
  return "";
}

export function startServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // Con "npm start" no se usa: guardaría copias viejas de lo que estás cambiando.
  if (import.meta.env.DEV) {
    navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => r.unregister()));
    return;
  }
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController) location.reload();
    hadController = true;
  });
  window.addEventListener("load", async () => {
    try {
      const r = (registration = await navigator.serviceWorker.register("/sw.js"));
      if (r.waiting && navigator.serviceWorker.controller) showUpdate();
      if (r.installing) watch(r.installing);
      r.addEventListener("updatefound", () => r.installing && watch(r.installing));
      r.update().catch(() => {});
    } catch {}
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) registration?.update().catch(() => {});
  });
}
