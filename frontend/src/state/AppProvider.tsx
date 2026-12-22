// El corazón del frontend: guarda quién sos, tus libros, en qué página estás y qué ventana está abierta.
// Las pantallas lo usan con useApp(); qué ofrece está explicado en app.ts.
import { type ReactNode, useRef, useState } from "react";
import type { OwnUser, Post, ProfileData, PublicProfile, Reading, ShelfBook } from "../../../shared/types.ts";
import { BookSheet } from "../dialogs/BookSheet.tsx";
import { PageError } from "../components/Heading.tsx";
import { useInstallNotice } from "../dialogs/InstallSteps.tsx";
import { ProfileDialog } from "../dialogs/ProfileDialog.tsx";
import { tr, useLang } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { loadPage, type PageRequest } from "../pages/index.tsx";
import { AppContext, type AppState, type ModalView, type PageView } from "./app.ts";

const FIRST_PAGE: PageRequest = { page: "home", listTab: "mine", listId: "" };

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
  const current = useRef({ request: FIRST_PAGE, turn: 0 });

  const show = async (next: PageRequest, isRefresh: boolean) => {
    const turn = ++current.current.turn;
    current.current.request = next;
    setRequest(next);
    let content: ReactNode;
    try {
      if (isRefresh && next.page === "diary") await loadOwn();
      content = await loadPage(next);
    } catch (e) {
      content = <PageError text={errorText(e)} />;
    }
    if (turn !== current.current.turn) return; // mientras tanto pidieron otra página
    setView((last) => ({ content, visit: (last?.visit ?? 0) + (isRefresh ? 0 : 1), entering: !isRefresh }));
  };
  const goTo: AppState["goTo"] = (page) => void show({ ...current.current.request, page }, false);
  const refresh = () => void show(current.current.request, true);
  const openListTab: AppState["openListTab"] = (listTab) =>
    void show({ ...current.current.request, page: "lists", listTab }, true);
  const openList = (listId: string) => {
    closeModal();
    scrollTo(0, 0);
    return show({ ...current.current.request, page: "list", listId }, false);
  };

  // ---- Ventanas ----
  const [modal, setModal] = useState<ModalView | null>(null);
  const openModal = (content: ReactNode) =>
    setModal((last) => ({ content, id: (last?.id ?? 0) + 1, open: true, replaces: !!last?.open }));
  const closeModal = () => setModal((last) => last && { ...last, content: null, open: false });
  const openBook: AppState["openBook"] = (book) => openModal(<BookSheet book={book} />);
  const openProfile = async (username: string) => {
    if (username === me?.username) {
      closeModal();
      goTo("profile");
      return;
    }
    try {
      openModal(
        <ProfileDialog data={await api<ProfileData>("/api/profile?username=" + encodeURIComponent(username))} />,
      );
    } catch (e) {
      toast(errorText(e));
    }
  };

  // ---- Sesión y personas ----
  const enter = async (user: OwnUser) => {
    setMe(user);
    try {
      await Promise.all([loadOwn(), loadSuggestions()]);
    } catch (e) {
      toast(errorText(e));
    }
    // Un enlace compartido a una lista: #lista-<id>
    const link = location.hash.match(/^#lista-(.+)$/);
    if (link) void show({ ...FIRST_PAGE, page: "list", listId: decodeURIComponent(link[1]) }, false);
    else goTo("home");
  };
  const logout = async () => {
    try {
      await api("/api/logout", { method: "POST" });
    } catch {}
    closeModal();
    current.current.turn++;
    setView(null);
    setMe(null);
    location.hash = "";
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
