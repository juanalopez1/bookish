// Cositas que usan varios archivos.
import type { Format } from "../../shared/types.ts";

export const uid = () => globalThis.crypto.randomUUID();

export const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");

export const normFmt = (v: unknown): Format | null =>
  v === "paper" ? "paper" : v === "audio" ? "audio" : v === "ebook" || v === "digital" ? "ebook" : null;
