// La única puerta al backend: todos los pedidos pasan por api().
import { tr } from "../i18n/index.tsx";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T = unknown>(
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(tr(data.error || "Algo salió mal."), res.status);
  return data as T;
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
