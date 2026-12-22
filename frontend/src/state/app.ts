// Lo que cualquier pantalla puede usar con useApp(): quién sos, tus libros y cómo moverte por la app.
// El que lo hace funcionar es AppProvider.tsx.
import { createContext, type ReactNode, useContext } from "react";
import type { Book, OwnUser, Post, PublicProfile, Reading, ShelfBook } from "../../../shared/types.ts";

export type Page =
  "home" | "diary" | "shelf" | "wishlist" | "discover" | "profile" | "person" | "settings" | "lists" | "list";
export type ListTab = "mine" | "following" | "popular";

export interface PageView {
  content: ReactNode;
  visit: number; // cambia cada vez que entrás a una página, para empezarla de cero
  entering: boolean; // true: entra con su animación
  scroll: number; // a qué altura se abre: arriba de todo o, al volver atrás, donde estabas
}
export interface ModalView {
  content: ReactNode;
  id: number;
  open: boolean;
  replaces: boolean; // true: toma el lugar de otra ventana que ya estaba abierta
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface AppState {
  me: OwnUser | null;
  setMe: (user: OwnUser) => void;
  readings: Reading[];
  shelf: ShelfBook[];
  posts: Post[];
  suggestions: PublicProfile[] | null; // null: todavía no se cargaron
  loadOwn: () => Promise<void>; // vuelve a pedir tus lecturas, biblioteca y publicaciones

  page: Page;
  listTab: ListTab;
  view: PageView | null;
  goTo: (page: Exclude<Page, "person" | "list">) => void; // para esas dos están openProfile y openList
  goBack: () => void; // a la página anterior, como la flecha del navegador
  refresh: () => void; // vuelve a pedir los datos de la página actual, sin animarla de nuevo
  openList: (id: string) => Promise<void>;
  openListTab: (tab: ListTab) => void;

  modal: ModalView | null;
  openModal: (dialog: ReactNode) => void;
  closeModal: () => void;
  openBook: (book: Book) => void;
  openProfile: (username: string) => void; // lleva a la página de esa persona
  toast: (text: string, action?: ToastAction) => void; // con action, el aviso trae un botón y dura más

  enter: (user: OwnUser) => Promise<void>; // al iniciar sesión
  logout: () => Promise<void>;
  follow: (username: string, following: boolean) => Promise<void>;
  follows: number; // sube cada vez que seguís o dejás de seguir, para que las pantallas se actualicen
}

export const AppContext = createContext<AppState | null>(null);
export function useApp() {
  const app = useContext(AppContext);
  if (!app) throw Error("useApp() va adentro de <AppProvider>");
  return app;
}
// Tu cuenta, en pantallas que solo se ven con la sesión iniciada.
export function useMe() {
  const { me } = useApp();
  if (!me) throw Error("Falta iniciar sesión");
  return me;
}
