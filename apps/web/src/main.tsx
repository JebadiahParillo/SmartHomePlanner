import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorker } from "./lib/pwa";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Only in a built app: the dev server would otherwise serve stale files.
if (import.meta.env.PROD) window.addEventListener("load", () => void registerServiceWorker(navigator, import.meta.env.BASE_URL));
