// Animation de Noël : flocons qui tombent doucement sur toutes les pages, et une fine guirlande en haut.
// - Active du 1er décembre au 6 janvier.
// - Ne gêne jamais les clics (pointer-events: none) et passe sous les fenêtres modales.
// - Couleurs de la charte : flocons bleu Camusat en thème clair, blancs en thème sombre.
// - Coupée si l'utilisateur préfère moins d'animations (réglage du système), mise en pause quand l'onglet est caché.
// - Petit bouton ❄ en bas à droite pour la couper ou la remettre (choix mémorisé sur l'appareil).
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/useAuth";
import bonnet from "@/assets/images/bonnet-noel.png";

const KEY = "erh-noel-off";

export function isChristmasSeason(d = new Date()): boolean {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function initiallyOn(): boolean {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return saved !== "1";
  } catch { /* stockage indisponible */ }
  return !prefersReducedMotion();
}

type Flake = { x: number; y: number; r: number; vy: number; sway: number; phase: number; alpha: number };

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let w = 0, h = 0, raf = 0, last = performance.now();
    let flakes: Flake[] = [];
    const isDark = () => document.documentElement.classList.contains("dark");

    const make = (anywhere: boolean): Flake => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -10,
      r: 1.2 + Math.random() * 2.6,
      vy: 18 + Math.random() * 32,          // pixels par seconde : chute lente
      sway: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.45,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(70, Math.max(25, (w * h) / 22000)));
      flakes = Array.from({ length: count }, (_, i) => flakes[i] ?? make(true));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      const color = isDark() ? "255,255,255" : "0,60,113";   // blanc / bleu Camusat #003c71
      for (const f of flakes) {
        f.phase += dt;
        f.y += f.vy * dt;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y > h + 10) Object.assign(f, make(false));
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color},${isDark() ? f.alpha : f.alpha * 0.45})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 z-[35] pointer-events-none" />;
}

const BULBS = ["#d62828", "#f4b400", "#ffffff", "#1fa34a", "#4ea8ff"];

function Garland() {
  return (
    <div aria-hidden="true" className="erh-garland fixed top-0 inset-x-0 z-[35] h-2 pointer-events-none flex justify-around">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} style={{ background: BULBS[i % BULBS.length], color: BULBS[i % BULBS.length], animationDelay: `${(i % 7) * 0.35}s` }} />
      ))}
    </div>
  );
}

// ── Message de vœux (tous les pays) : une pancarte qui descend du haut, se balance, puis remonte ─────────
// Elle descend peu après l'arrivée sur la plateforme et juste après la connexion, reste ~9 s, remonte,
// puis repasse toutes les minutes, sur toutes les pages (connecté ou non).
// La croix la referme tout de suite ; le bouton ❄ coupe tout (neige, guirlande, pancarte).
const GREET_FIRST_MS = 1500;
const GREET_SHOW_MS = 9000;
const GREET_EVERY_MS = 60 * 1000;

function greeting(d = new Date()): { title: string; text: string } {
  const newYear = d.getMonth() === 0 || d.getDate() >= 27;
  const year = d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1;
  return newYear
    ? { title: `Bonne année ${year} !`, text: `CAMUSAT vous souhaite une excellente année ${year}, pleine de réussite.` }
    : { title: "Joyeux Noël !", text: `CAMUSAT vous souhaite de joyeuses fêtes de fin d'année.` };
}

function Greeting() {
  const [phase, setPhase] = useState<"hidden" | "down" | "up">("hidden");
  const { isAuthenticated } = useAuth();
  const hideTimer = useRef<number>();

  const show = () => {
    setPhase("down");
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setPhase("up"), GREET_SHOW_MS);
  };

  // À l'ouverture de la plateforme, puis toutes les minutes (si l'onglet est affiché)
  useEffect(() => {
    const first = window.setTimeout(show, GREET_FIRST_MS);
    const every = window.setInterval(() => { if (!document.hidden) show(); }, GREET_EVERY_MS);
    return () => { clearTimeout(first); clearInterval(every); window.clearTimeout(hideTimer.current); };
  }, []);

  // Et de nouveau juste après la connexion, à l'arrivée dans l'espace employé / manager / RH
  const wasAuthenticated = useRef(isAuthenticated);
  useEffect(() => {
    if (isAuthenticated && !wasAuthenticated.current) {
      const t = window.setTimeout(show, GREET_FIRST_MS);
      wasAuthenticated.current = true;
      return () => clearTimeout(t);
    }
    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated]);

  if (phase === "hidden") return null;
  const { title, text } = greeting();

  return (
    <div className="fixed top-0 inset-x-0 z-[45] flex justify-center pointer-events-none">
      <div
        className={`erh-greet ${phase === "down" ? "erh-greet-down" : "erh-greet-up"} pointer-events-auto`}
        onAnimationEnd={(e) => { if (e.animationName === "erh-greet-up") setPhase("hidden"); }}
        role="status"
      >
        {/* Les deux ficelles qui tiennent la pancarte */}
        <div className="flex justify-between px-10" aria-hidden="true">
          <span className="block w-px h-6 bg-[#c9a227]" />
          <span className="block w-px h-6 bg-[#c9a227]" />
        </div>
        <div className="relative bg-[#003c71] text-white rounded-2xl shadow-xl border-2 border-[#c9a227]
                        px-6 py-3 sm:px-8 sm:py-4 max-w-[92vw] sm:max-w-md text-center">
          <img src={bonnet} alt="" aria-hidden="true" draggable={false}
               className="absolute -top-6 -left-5 w-16 -rotate-[18deg] select-none pointer-events-none" />
          <button type="button" onClick={() => setPhase("up")} aria-label="Fermer le message"
                  className="absolute top-1.5 right-2 text-white/60 hover:text-white text-lg leading-none">×</button>
          <p className="text-lg sm:text-xl font-extrabold tracking-wide">🎄 {title}</p>
          <p className="mt-1 text-sm text-white/85 leading-snug">{text}</p>
        </div>
      </div>
    </div>
  );
}

export default function ChristmasSnow() {
  const [on, setOn] = useState(initiallyOn);
  if (!isChristmasSeason()) return null;

  const toggle = () => {
    const next = !on;
    setOn(next);
    try { localStorage.setItem(KEY, next ? "0" : "1"); } catch { /* stockage indisponible */ }
  };

  return (
    <>
      {on && <Snow />}
      {on && <Garland />}
      {on && <Greeting />}
      <button
        type="button"
        onClick={toggle}
        title={on ? "Couper l'animation de Noël" : "Remettre l'animation de Noël"}
        aria-label={on ? "Couper l'animation de Noël" : "Remettre l'animation de Noël"}
        aria-pressed={on}
        className={`fixed bottom-1.5 right-1.5 z-[45] w-6 h-6 rounded-full flex items-center justify-center text-xs leading-none
          shadow-sm border transition-opacity duration-200
          ${on ? "bg-[#003c71] text-white border-[#003c71] opacity-70 hover:opacity-100"
               : "bg-white text-[#003c71] border-slate-300 opacity-40 hover:opacity-90 dark:bg-slate-800 dark:text-white dark:border-slate-600"}`}
      >
        ❄
      </button>
    </>
  );
}
