// Génère src/styles/dark.css : surcharge « html.dark » des classes Tailwind utilisées (même design, palette sombre).
const colors = require("tailwindcss/colors");
const fs = require("fs");
const out = [];
// Ne garde que les classes réellement présentes dans le code source (CSS léger)
const SRC = (function walk(d){ return fs.readdirSync(d,{withFileTypes:true}).map(e=>{const f=d+"/"+e.name; return e.isDirectory()?walk(f):/\.(tsx?|html)$/.test(e.name)?fs.readFileSync(f,"utf8"):"";}).join("\n"); })("src") + fs.readFileSync("index.html","utf8");
const used = (t) => SRC.includes(t);
const rule = (sel, decl) => out.push(`${sel}{${decl}}`);
const hexToRgb = (h) => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)).join(",");
const D = "html.dark ";
const states = ["", "hover:", "focus:", "active:", "group-hover:", "even:", "odd:", "focus-within:", "disabled:", "placeholder:"];
const stateSel = (st, cls) => {
  const esc = (st + cls).replace(/[:/.\[\]#%]/g, "\\$&");
  if (st === "hover:") return `${D}.${esc}:hover`;
  if (st === "focus:") return `${D}.${esc}:focus`;
  if (st === "active:") return `${D}.${esc}:active`;
  if (st === "focus-within:") return `${D}.${esc}:focus-within`;
  if (st === "disabled:") return `${D}.${esc}:disabled`;
  if (st === "placeholder:") return `${D}.${esc}::placeholder`;
  if (st === "even:") return `${D}.${esc}:nth-child(even)`;
  if (st === "odd:") return `${D}.${esc}:nth-child(odd)`;
  if (st === "group-hover:") return `${D}.group:hover .${esc}`;
  return `${D}.${esc}`;
};
const emit = (cls, decl) => states.forEach(st => { if (used(st + cls)) rule(stateSel(st, cls), decl); });

// ── Neutres (slate / gray / zinc / neutral / stone) ─────────────────────────
const BG   = { white:"#111a2c", 50:"#0e1626", 100:"#18233a", 200:"#223050", 300:"#2d3d5e", 400:"#3a4b6e" };
const TEXT = { 950:"#f1f5f9", 900:"#f1f5f9", 800:"#e2e8f0", 700:"#cbd5e1", 600:"#b2bfd1", 500:"#94a3b8", 400:"#7f8da3", 300:"#64748b", 200:"#475569" };
const BORD = { white:"#2a3855", 50:"#1b2740", 100:"#1f2c47", 200:"#2a3855", 300:"#3a4a6b", 400:"#4a5b7e" };
for (const n of ["slate","gray","zinc","neutral","stone"]) {
  for (const [k,v] of Object.entries(BG))   emit(`bg-${n}-${k}`, `background-color:${v}!important`);
  for (const [k,v] of Object.entries(TEXT)) emit(`text-${n}-${k}`, `color:${v}!important`);
  for (const [k,v] of Object.entries(BORD)) { emit(`border-${n}-${k}`, `border-color:${v}!important`); emit(`divide-${n}-${k}`, `border-color:${v}!important`); emit(`ring-${n}-${k}`, `--tw-ring-color:${v}!important`); }
  for (const [k,v] of Object.entries(BORD)) if (used(`divide-${n}-${k}`)) rule(`${D}.divide-${n}-${k}>:not([hidden])~:not([hidden])`, `border-color:${v}!important`);
}
emit("bg-white", `background-color:${BG.white}!important`);
emit("text-black", `color:#f1f5f9!important`);
emit("bg-black", `background-color:#000!important`);
emit("border-white", `border-color:${BORD.white}!important`);
emit("border-black", `border-color:${BORD[300]}!important`);
// bg-white avec opacité (bg-white/80, bg-white/50…)
rule(`${D}[class*="bg-white/"]`, `background-color:rgba(17,26,44,.85)!important`);
rule(`${D}[class*="bg-slate-50/"],${D}[class*="bg-gray-50/"]`, `background-color:rgba(14,22,38,.7)!important`);

// ── Couleurs (pastels → fonds translucides, textes plus clairs) ─────────────
const hues = ["red","orange","amber","yellow","lime","green","emerald","teal","cyan","sky","blue","indigo","violet","purple","fuchsia","pink","rose"];
for (const h of hues) {
  const c = colors[h]; const rgb = hexToRgb(c[500]);
  const bgA = { 50:.10, 100:.16, 200:.24, 300:.34 };
  for (const [k,a] of Object.entries(bgA)) emit(`bg-${h}-${k}`, `background-color:rgba(${rgb},${a})!important`);
  for (const k of [50,100,200,300]) emit(`border-${h}-${k}`, `border-color:rgba(${rgb},.38)!important`);
  for (const k of [50,100,200,300]) emit(`ring-${h}-${k}`, `--tw-ring-color:rgba(${rgb},.38)!important`);
  const tc = { 500:c[400], 600:c[400], 700:c[300], 800:c[200], 900:c[100] };
  for (const [k,v] of Object.entries(tc)) emit(`text-${h}-${k}`, `color:${v}!important`);
  // fonds pleins 500/600 : légèrement assombris pour rester lisibles sans éblouir
  for (const k of [500,600,700]) emit(`bg-${h}-${k}`, `background-color:${c[k===500?600:k===600?700:800]}!important`);
}
// dégradés from/via/to courants
for (const h of hues) { const c=colors[h]; const rgb=hexToRgb(c[500]);
  for (const k of [50,100]) for (const p of ["from","via","to"]) emit(`${p}-${h}-${k}`, `--tw-gradient-${p==="via"?"stops":p}:${p==="via"?`var(--tw-gradient-from),rgba(${rgb},.14),var(--tw-gradient-to,transparent)`:`rgba(${rgb},.14)`}!important`);
}
for (const p of ["from","to"]) for (const n of ["white","slate-50","gray-50","slate-100","gray-100"]) emit(`${p}-${n}`, `--tw-gradient-${p}:#0e1626!important`);
emit("via-white", `--tw-gradient-stops:var(--tw-gradient-from),#111a2c,var(--tw-gradient-to,transparent)!important`);

// ── Marque ──────────────────────────────────────────────────────────────────
emit("text-camublue-900", `color:#7db8ee!important`);
emit("bg-camublue-900", `background-color:#1b5a9a!important`);
emit("border-camublue-900", `border-color:#3b82c4!important`);
emit("bg-camugray-100", `background-color:${BG[100]}!important`);
for (const hex of ["#003c71","#003B71"]) {
  rule(`${D}.text-\\[${hex}\\]`, `color:#7db8ee!important`);
  rule(`${D}.bg-\\[${hex}\\]`, `background-color:#1b5a9a!important`);
  rule(`${D}.border-\\[${hex}\\]`, `border-color:#3b82c4!important`);
}
// Boutons blancs sur fonds de marque : conserver le texte blanc
rule(`${D}.bg-camublue-900.text-white,${D}.bg-camublue-900 .text-white`, `color:#fff!important`);

// ── Ombres, scrollbars, champs, tables ──────────────────────────────────────
const raw = `
html.dark{color-scheme:dark;--background:222 40% 7%;--foreground:210 40% 96%;--card:222 36% 11%;--card-foreground:210 40% 96%;--popover:222 36% 11%;--popover-foreground:210 40% 96%;--muted:222 30% 16%;--muted-foreground:215 20% 65%;--accent:222 30% 16%;--accent-foreground:210 40% 96%;--border:222 28% 20%;--input:222 28% 20%;--secondary:222 30% 16%;--secondary-foreground:210 40% 96%}
html.dark body{background-color:#0a1120;color:#e2e8f0}
html.dark .shadow,html.dark .shadow-sm,html.dark .shadow-md,html.dark .shadow-lg,html.dark .shadow-xl,html.dark .shadow-2xl{--tw-shadow-color:rgba(0,0,0,.55)}
html.dark input,html.dark select,html.dark textarea{background-color:#0e1626;color:#e2e8f0;border-color:#2a3855}
html.dark input::placeholder,html.dark textarea::placeholder{color:#6b7a92}
html.dark input:disabled,html.dark select:disabled,html.dark textarea:disabled{background-color:#18233a;color:#8696ae}
html.dark input[type=checkbox],html.dark input[type=radio]{background-color:#0e1626}
html.dark option{background-color:#111a2c;color:#e2e8f0}
html.dark hr{border-color:#2a3855}
html.dark table{border-color:#2a3855}
html.dark th,html.dark td{border-color:#2a3855}
html.dark ::-webkit-scrollbar-track{background:#0e1626}
html.dark ::-webkit-scrollbar-thumb{background:#33456a;border-radius:8px}
html.dark a:not([class]){color:#7db8ee}
html.dark .recharts-cartesian-grid line{stroke:#2a3855}
html.dark .recharts-text,html.dark .recharts-cartesian-axis-tick-value{fill:#94a3b8}
html.dark .recharts-default-tooltip{background-color:#111a2c!important;border-color:#2a3855!important}
html.dark .recharts-legend-item-text{color:#cbd5e1!important}
html.dark img:not([src$=".svg"]):not(.no-dark-dim){filter:brightness(.92)}
html.dark .react-hot-toast,html.dark [role=status]{color-scheme:dark}
html.dark .fc,html.dark .rdp{color:#e2e8f0}
`.trim().split("\n");
out.push(...raw);
fs.writeFileSync("src/styles/dark.css", "/* GÉNÉRÉ par scripts/gen-dark.cjs — ne pas éditer à la main (npm run gen:dark) */\n" + out.join("\n") + "\n");
console.log(out.length, "règles");
