import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import VersionWatcher from "@/components/VersionWatcher";
import { applyTheme, getTheme } from "@/lib/theme";
import { AuthProvider } from "@/contexts/useAuth";
import { AdminAuthProvider } from "@/contexts/useAdminAuth";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import "./styles/dark.css";

applyTheme(getTheme());

ReactDOM.createRoot(document.getElementById("root")!).render(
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
);
