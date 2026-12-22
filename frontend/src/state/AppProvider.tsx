// El corazón del frontend: guarda quién sos, tus libros, en qué página estás y qué ventana está abierta.
// Las pantallas lo usan con useApp(); qué ofrece está explicado en app.ts.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { OwnUser, Post, PublicProfile, Reading, ShelfBook } from "../../../shared/types.ts";
import { BookSheet } from "../dialogs/BookSheet.tsx";
import { PageError } from "../components/Heading.tsx";
import { useInstallNotice } from "../dialogs/InstallSteps.tsx";
import { tr, useLang } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { loadPage, type PageRequest } from "../pages/index.tsx";
import {
  addOverlay,
  currentStop,
  FIRST_PAGE,
  newKey,
  onOverlay,
  profileRequest,
  saveStop,
  type Stop,
} from "./address.ts";
import { AppContext, type AppState, type ModalView, type PageView } from "./app.ts";

export function AppProvider({ children }: { children: ReactNode }) {
  useLang();
  const [me, setMe] = useState<OwnUser | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [shelf, setShelf] = useState<ShelfBook[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [suggestions, setSuggestions] = useState<PublicProfile[] | null>(null);
  const [follows, setFollows] = useState(0);

  // ---- Avisos cortos ----
  const [toastText, setToastText] = useState("");
  const [toastOn, setToastOn] = useState(false);
  const toastTimer = useRef(0);
  const toast = (text: string) => {
    setToastText(text);
    setToastOn(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastOn(false), 2100);
  };

  // ---- Tus datos ----
  const loadOwn = async () => {
    const [r, s, p] = await Promise.all([
      api<{ readings: Reading[] }>("/api/readings"),
      api<{ shelf: ShelfBook[] }>("/api/shelf"),
      api<{ posts: Post[] }>("/api/posts"),
    ]);
    setReadings(r.readings);
    setShelf(s.shelf);
    setPosts(p.posts || []);
  };
  const loadSuggestions = async () => {
    try {
      const { users } = await api<{ users: PublicProfile[] }>("/api/users");
      setSuggestions(users.filter((u) => !u.following));
    } catch {} // si falla, queda lo que había
  };

  // ---- Páginas ----
  const [request, setRequest] = useState(FIRST_PAGE); // la página pedida: marca el botón del menú enseguida
  const [view, setView] = useState<PageView | null>(null); // la que se ve: cambia cuando llegan sus datos
  const stop = useRef<Stop>({ request: FIRST_PAGE, key: 0, depth: 0 });
  const turn = useRef(0);
  const shownKey = useRef(0); // la parada que está en pantalla
  const scrolls = useRef(new Map<number, number>()); // por dónde ibas en cada parada

  // Pide los datos de una parada y la muestra. Si ya estaba en pantalla, solo la actualiza.
  const show = async (next: Stop) => {
    const mine = ++turn.current;
    const isRefresh = next.key === shownKey.current;
    if (!isRefresh) scrolls.current.set(shownKey.current, scrollY);
    stop.current = next;
    setRequest(next.request);
    let content: ReactNode;
    try {
      if (isRefresh && next.request.page === "diary") await loadOwn();
      content = await loadPage(next.request);
    } catch (e) {
      content = <PageError text={errorText(e)} />;
    }
    if (mine !== turn.current) return; // mientras tanto pidieron otra página
    shownKey.current = next.key;
    setView({ content, visit: next.key, entering: !isRefresh, scroll: scrolls.current.get(next.key) ?? 0 });
  };
  const visit = (change: Partial<PageRequest>) => {
    const { request, depth } = stop.current;
    const next = { ...request, username: "", ...change };
    // Tocar el botón de la página en la que ya estás la empieza de nuevo, sin sumar otra parada.
    const same =
      !onOverlay() &&
      next.page === request.page &&
      next.listId === request.listId &&
      next.username === request.username;
    const to = { request: next, key: newKey(), depth: same ? depth : depth + 1 };
    saveStop(to, same ? "replace" : "add");
    return show(to);
  };
  const goTo: AppState["goTo"] = (page) =>
    void visit(page === "profile" && me ? profileRequest(me.username, me.username) : { page });
  const goBack = () => (stop.current.depth ? history.back() : goTo("home"));
  const refresh = () => void show(stop.current);
  const openListTab: AppState["openListTab"] = (listTab) => {
    const next: Stop = { ...stop.current, request: { ...stop.current.request, page: "lists", listTab } };
    saveStop(next, "replace");
    void show(next);
  };
  const openList = (listId: string) => {
    closeModal();
    return visit({ page: "list", listId });
  };
  const openProfile: AppState["openProfile"] = (username) => {
    closeModal();
    if (me) void visit(profileRequest(username, me.username));
  };
  const showCurrent = (myUsername: string) => {
    const here = currentStop(myUsername);
    saveStop(here, "replace");
    if (onOverlay()) leaveOverlay(); // quedó de una ventana que ya no está
    return show(here);
  };
  // Las flechas de atrás y adelante del navegador, y los enlaces a Bookish abiertos en la misma pestaña.
  useEffect(() => {
    if (!me) return;
    history.scrollRestoration = "manual"; // la posición la devolvemos nosotros, cuando llegan los datos
    const onMove = () => {
      if (leaving.current) {
        // Volvimos solos, al cerrar una ventana: la página ya es la que está en pantalla.
        leaving.current = false;
        saveStop(stop.current, "replace");
        if (modalOpen.current) addOverlay(stop.current);
        return;
      }
      closeModal();
      if (!onOverlay() && history.state?.key === stop.current.key) return; // atrás con una ventana abierta: solo la cierra
      void showCurrent(me.username);
    };
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, [me?.username]);

  // ---- Ventanas ----
  const [modal, setModal] = useState<ModalView | null>(null);
  const modalOpen = useRef(false);
  modalOpen.current = !!modal?.open;
  const leaving = useRef(false); // true: estamos sacando del historial la parada de una ventana
  const leaveOverlay = () => {
    if (leaving.current) return;
    leaving.current = true;
    history.back();
  };
  useEffect(() => {
    if (!me) return;
    if (!modal?.open) {
      if (onOverlay()) leaveOverlay();
    } else if (!onOverlay()) addOverlay(stop.current);
  }, [modal?.open]);
  const openModal = (content: ReactNode) =>
    setModal((last) => ({ content, id: (last?.id ?? 0) + 1, open: true, replaces: !!last?.open }));
  const closeModal = () => setModal((last) => last && { ...last, content: null, open: false });
  const openBook: AppState["openBook"] = (book) => openModal(<BookSheet book={book} />);

  // ---- Sesión y personas ----
  const enter = async (user: OwnUser) => {
    setMe(user);
    try {
      await Promise.all([loadOwn(), loadSuggestions()]);
    } catch (e) {
      toast(errorText(e));
    }
    void showCurrent(user.username); // el inicio o, si abriste un enlace, ese perfil o esa lista
  };
  const logout = async () => {
    try {
      await api("/api/logout", { method: "POST" });
    } catch {}
    closeModal();
    turn.current++;
    shownKey.current = 0;
    scrolls.current.clear();
    setView(null);
    setMe(null);
    history.replaceState(null, "", location.pathname);
  };
  const follow = async (username: string, following: boolean) => {
    try {
      await api("/api/follow", { method: following ? "DELETE" : "POST", body: { username } });
      toast(following ? tr("Dejaste de seguir") : tr("Ahora seguís a @{user}", { user: username }));
      setFollows((n) => n + 1);
      await loadSuggestions();
    } catch (e) {
      toast(errorText(e));
    }
  };

  useInstallNotice(toast);

  const app: AppState = {
    me,
    setMe,
    readings,
    shelf,
    posts,
    suggestions,
    loadOwn,
    enter,
    logout,
    follow,
    follows,
    page: request.page,
    listTab: request.listTab,
    view,
    goTo,
    goBack,
    refresh,
    openList,
    openListTab,
    modal,
    openModal,
    closeModal,
    openBook,
    openProfile,
    toast,
  };
  return (
    <AppContext value={app}>
      {children}
      <div className={"toast" + (toastOn ? " show" : "")} role="status">
        {toastText}
      </div>
    </AppContext>
  );
}
