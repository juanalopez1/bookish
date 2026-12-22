// La app entera: el armazón (menús y barras), la página actual y lo que va por encima.
import { useLang } from "./i18n/index.tsx";
import { ModalHost } from "./layout/ModalHost.tsx";
import { MobileHead, MobileNav } from "./layout/MobileNav.tsx";
import { PageView } from "./layout/PageView.tsx";
import { RightRail } from "./layout/RightRail.tsx";
import { Sidebar } from "./layout/Sidebar.tsx";
import { TopSearch } from "./layout/TopSearch.tsx";
import { UpdateBar } from "./layout/UpdateBar.tsx";
import { AuthScreen } from "./pages/AuthScreen.tsx";
import { AppProvider } from "./state/AppProvider.tsx";

export function App() {
  useLang(); // al cambiar el idioma se vuelve a dibujar todo
  return (
    <AppProvider>
      <div className="app-frame">
        <Sidebar />
        <main className="main">
          <MobileHead />
          <TopSearch />
          <PageView />
        </main>
        <RightRail />
      </div>
      <MobileNav />
      <ModalHost />
      <AuthScreen />
      <UpdateBar />
    </AppProvider>
  );
}
