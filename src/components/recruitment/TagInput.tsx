import { useState } from "react";
import { X } from "lucide-react";

/** Saisie d'une liste de mots-clés : Entrée ou virgule pour ajouter, suggestions cliquables. */
export default function TagInput({ value, onChange, placeholder, suggestions = [], tone = "blue" }: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  tone?: "blue" | "slate" | "green";
}) {
  const [draft, setDraft] = useState("");
  const has = (t: string) => value.some((v) => v.toLowerCase() === t.toLowerCase());
  const add = (raw: string) => {
    const items = raw.split(/[,;\n]/).map((s) => s.trim()).filter((s) => s && !has(s));
    if (items.length) onChange([...value, ...items]);
    setDraft("");
  };
  const colors = {
    blue: "bg-[#003c71]/10 text-[#003c71] border-[#003c71]/20",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  }[tone];
  const remaining = suggestions.filter((s) => !has(s)).slice(0, 12);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus-within:border-[#003c71] focus-within:ring-2 focus-within:ring-[#003c71]/15">
        {value.map((t) => (
          <span key={t} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${colors}`}>
            {t}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== t))} aria-label={`Retirer ${t}`}
              className="opacity-60 hover:opacity-100">
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add(draft); }
            if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length ? "" : placeholder}
          className="min-w-[140px] flex-1 border-0 bg-transparent p-0.5 text-sm outline-none"
        />
      </div>
      {remaining.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {remaining.map((s) => (
            <button key={s} type="button" onClick={() => onChange([...value, s])}
              className="rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-[11px] text-gray-500 hover:border-[#003c71] hover:text-[#003c71]">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
