import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import VersionWatcher from "@/components/VersionWatcher";
import ChristmasSnow from "@/components/ChristmasSnow";
import ErrorBoundary, { reloadOnceForNewVersion } from "@/components/ErrorBoundary";
import { applyTheme, getTheme } from "@/lib/theme";
import { getLang, startTranslation } from "@/lib/i18n";
import { AuthProvider } from "@/contexts/useAuth";
import { AdminAuthProvider } from "@/contexts/useAdminAuth";
import { BrowserRouter } from "react-router-dom";
import toast from "react-hot-toast";
import "./index.css";
import "./styles/dark.css";
import "./styles/dark-brand.css";

applyTheme(getTheme());

// Une notification reçoit parfois l'erreur brute du serveur (objet ou liste) : React ne peut pas
// l'afficher et toute l'application tombait. On la convertit toujours en texte lisible.
function toText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(" ");
  if (typeof v === "object" && !("$$typeof" in (v as object))) {
    return Object.values(v as Record<string, unknown>).map(toText).filter(Boolean).join(" ");
  }
  return v as never;   // élément React : affiché tel quel
}
for (const kind of ["error", "success", "loading"] as const) {
  const original = toast[kind];
  toast[kind] = ((msg: unknown, opts?: object) =>
    original(typeof msg === "function" ? (msg as never) : ((toText(msg) || "Une erreur est survenue.") as never), opts)) as typeof original;
}

// Fichier d'une page introuvable (nouvelle version déployée) : rechargement automatique une fois
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnceForNewVersion()) event.preventDefault();
});

// En anglais, le dictionnaire est chargé avant le premier affichage (pas de flash en français)
const ready = getLang() === "en" ? startTranslation().catch(() => undefined) : Promise.resolve();

ready.then(() => ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary fullPage>
    <BrowserRouter>
      <AuthProvider>
        <AdminAuthProvider>
          <VersionWatcher />
          <ErrorBoundary><ChristmasSnow /></ErrorBoundary>
          <App />
        </AdminAuthProvider>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
));
