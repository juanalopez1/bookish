// Lo que cualquier pantalla puede usar con useApp(): quién sos, tus libros y cómo moverte por la app.
// El que lo hace funcionar es AppProvider.tsx.
import { createContext, type ReactNode, useContext } from "react";
import type { Book, OwnUser, Post, PublicProfile, Reading, ShelfBook } from "../../../shared/types.ts";

export type Page = "home" | "diary" | "shelf" | "wishlist" | "discover" | "profile" | "settings" | "lists" | "list";
export type ListTab = "mine" | "following" | "popular";

export interface PageView {
  content: ReactNode;
  visit: number; // cambia cada vez que entrás a una página, para empezarla de cero
  entering: boolean; // true: entra con su animación
}
export interface ModalView {
  content: ReactNode;
  id: number;
  open: boolean;
  replaces: boolean; // true: toma el lugar de otra ventana que ya estaba abierta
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
  goTo: (page: Page) => void;
  refresh: () => void; // vuelve a pedir los datos de la página actual, sin animarla de nuevo
  openList: (id: string) => Promise<void>;
  openListTab: (tab: ListTab) => void;

  modal: ModalView | null;
  openModal: (dialog: ReactNode) => void;
  closeModal: () => void;
  openBook: (book: Book) => void;
  openProfile: (username: string) => void;
  toast: (text: string) => void;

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
