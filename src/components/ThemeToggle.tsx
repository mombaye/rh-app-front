import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { getTheme, setTheme, type Theme } from "@/lib/theme";

/** Bouton de choix du mode clair / sombre (bas du menu latéral). */
export default function ThemeToggle() {
  const [theme, setT] = useState<Theme>(getTheme);

  useEffect(() => {
    const h = (e: Event) => setT((e as CustomEvent<Theme>).detail);
    window.addEventListener("erh-theme-change", h);
    return () => window.removeEventListener("erh-theme-change", h);
  }, []);

  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="flex items-center gap-3 px-4 py-2 rounded-lg w-full text-left text-gray-700 hover:bg-camublue-900/10 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-camublue-900"
    >
      {dark ? <Sun size={18} className="text-camublue-900 shrink-0" /> : <Moon size={18} className="text-camublue-900 shrink-0" />}
      <span className="font-medium text-sm flex-1">{dark ? "Mode clair" : "Mode sombre"}</span>
      <span aria-hidden className={`relative w-9 h-5 rounded-full transition-colors ${dark ? "bg-camublue-900" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${dark ? "translate-x-4" : ""}`} />
      </span>
    </button>
  );
}
