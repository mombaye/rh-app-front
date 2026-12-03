import { Languages } from "lucide-react";
import { getLang, setLang, type Lang } from "@/lib/i18n";

/** Choix de la langue (Français par défaut / English), bas du menu latéral. */
export default function LanguageToggle() {
  const lang = getLang();
  const opt = (l: Lang, label: string, full: string) => (
    <button
      type="button"
      aria-pressed={lang === l}
      aria-label={full}
      lang={l}
      onClick={() => lang !== l && setLang(l)}
      className={`px-3 py-0.5 rounded-md text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-camublue-900 ${lang === l ? "bg-camublue-900 text-white shadow-sm" : "text-gray-600 hover:bg-camublue-900/10"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex items-center gap-3 px-4 py-2 notranslate" translate="no">
      <Languages size={18} className="text-camublue-900 shrink-0" />
      <span className="font-medium text-sm flex-1 text-gray-700">{lang === "en" ? "Language" : "Langue"}</span>
      <div role="group" aria-label={lang === "en" ? "Language" : "Langue"} className="flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100">
        {opt("fr", "FR", "Français")}
        {opt("en", "EN", "English")}
      </div>
    </div>
  );
}
