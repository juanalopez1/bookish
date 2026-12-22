// Las direcciones de la app: qué página corresponde a cada una y cómo se guarda en el historial del navegador.
// Tienen dirección propia los perfiles (#perfil-<usuario>) y las listas (#lista-<id>); el resto comparte "/".
import type { PageRequest } from "../pages/index.tsx";

// Una parada del recorrido: la flecha de atrás del navegador vuelve a la anterior.
export interface Stop {
  request: PageRequest;
  key: number; // distinta para cada parada, para recordar por dónde ibas en cada una
  depth: number; // cuántas paradas hay antes dentro de Bookish
}

export const FIRST_PAGE: PageRequest = { page: "home", listTab: "mine", listId: "", username: "" };
let lastKey = 0;
export const newKey = () => (lastKey = Math.max(lastKey + 1, Date.now()));

export function addressOf({ page, listId, username }: Pick<PageRequest, "page" | "listId" | "username">) {
  if (page === "profile" || page === "person") return "#perfil-" + encodeURIComponent(username);
  if (page === "list") return "#lista-" + encodeURIComponent(listId);
  return "";
}

// "add" suma una parada; "replace" cambia la actual.
export function saveStop(stop: Stop, how: "add" | "replace") {
  const url = location.pathname + addressOf(stop.request);
  if (how === "add") history.pushState(stop, "", url);
  else history.replaceState(stop, "", url);
}

// Tu perfil y el de otra persona son páginas distintas, aunque la dirección tenga la misma forma.
export const profileRequest = (username: string, myUsername: string): Pick<PageRequest, "page" | "username"> => ({
  page: username === myUsername ? "profile" : "person",
  username,
});

// En qué parada está el navegador: la que guardamos o, si llegaste con un enlace, la que dice la dirección.
export function currentStop(myUsername: string): Stop {
  const saved = history.state as Stop | null;
  if (saved?.request) {
    const { request } = saved;
    return request.username
      ? { ...saved, request: { ...request, ...profileRequest(request.username, myUsername) } }
      : saved;
  }
  return { request: { ...FIRST_PAGE, ...fromHash(myUsername) }, key: newKey(), depth: 0 };
}
function fromHash(myUsername: string): Partial<PageRequest> {
  const [, kind, value] = location.hash.match(/^#(perfil|lista)-(.+)$/) || [];
  if (!kind) return {};
  try {
    const text = decodeURIComponent(value);
    return kind === "lista" ? { page: "list", listId: text } : profileRequest(text.toLowerCase(), myUsername);
  } catch {
    return {}; // un enlace mal copiado abre el inicio
  }
}
