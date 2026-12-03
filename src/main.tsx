import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import VersionWatcher from "@/components/VersionWatcher";
import { applyTheme, getTheme } from "@/lib/theme";
import { getLang, startTranslation } from "@/lib/i18n";
import { AuthProvider } from "@/contexts/useAuth";
import { AdminAuthProvider } from "@/contexts/useAdminAuth";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import "./styles/dark.css";
import "./styles/dark-brand.css";

applyTheme(getTheme());

// En anglais, le dictionnaire est chargé avant le premier affichage (pas de flash en français)
const ready = getLang() === "en" ? startTranslation().catch(() => undefined) : Promise.resolve();

ready.then(() => ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AdminAuthProvider>
          <VersionWatcher />
          <App />
        </AdminAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
));
