export type Theme = "light" | "dark";
const KEY = "erh-theme";

/** Thème courant : clair par défaut (le sombre n'est activé que si l'utilisateur l'a choisi). */
export function getTheme(): Theme {
  try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#0a1120" : "#003c71");
}

export function setTheme(t: Theme) {
  try { localStorage.setItem(KEY, t); } catch { /* stockage indisponible */ }
  applyTheme(t);
  window.dispatchEvent(new CustomEvent("erh-theme-change", { detail: t }));
}
