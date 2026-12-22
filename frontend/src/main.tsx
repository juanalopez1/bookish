// El arranque: pone la app adentro de index.html.
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { startServiceWorker } from "./lib/pwa.ts";
import "./styles/index.css";

startServiceWorker();
createRoot(document.getElementById("root")!).render(<App />);
