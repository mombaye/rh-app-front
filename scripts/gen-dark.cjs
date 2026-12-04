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
const BG   = { white:"#112046", 50:"#0d1a3a", 100:"#1a2f5e", 200:"#234078", 300:"#2e508f", 400:"#3d62a6" };
const TEXT = { 950:"#f2f5fb", 900:"#f2f5fb", 800:"#e4e9f4", 700:"#ccd5e8", 600:"#b4c0d8", 500:"#94a4c4", 400:"#7f90b3", 300:"#627299", 200:"#475781" };
const BORD = { white:"#223a6c", 50:"#182b55", 100:"#1b3060", 200:"#243f78", 300:"#31508f", 400:"#4064a6" };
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
rule(`${D}[class*="bg-white/"]`, `background-color:rgba(17,32,70,.88)!important`);
rule(`${D}[class*="bg-slate-50/"],${D}[class*="bg-gray-50/"]`, `background-color:rgba(13,26,58,.75)!important`);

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
  if (h !== "red") for (const k of [500,600,700]) emit(`bg-${h}-${k}`, `background-color:${c[k===500?600:k===600?700:800]}!important`);
}
// dégradés from/via/to courants
for (const h of hues) { const c=colors[h]; const rgb=hexToRgb(c[500]);
  for (const k of [50,100]) for (const p of ["from","via","to"]) emit(`${p}-${h}-${k}`, `--tw-gradient-${p==="via"?"stops":p}:${p==="via"?`var(--tw-gradient-from),rgba(${rgb},.14),var(--tw-gradient-to,transparent)`:`rgba(${rgb},.14)`}!important`);
}
for (const p of ["from","to"]) for (const n of ["white","slate-50","gray-50","slate-100","gray-100"]) emit(`${p}-${n}`, `--tw-gradient-${p}:#0d1a3a!important`);
emit("via-white", `--tw-gradient-stops:var(--tw-gradient-from),#112046,var(--tw-gradient-to,transparent)!important`);

// ── Marque ──────────────────────────────────────────────────────────────────
emit("text-camublue-900", `color:#7db8ee!important`);
emit("bg-camublue-900", `background-color:#2457a6!important`);
emit("border-camublue-900", `border-color:#3b82c4!important`);
emit("bg-camugray-100", `background-color:${BG[100]}!important`);
// Classes arbitraires bleu de marque (text-[#003c71], bg-[#003c71]/10, focus:ring-[#003c71]/30…) détectées dans le code
{
  const TXT = "#8dbbf0", SOLID = "#2457a6", HOVER = "#1f4d92", LINE = "#3b82c4", TINT = "125,184,238";
  const isBrand = (h) => /^#00[2-5][0-9a-f]{3}$/i.test(h) && h.toLowerCase() !== "#0055a4";
  const seen = new Set();
  const re = /\b((?:hover:|focus:|group-hover:|active:|disabled:)?)(bg|text|border|ring|from|to|via|divide)-\[(#[0-9a-fA-F]{6})\](?:\/(\d+))?/g;
  let m;
  while ((m = re.exec(SRC))) {
    const [full, st, prop, hex, al] = m; if (seen.has(full)) continue; seen.add(full);
    if (!isBrand(hex) && !(prop === "to" || prop === "from")) continue;
    const a = al ? Math.min(0.9, Number(al) / 100) : 1;
    const sel = stateSel(st, full.slice(st.length));
    const hov = /^#00(2|4)/i.test(hex) && hex.toLowerCase() !== "#003c71";
    const solid = al ? `rgba(36,87,166,${a})` : (hov ? HOVER : SOLID);
    const tint = `rgba(${TINT},${Math.min(0.5, a * 1.6)})`;
    if (prop === "text") rule(sel, `color:${al ? `rgba(141,187,240,${a})` : TXT}!important`);
    else if (prop === "bg") rule(sel, `background-color:${al && a <= 0.25 ? tint : al ? solid : (st === "hover:" && hov ? HOVER : SOLID)}!important`);
    else if (prop === "border" || prop === "divide") rule(sel, `border-color:${al ? `rgba(${TINT},${Math.min(0.6, a * 1.8)})` : LINE}!important`);
    else if (prop === "ring") rule(sel, `--tw-ring-color:${al ? `rgba(${TINT},${Math.min(0.6, a * 1.8)})` : LINE}!important`);
    else if (prop === "from" && isBrand(hex)) rule(sel, `--tw-gradient-from:#1c3a6e!important;--tw-gradient-to:rgba(28,58,110,0)!important;--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)!important`);
  }
}
// Boutons blancs sur fonds de marque : conserver le texte blanc
rule(`${D}.bg-camublue-900.text-white,${D}.bg-camublue-900 .text-white`, `color:#fff!important`);

// ── Ombres, scrollbars, champs, tables ──────────────────────────────────────
const raw = `
html.dark{color-scheme:dark;--background:224 62% 11%;--foreground:220 40% 96%;--card:224 58% 17%;--card-foreground:220 40% 96%;--popover:224 58% 17%;--popover-foreground:220 40% 96%;--muted:224 50% 24%;--muted-foreground:220 25% 70%;--accent:224 50% 24%;--accent-foreground:220 40% 96%;--border:224 52% 26%;--input:224 52% 26%;--secondary:224 50% 24%;--secondary-foreground:220 40% 96%}
html.dark body{background-color:#0a1531;color:#e2e8f0}
html.dark .shadow,html.dark .shadow-sm,html.dark .shadow-md,html.dark .shadow-lg,html.dark .shadow-xl,html.dark .shadow-2xl{--tw-shadow-color:rgba(0,0,0,.55)}
html.dark input,html.dark select,html.dark textarea{background-color:#0d1a3a;color:#e2e8f0;border-color:#243f78}
html.dark input::placeholder,html.dark textarea::placeholder{color:#7084ad}
html.dark input:disabled,html.dark select:disabled,html.dark textarea:disabled{background-color:#1a2f5e;color:#8ea3c7}
html.dark input[type=checkbox],html.dark input[type=radio]{background-color:#0d1a3a}
html.dark option{background-color:#112046;color:#e2e8f0}
html.dark hr{border-color:#243f78}
html.dark table{border-color:#243f78}
html.dark th,html.dark td{border-color:#243f78}
html.dark ::-webkit-scrollbar-track{background:#0d1a3a}
html.dark ::-webkit-scrollbar-thumb{background:#31508f;border-radius:8px}
html.dark a:not([class]){color:#7db8ee}
html.dark .recharts-cartesian-grid line{stroke:#243f78}
html.dark .recharts-text,html.dark .recharts-cartesian-axis-tick-value{fill:#94a3b8}
html.dark .recharts-default-tooltip{background-color:#112046!important;border-color:#243f78!important}
html.dark .recharts-legend-item-text{color:#cbd5e1!important}
html.dark img:not([src$=".svg"]):not(.no-dark-dim){filter:brightness(.92)}
html.dark .react-hot-toast,html.dark [role=status]{color-scheme:dark}
html.dark .fc,html.dark .rdp{color:#e2e8f0}
`.trim().split("\n");
out.push(...raw);
fs.writeFileSync("src/styles/dark.css", "/* GÉNÉRÉ par scripts/gen-dark.cjs — ne pas éditer à la main (npm run gen:dark) */\n" + out.join("\n") + "\n");
console.log(out.length, "règles");
