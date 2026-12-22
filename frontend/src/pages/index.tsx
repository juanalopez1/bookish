// Cada página, con los datos que hay que pedir antes de mostrarla.
import type { ReactNode } from "react";
import type { BookList, FeedItem, ListSummary, ProfileData } from "../../../shared/types.ts";
import { api } from "../lib/api.ts";
import type { ListTab, Page } from "../state/app.ts";
import { DiaryPage } from "./DiaryPage.tsx";
import { DiscoverPage, searchPeople } from "./DiscoverPage.tsx";
import { HomePage } from "./HomePage.tsx";
import { LibraryPage } from "./LibraryPage.tsx";
import { ListPage } from "./ListPage.tsx";
import { ListsPage } from "./ListsPage.tsx";
import { PersonPage } from "./PersonPage.tsx";
import { ProfilePage } from "./ProfilePage.tsx";
import { SettingsPage } from "./SettingsPage.tsx";
import { WishlistPage } from "./WishlistPage.tsx";

export interface PageRequest {
  page: Page;
  listTab: ListTab; // la pestaña de Listas
  listId: string; // la lista que se está viendo
  username: string; // de quién es el perfil que se está viendo
}

export async function loadPage({ page, listTab, listId, username }: PageRequest): Promise<ReactNode> {
  switch (page) {
    case "home":
      return <HomePage feed={(await api<{ items: FeedItem[] }>("/api/feed")).items} />;
    case "diary":
      return <DiaryPage />;
    case "shelf":
      return <LibraryPage />;
    case "wishlist":
      return <WishlistPage />;
    case "discover":
      return <DiscoverPage everyone={await searchPeople("")} />;
    case "profile":
      return <ProfilePage data={await api<ProfileData>("/api/profile")} />;
    case "person":
      return <PersonPage data={await api<ProfileData>("/api/profile?username=" + encodeURIComponent(username))} />;
    case "settings":
      return <SettingsPage />;
    case "lists":
      return <ListsPage lists={(await api<{ lists: ListSummary[] }>("/api/lists?scope=" + listTab)).lists} />;
    case "list":
      return <ListPage list={(await api<{ list: BookList }>("/api/lists/" + listId)).list} />;
  }
}
