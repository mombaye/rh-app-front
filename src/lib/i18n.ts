/**
 * Choix de langue (Français par défaut / English).
 * Les textes de l'interface sont écrits en français ; en mode anglais, ils sont traduits à l'affichage
 * (dictionnaire src/i18n/en.json, généré par scripts/build-i18n.cjs). Un texte absent du dictionnaire reste en français.
 */
export type Lang = "fr" | "en";
const KEY = "erh-lang";

export function getLang(): Lang {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "fr"; } catch { return "fr"; }
}

export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* stockage indisponible */ }
  window.location.reload();
}

type Dict = { exact: Record<string, string>; tpl: [string, string][] };

const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"]);

const MONTHS: Record<string, string> = {
  janvier: "January", février: "February", mars: "March", avril: "April", mai: "May", juin: "June", juillet: "July",
  août: "August", septembre: "September", octobre: "October", novembre: "November", décembre: "December",
};
const DAYS: Record<string, string> = {
  lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday",
  "janv.": "Jan.", "févr.": "Feb.", "avr.": "Apr.", "juil.": "Jul.", "sept.": "Sep.", "oct.": "Oct.", "nov.": "Nov.", "déc.": "Dec.",
};
const WORDS = { ...MONTHS, ...DAYS };
const WORD_RE = new RegExp(`(?<![\\p{L}])(${Object.keys(WORDS).map(w => w.replace(/\./g, "\\.")).join("|")})(?![\\p{L}])`, "giu");

function cap(src: string, out: string) { return src[0] !== src[0].toLowerCase() ? out : out.toLowerCase(); }

export async function startTranslation() {
  document.documentElement.lang = "en";
  const dict: Dict = (await import("@/i18n/en.json")).default as unknown as Dict;
  const exact = new Map(Object.entries(dict.exact));
  const tpls = dict.tpl.map(([fr, en]) => {
    const parts = fr.split(/\{\d+\}/).map(p => p.replace(/\s+/g, " "));
    const re = new RegExp("^" + parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.*?)") + "$", "s");
    return { re, en };
  });

  const cache = new Map<string, string | null>();
  const translateCore = (core: string): string | null => {
    if (cache.has(core)) return cache.get(core)!;
    let out: string | null = exact.get(core) ?? null;
    if (out == null) {
      for (const t of tpls) {
        const m = t.re.exec(core);
        if (m) { out = t.en.replace(/\{(\d+)\}/g, (_, i) => translateCore(m[Number(i) + 1]?.trim() ?? "") ?? m[Number(i) + 1] ?? ""); break; }
      }
    }
    if (out == null && WORD_RE.test(core)) {
      WORD_RE.lastIndex = 0;
      out = core.replace(WORD_RE, (w) => cap(w, WORDS[w.toLowerCase()] ?? w));
    }
    WORD_RE.lastIndex = 0;
    if (cache.size > 20000) cache.clear();
    cache.set(core, out);
    return out;
  };

  const tr = (s: string): string | null => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (!m || !m[2]) return null;
    const out = translateCore(m[2].replace(/\s+/g, " "));
    return out == null ? null : m[1] + out + m[3];
  };

  const textNode = (n: Text) => {
    const p = n.parentElement;
    if (!p || SKIP.has(p.tagName) || p.closest("[translate=no],.notranslate")) return;
    const o = tr(n.data); if (o != null && o !== n.data) n.data = o;
  };
  const attrs = (el: Element) => {
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const o = tr(v); if (o != null && o !== v) el.setAttribute(a, o); } }
    if (el instanceof HTMLInputElement && ["button", "submit", "reset"].includes(el.type)) { const o = tr(el.value); if (o != null && o !== el.value) el.value = o; }
  };
  const walk = (root: Node) => {
    if (root.nodeType === 3) { textNode(root as Text); return; }
    if (root.nodeType !== 1) return;
    const el = root as Element;
    if (SKIP.has(el.tagName)) return;
    attrs(el);
    for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
  };

  const run = () => walk(document.body);
  run();
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") textNode(m.target as Text);
      else if (m.type === "attributes") attrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  // alert() / confirm() natifs
  const a = window.alert.bind(window), c = window.confirm.bind(window);
  window.alert = (m?: unknown) => a(typeof m === "string" ? tr(m) ?? m : m);
  window.confirm = (m?: string) => c(m ? tr(m) ?? m : m);
  document.title = tr(document.title) ?? document.title;
}
