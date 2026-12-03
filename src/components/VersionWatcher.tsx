import { useEffect } from "react";

const POLL_MS = 60_000;

/** Utilisateur en train de saisir : on évite de recharger pour ne pas perdre sa saisie. */
function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || el.isContentEditable) return true;
  if (tag === "INPUT") {
    const t = (el as HTMLInputElement).type;
    return !["button", "checkbox", "radio", "submit", "range", "file"].includes(t);
  }
  return false;
}

/**
 * Recharge automatiquement la page de chaque utilisateur dès qu'une nouvelle version
 * de l'application est déployée (comparaison de /version.json avec le build en cours).
 */
export default function VersionWatcher() {
  useEffect(() => {
    let pending = false;
    let stopped = false;

    const check = async () => {
      if (stopped) return;
      try {
        const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) return;
        const { build } = await r.json();
        if (build && build !== __APP_BUILD__) pending = true;
      } catch { /* hors ligne / dev : on réessaiera */ }
      if (pending && !isTyping()) window.location.reload();
    };

    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    const id = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    void check();
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, []);
  return null;
}
