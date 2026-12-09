import { useEffect, useState, useCallback, useRef } from "react";
import AppLayout from "@/layouts/AppLayout";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, FileText, Clock, TrendingUp,
  UserCheck, UserX, AlertTriangle, CheckCircle,
  RefreshCw, Calendar, Award,
  ArrowUp, ArrowDown, Minus, LogIn, LogOut, Star,
  ChevronDown, Download, X,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend,
} from "recharts";
import type {
  DailyStatsResponse, WeeklyStatsResponse, MonthlyStatsResponse, DailyRecord,
  ShiftDailyStatsResponse,
} from "@/types/attendance";
import type { Employee, ContractType } from "@/types/employee";
import type { BulletinMonthSummary } from "@/services/employeeService";
import { leaveRequestService } from "@/services/leaveService";
import type { LeaveSummary, LeaveRequest } from "@/types/leave";
import {
  getEmployees, getEmployeesByContractType, fetchBulletinsSummary,
} from "@/services/employeeService";
import DashboardAlertesBar from "@/components/dashboard/DashboardAlertesBar";
import DownloadAppButton from "@/components/common/DownloadAppButton";
import { onEmployeesSynced } from "@/utils/employeeSync";
import {
  getDailyStats, getWeeklyStats, getMonthlyStats, getShiftDailyStats,
} from "@/services/attendanceService";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);

const fmtMinutes = (min: number) => {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
};

const MONTH_NAMES = ["", "Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
const MONTH_FULL  = ["", "Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const PIE_COLORS  = ["#1e3a5f", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe"];

const todayStr = () => new Date().toISOString().split("T")[0];

const isoWeekFromDate = (d: Date) => {
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
};

const yearMonthStr        = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const firstDayOfYearMonth = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01`;

// ─── Types ───────────────────────────────────────────────────────────────────
type EmpFilter  = ContractType | "ALL";
type SectionKey = "employees" | "pointages" | "bulletins" | "conges";
interface MonthYear { month: number; year: number }

// ─── Helpers Top Présents ────────────────────────────────────────────────────
const ARRIVAL_CUTOFF  = 8 * 60;
const DEPARTURE_FLOOR = 17 * 60 + 30;

const timeToMinutes = (t?: string | null): number => {
  if (!t) return -1;
  const parts = t.split(":").map(Number);
  if (parts.length < 2 || parts.some(isNaN)) return -1;
  return parts[0] * 60 + parts[1];
};

const fmtTime = (t?: string | null): string => {
  if (!t) return "—";
  const parts = t.split(":");
  return `${parseInt(parts[0], 10)}h${parts[1]}`;
};

const presenceScore = (inTime?: string | null, outTime?: string | null): number => {
  const arrMin = timeToMinutes(inTime);
  const depMin = timeToMinutes(outTime);
  if (arrMin < 0 || depMin < 0) return 0;
  const arrScore = Math.max(0, Math.min(50, ((9 * 60) - arrMin) / 60 * 25));
  const depScore = Math.max(0, Math.min(50, (depMin - 17 * 60) / 60 * 25));
  return Math.round(arrScore + depScore);
};

const computeTopPresents = (records: DailyRecord[]): DailyRecord[] =>
  records
    .filter((r) => {
      if (r.status !== "ok") return false;
      const arrMin = timeToMinutes(r.in_time);
      const depMin = timeToMinutes(r.out_time);
      if (arrMin < 0 || depMin < 0) return false;
      return arrMin <= ARRIVAL_CUTOFF && depMin >= DEPARTURE_FLOOR;
    })
    .sort((a, b) => {
      const scoreDiff = presenceScore(b.in_time, b.out_time) - presenceScore(a.in_time, a.out_time);
      if (scoreDiff !== 0) return scoreDiff;
      return b.worked_minutes - a.worked_minutes;
    })
    .slice(0, 10);

// ─── Section Tabs ─────────────────────────────────────────────────────────────
const SECTION_TABS: { key: SectionKey; label: string; shortLabel: string; icon: any }[] = [
  { key: "employees", label: "Employés",            shortLabel: "Emp.",   icon: Users    },
  { key: "pointages", label: "Pointages",            shortLabel: "Point.", icon: Clock    },
  { key: "bulletins", label: "Bulletins de salaire", shortLabel: "Bull.",  icon: FileText },
  { key: "conges",    label: "Congés",               shortLabel: "Congés", icon: Calendar },
];

function SectionTabs({
  active, onChange,
}: {
  active: SectionKey;
  onChange: (s: SectionKey) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto">
      {SECTION_TABS.map(({ key, label, shortLabel, icon: Icon }) => {
        const isActive = key === active;
        return (
          <button
            key={key}
            onClick={() => onChange(key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all
              ${isActive
                ? "bg-camublue-900 text-white shadow-sm"
                : "text-slate-500 hover:text-camublue-900 hover:bg-slate-100"
              }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Month Picker ─────────────────────────────────────────────────────────────
function MonthPicker({ value, onChange }: { value: MonthYear; onChange: (m: MonthYear) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const now = new Date();
  const months: MonthYear[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { month: d.getMonth() + 1, year: d.getFullYear() };
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition shadow-sm"
      >
        <Calendar className="h-4 w-4 text-camublue-900" />
        <span className="hidden sm:inline">{MONTH_FULL[value.month]}</span>
        <span className="sm:hidden">{MONTH_NAMES[value.month]}</span>
        <span>{value.year}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-50 max-h-72 overflow-y-auto"
          >
            {months.map((m) => {
              const active = m.month === value.month && m.year === value.year;
              return (
                <button
                  key={`${m.year}-${m.month}`}
                  onClick={() => { onChange(m); setOpen(false); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors
                    ${active ? "bg-camublue-900 text-white font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                >
                  <span>{MONTH_FULL[m.month]}</span>
                  <span className={active ? "text-blue-200" : "text-slate-400"}>{m.year}</span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Date Range Picker ────────────────────────────────────────────────────────
function DateRangePicker({
  draft, onDraftChange, onApply,
}: {
  draft: { start: string; end: string };
  onDraftChange: (v: { start: string; end: string }) => void;
  onApply: () => void;
}) {
  const maxDate = new Date().toISOString().split("T")[0];
  return (
    <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-sm">
      <input
        type="date"
        value={draft.start}
        max={draft.end}
        onChange={(e) => onDraftChange({ ...draft, start: e.target.value })}
        className="text-sm font-medium text-slate-700 bg-transparent outline-none cursor-pointer w-28 sm:w-32"
      />
      <span className="text-slate-400 text-xs font-medium">→</span>
      <input
        type="date"
        value={draft.end}
        min={draft.start}
        max={maxDate}
        onChange={(e) => onDraftChange({ ...draft, end: e.target.value })}
        className="text-sm font-medium text-slate-700 bg-transparent outline-none cursor-pointer w-28 sm:w-32"
      />
      <button
        onClick={onApply}
        className="ml-1 px-3 py-1 rounded-lg bg-camublue-900 text-white text-xs font-semibold hover:bg-camublue-800 transition shadow-sm whitespace-nowrap"
      >
        Appliquer
      </button>
    </div>
  );
}

// ─── Export Modal ─────────────────────────────────────────────────────────────
type ExportSection = "employes" | "pointages_jour" | "pointages_semaine" | "pointages_mois" | "bulletins";

function ExportModal({
  open, onClose, rangeLabel,
  employees, daily, weekly, monthly, bulletins,
}: {
  open: boolean; onClose: () => void; rangeLabel: string;
  employees: Employee[];
  daily: DailyStatsResponse | null;
  weekly: WeeklyStatsResponse | null;
  monthly: MonthlyStatsResponse | null;
  bulletins: BulletinMonthSummary[];
}) {
  const [selected, setSelected] = useState<Set<ExportSection>>(
    new Set(["employes", "pointages_jour", "pointages_semaine", "pointages_mois", "bulletins"])
  );

  const toggleSection = (s: ExportSection) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  };

  const toggleAll = () => {
    const availableKeys = SECTION_DEFS.filter((s) => s.available).map((s) => s.key);
    const allSelected = availableKeys.every((k) => selected.has(k));
    setSelected(allSelected ? new Set() : new Set(availableKeys));
  };

  const addSheetWithWidths = (wb: XLSX.WorkBook, rows: Record<string, any>[], sheetName: string) => {
    if (!rows.length) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const keys = Object.keys(rows[0]);
    ws["!cols"] = keys.map((k) => ({
      wch: Math.max(k.length, ...rows.map((r) => String(r[k] ?? "").length)) + 3,
    }));
    (ws as any)["!freeze"] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  };

  const handleExport = () => {
    const wb = XLSX.utils.book_new();

    if (selected.has("employes")) {
      const rows = employees.map((e) => ({
        Matricule:       e.matricule ?? "",
        "Nom complet":   `${e.prenom ?? ""} ${e.nom ?? ""}`.trim(),
        Statut:          e.status === "ACTIVE" ? "Actif" : e.status === "EXITED" ? "Sorti" : e.status ?? "",
        "Type contrat":  e.type_contrat ?? "",
        Département:     (e as any).departement ?? (e as any).service ?? "",
        Genre:           e.sexe === "H" ? "Homme" : e.sexe === "F" ? "Femme" : "",
        "Date embauche": e.date_embauche ? new Date(e.date_embauche).toLocaleDateString("fr-FR") : "",
      }));
      addSheetWithWidths(wb, rows, "Employés");
    }

    if (selected.has("pointages_jour") && daily) {
      const rows = (daily.records ?? []).map((r) => ({
        "Nom complet":    r.full_name,
        Département:      r.department ?? "",
        Date:             r.work_date,
        Statut:           r.status,
        Entrée:           r.in_time ?? "—",
        Sortie:           r.out_time ?? "—",
        "H travaillées":  r.worked_minutes ? `${Math.floor(r.worked_minutes / 60)}h${String(r.worked_minutes % 60).padStart(2, "0")}` : "—",
        "H attendues":    r.expected_minutes ? `${Math.floor(r.expected_minutes / 60)}h${String(r.expected_minutes % 60).padStart(2, "0")}` : "—",
        "Retard (min)":   r.late_minutes ?? 0,
        "En retard":      r.is_late ? "Oui" : "Non",
      }));
      addSheetWithWidths(wb, rows, "Pointages Jour");
    }

    if (selected.has("pointages_semaine") && weekly) {
      const rows = (weekly.by_day ?? []).map((d) => ({
        Date:             d.date,
        Jour:             d.weekday_label,
        Présents:         d.ok_count,
        Absents:          d.absent_count,
        Incomplets:       d.incomplete_count,
        "En retard":      d.late_count,
        "H travaillées":  Math.round(d.worked_minutes / 60),
        "H attendues":    Math.round(d.expected_minutes / 60),
      }));
      addSheetWithWidths(wb, rows, "Pointages Semaine");
    }

    if (selected.has("pointages_mois") && monthly) {
      const rows = (monthly.by_week ?? []).map((w) => ({
        Semaine:          w.week,
        "H travaillées":  Math.round(w.worked_minutes / 60),
        "H attendues":    Math.round(w.expected_minutes / 60),
        "Nb retards":     w.late_count,
      }));
      addSheetWithWidths(wb, rows, "Pointages Mois");
    }

    if (selected.has("bulletins") && bulletins.length > 0) {
      const rows = bulletins.map((b) => ({
        Année:          b.year,
        Mois:           MONTH_FULL[b.month],
        Générés:        b.total,
        Envoyés:        b.sent,
        "Non envoyés":  Math.max(0, (b.total ?? 0) - (b.sent ?? 0)),
        "Taux envoi":   b.total ? `${Math.round((b.sent / b.total) * 100)}%` : "—",
      }));
      addSheetWithWidths(wb, rows, "Bulletins");
    }

    if (wb.SheetNames.length === 0) return;
    XLSX.writeFile(wb, `dashboard_rh_${rangeLabel.replace(/\//g, "-").replace(/ /g, "_")}.xlsx`);
    onClose();
  };

  const SECTION_DEFS: {
    key: ExportSection;
    label: string;
    sub: string;
    icon: React.ReactNode;
    badge: string;
    badgeColor: string;
    available: boolean;
  }[] = [
    {
      key: "employes",
      label: "Employés",
      sub: "Matricule · Statut · Contrat · Genre",
      icon: <Users className="h-4 w-4" />,
      badge: employees.length > 0 ? `${employees.length} lignes` : "Vide",
      badgeColor: "bg-blue-50 text-blue-700",
      available: employees.length > 0,
    },
    {
      key: "pointages_jour",
      label: "Pointages du jour",
      sub: "Entrée · Sortie · Retard · Statut",
      icon: <Clock className="h-4 w-4" />,
      badge: daily ? `${(daily.records ?? []).length} lignes` : "Vide",
      badgeColor: "bg-emerald-50 text-emerald-700",
      available: !!daily && (daily.records ?? []).length > 0,
    },
    {
      key: "pointages_semaine",
      label: "Présence — Semaine",
      sub: "Présents · Absents · Retards par jour",
      icon: <Calendar className="h-4 w-4" />,
      badge: weekly ? `${(weekly.by_day ?? []).length} jours` : "Vide",
      badgeColor: "bg-violet-50 text-violet-700",
      available: !!weekly && (weekly.by_day ?? []).length > 0,
    },
    {
      key: "pointages_mois",
      label: "Heures — Mois",
      sub: "Heures travaillées vs attendues / semaine",
      icon: <TrendingUp className="h-4 w-4" />,
      badge: monthly ? `${(monthly.by_week ?? []).length} semaines` : "Vide",
      badgeColor: "bg-amber-50 text-amber-700",
      available: !!monthly && (monthly.by_week ?? []).length > 0,
    },
    {
      key: "bulletins",
      label: "Bulletins de salaire",
      sub: "Générés · Envoyés par mois",
      icon: <FileText className="h-4 w-4" />,
      badge: bulletins.length > 0 ? `${bulletins.length} mois` : "Vide",
      badgeColor: "bg-rose-50 text-rose-700",
      available: bulletins.length > 0,
    },
  ];

  const availableCount = SECTION_DEFS.filter((s) => s.available).length;
  const selectedCount  = SECTION_DEFS.filter((s) => s.available && selected.has(s.key)).length;
  const allSelected    = availableCount > 0 && selectedCount === availableCount;

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.97 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md overflow-hidden max-h-[calc(100vh-2rem)] flex flex-col"
      >
        {/* ── Header ── */}
        <div className="bg-gradient-to-r from-camublue-900 to-blue-700 px-5 py-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Download className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white leading-tight">Exporter les données</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Calendar className="h-3 w-3 text-blue-200" />
                <span className="text-[11px] text-blue-200 font-medium">{rangeLabel}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition text-white mt-0.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="p-5 overflow-y-auto flex-1">
          {/* Select all row */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">
              Sélectionner les feuilles à inclure
            </span>
            <button
              onClick={toggleAll}
              className="text-[11px] font-semibold text-camublue-900 hover:underline transition"
            >
              {allSelected ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
          </div>

          <div className="space-y-2">
            {SECTION_DEFS.map(({ key, label, sub, icon, badge, badgeColor, available }) => {
              const isOn = selected.has(key) && available;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!available}
                  onClick={() => available && toggleSection(key)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left transition-all
                    ${!available ? "opacity-40 cursor-not-allowed bg-slate-50 border-slate-100" : ""}
                    ${available && isOn
                      ? "border-camublue-900 bg-camublue-900/5 shadow-sm"
                      : available
                        ? "border-slate-200 bg-white hover:border-camublue-900/40 hover:bg-slate-50"
                        : ""
                    }`}
                >
                  {/* Icon */}
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors
                    ${isOn ? "bg-camublue-900 text-white" : "bg-slate-100 text-slate-500"}`}>
                    {icon}
                  </div>

                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold leading-tight ${isOn ? "text-camublue-900" : "text-slate-700"}`}>
                        {label}
                      </span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${badgeColor}`}>
                        {badge}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{sub}</p>
                  </div>

                  {/* Checkbox custom */}
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all
                    ${isOn
                      ? "bg-camublue-900 border-camublue-900"
                      : "bg-white border-slate-300"
                    }`}>
                    {isOn && (
                      <svg viewBox="0 0 12 10" fill="none" className="w-3 h-3">
                        <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="px-5 pb-5 flex flex-wrap items-center gap-2.5">
          {/* Counter */}
          <div className="flex-1">
            <span className="text-[11px] text-slate-400">
              {selectedCount > 0
                ? <><span className="font-bold text-camublue-900">{selectedCount}</span> feuille{selectedCount > 1 ? "s" : ""} sélectionnée{selectedCount > 1 ? "s" : ""}</>
                : "Aucune sélection"
              }
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            Annuler
          </button>
          <button
            onClick={handleExport}
            disabled={selectedCount === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-camublue-900 text-white text-xs font-bold hover:bg-blue-800 transition disabled:opacity-40 shadow-sm disabled:shadow-none"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter XLSX
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Employee filter ──────────────────────────────────────────────────────────
function EmpFilterToggle({ filter, onChange }: { filter: EmpFilter; onChange: (f: EmpFilter) => void }) {
  const opts = [
    { value: "ALL",     label: "Tous"    },
    { value: "CDI",     label: "CDI"     },
    { value: "CDD",     label: "CDD"     },
    { value: "STAGE",   label: "Stage"   },
    { value: "INTERIM", label: "Intérim" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1">
      {opts.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value as EmpFilter)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all
            ${filter === opt.value
              ? "bg-camublue-900 text-white border-camublue-900 shadow-sm"
              : "bg-white text-slate-600 border-slate-200 hover:border-camublue-900 hover:text-camublue-900"
            }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KPICard({
  icon: Icon, label, value, sub, delta, deltaLabel,
  color = "blue", delay = 0, loading = false,
}: {
  icon: any; label: string; value: string | number; sub?: string;
  delta?: number; deltaLabel?: string;
  color?: "blue" | "green" | "amber" | "red" | "purple" | "slate";
  delay?: number; loading?: boolean;
}) {
  const palette = {
    blue:   { bg: "bg-camublue-900/10", icon: "text-camublue-900", val: "text-camublue-900" },
    green:  { bg: "bg-emerald-50",      icon: "text-emerald-600",  val: "text-emerald-700"  },
    amber:  { bg: "bg-amber-50",        icon: "text-amber-500",    val: "text-amber-700"    },
    red:    { bg: "bg-red-50",          icon: "text-red-500",      val: "text-red-700"      },
    purple: { bg: "bg-purple-50",       icon: "text-purple-600",   val: "text-purple-700"   },
    slate:  { bg: "bg-slate-100",       icon: "text-slate-500",    val: "text-slate-700"    },
  };
  const c = palette[color];
  const isUp   = delta !== undefined && delta > 0;
  const isDown = delta !== undefined && delta < 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: "easeOut" }}
      className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={`h-4 w-4 ${c.icon}`} />
        </div>
        {delta !== undefined && (
          <span className={`flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-lg
            ${isUp ? "bg-emerald-50 text-emerald-700" : isDown ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"}`}>
            {isUp ? <ArrowUp className="h-2.5 w-2.5" /> : isDown ? <ArrowDown className="h-2.5 w-2.5" /> : <Minus className="h-2.5 w-2.5" />}
            {deltaLabel ?? Math.abs(delta)}
          </span>
        )}
      </div>
      {loading ? (
        <div className="space-y-2">
          <div className="h-7 w-16 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-3.5 w-24 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <>
          <div className={`text-2xl font-bold ${c.val} leading-none mb-1`}>{value}</div>
          <div className="text-xs font-semibold text-slate-600 leading-snug">{label}</div>
          {sub && <div className="text-[11px] text-slate-400 mt-0.5">{sub}</div>}
        </>
      )}
    </motion.div>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children, delay = 0, action }: {
  title: string; icon: any; children: React.ReactNode; delay?: number; action?: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }} className="space-y-4"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-camublue-900 flex items-center justify-center shadow-sm shrink-0">
            <Icon className="h-4 w-4 text-white" />
          </div>
          <h2 className="text-base font-bold text-slate-800">{title}</h2>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </motion.section>
  );
}

// ─── Chart card ───────────────────────────────────────────────────────────────
function ChartCard({ title, sub, children, loading, minH = 220 }: {
  title: string; sub?: string; children: React.ReactNode; loading?: boolean; minH?: number;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm h-full">
      <div className="mb-3">
        <p className="text-sm font-bold text-slate-700">{title}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {loading
        ? <div className="animate-pulse bg-slate-100 rounded-xl" style={{ height: minH }} />
        : <div style={{ minHeight: minH }}>{children}</div>
      }
    </div>
  );
}

// ─── Custom tooltip ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-100 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-1.5 mt-0.5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color || p.fill }} />
          <span className="text-slate-500">{p.name}:</span>
          <span className="font-bold text-slate-700">{fmt(p.value)}{p.unit ?? ""}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Progress bar ─────────────────────────────────────────────────────────────
function ProgressBar({ value, max, color = "#1e3a5f", label, valueLabel }: {
  value: number; max: number; color?: string; label: string; valueLabel: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600 font-medium">{label}</span>
        <span className="font-bold text-slate-700">{valueLabel}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }} animate={{ width: `${pct}%` }}
          transition={{ delay: 0.4, duration: 0.7, ease: "easeOut" }}
          className="h-full rounded-full" style={{ background: color }}
        />
      </div>
    </div>
  );
}

// ─── Skeleton grid ────────────────────────────────────────────────────────────
function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-slate-100 p-4 h-24 animate-pulse">
          <div className="w-8 h-8 rounded-xl bg-slate-100 mb-3" />
          <div className="w-16 h-5 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}

// ─── Top Absents list ─────────────────────────────────────────────────────────
function TopAbsentList({ items }: {
  items: { full_name: string; department?: string | null; count: number }[];
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 gap-2 text-center">
        <CheckCircle className="h-8 w-8 text-emerald-200" />
        <p className="text-xs text-slate-400">Aucune absence cette semaine 🎉</p>
      </div>
    );
  }
  const maxCount = items[0]?.count ?? 1;
  return (
    <div className="space-y-0.5 mt-1">
      {items.map((row, i) => {
        const pct      = maxCount > 0 ? (row.count / maxCount) * 100 : 0;
        const isTop3   = i < 3;
        const rankCls  = isTop3 ? "bg-red-100 text-red-700"  : "bg-slate-100 text-slate-500";
        const badgeCls = isTop3 ? "bg-red-50 text-red-600"   : "bg-slate-100 text-slate-600";
        const barColor = isTop3 ? "#ef4444"                  : "#fca5a5";
        return (
          <div key={i} className="flex items-center gap-2.5 py-1.5 border-b border-slate-50 last:border-0">
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${rankCls}`}>
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <p className="text-xs font-semibold text-slate-700 truncate">{row.full_name}</p>
                <span className={`shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded-lg ${badgeCls}`}>
                  {row.count}j
                </span>
              </div>
              {row.department && (
                <div className="flex items-center gap-1.5">
                  <p className="text-[10px] text-slate-400 truncate w-16 shrink-0">{row.department}</p>
                  <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, background: barColor }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Top Présents list ────────────────────────────────────────────────────────
function TopPresentList({ records }: { records: DailyRecord[] }) {
  const MEDALS    = ["🥇", "🥈", "🥉"];
  const qualified = computeTopPresents(records);
  const scoreMax  = 100;

  if (qualified.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 gap-3 text-center px-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center">
          <Award className="h-6 w-6 text-amber-300" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-600">Aucun résultat aujourd'hui</p>
          <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
            Critères : arrivée{" "}
            <span className="font-bold text-blue-500">≤ 08h00</span>
            {" "}et départ{" "}
            <span className="font-bold text-violet-500">≥ 17h30</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1 mt-1">
      {qualified.map((row, i) => {
        const isTop3  = i < 3;
        const score   = presenceScore(row.in_time, row.out_time);
        const arrMin  = timeToMinutes(row.in_time);
        const depMin  = timeToMinutes(row.out_time);
        const earlyIn = arrMin >= 0 && arrMin <= ARRIVAL_CUTOFF;
        const lateOut = depMin >= 0 && depMin >= DEPARTURE_FLOOR;

        return (
          <motion.div
            key={row.employee_id}
            initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.045, duration: 0.25 }}
            className={`rounded-xl p-2 border transition-all
              ${isTop3
                ? "bg-gradient-to-r from-emerald-50/80 to-white border-emerald-100"
                : "bg-white border-slate-50 hover:border-slate-100"
              }`}
          >
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0
                ${isTop3 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                {i < 3 ? MEDALS[i] : i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-semibold text-slate-700 truncate">{row.full_name}</p>
                  <span className={`shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded-lg
                    ${isTop3 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {fmtMinutes(row.worked_minutes)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  {row.department && (
                    <span className="text-[10px] text-slate-400 truncate max-w-[56px]">{row.department}</span>
                  )}
                  <span className={`flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md
                    ${earlyIn ? "bg-blue-50 text-blue-600" : "bg-slate-50 text-slate-400"}`}>
                    <LogIn className="h-2.5 w-2.5" />{fmtTime(row.in_time)}
                  </span>
                  <span className={`flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md
                    ${lateOut ? "bg-violet-50 text-violet-600" : "bg-slate-50 text-slate-400"}`}>
                    <LogOut className="h-2.5 w-2.5" />{fmtTime(row.out_time)}
                  </span>
                  {isTop3 && (
                    <span className="ml-auto flex items-center gap-0.5 text-[10px] font-bold text-amber-600">
                      <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />{score}pts
                    </span>
                  )}
                </div>
                <div className="mt-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, (score / scoreMax) * 100)}%` }}
                    transition={{ delay: 0.3 + i * 0.045, duration: 0.6, ease: "easeOut" }}
                    className={`h-full rounded-full ${isTop3 ? "bg-emerald-400" : "bg-slate-300"}`}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        );
      })}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3 justify-center">
        {[
          { icon: <LogIn  className="h-2.5 w-2.5 text-blue-500"                 />, label: "Arrivée ≤ 08h00"   },
          { icon: <LogOut className="h-2.5 w-2.5 text-violet-500"               />, label: "Départ ≥ 17h30"    },
          { icon: <Star   className="h-2.5 w-2.5 text-amber-400 fill-amber-400" />, label: "Score ponctualité" },
        ].map((leg) => (
          <div key={leg.label} className="flex items-center gap-1 text-[9px] text-slate-400">
            {leg.icon}<span>{leg.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Section Congés ───────────────────────────────────────────────────────────
const LEAVE_PIE_COLORS: Record<string, string> = {
  APPROVED:        "#22c55e",
  PENDING:         "#f59e0b",
  PENDING_SECOND:  "#f59e0b",
  REJECTED:        "#ef4444",
  CANCELLED:       "#94a3b8",
  REVOKED:         "#8b5cf6",
};
const LEAVE_STATUS_LABELS: Record<string, string> = {
  APPROVED:        "Approuvés",
  PENDING:         "En attente",
  PENDING_SECOND:  "Attente 2e valid.",
  REJECTED:        "Refusés",
  CANCELLED:       "Annulés",
  REVOKED:         "Révoqués",
};

function CongesSection({
  monthLabel, summary, requests, loading,
}: {
  monthLabel: string;
  summary:   LeaveSummary | null;
  requests:  LeaveRequest[];
  loading:   boolean;
}) {
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);

  // Unique leave types present in the dataset
  const leaveTypes = Array.from(
    new Map(requests.map((r) => [r.leave_type?.id, r.leave_type]).filter(([id]) => id != null)).values()
  ) as LeaveRequest["leave_type"][];

  // Apply leave type filter
  const filtered = selectedTypeId == null
    ? requests
    : requests.filter((r) => r.leave_type?.id === selectedTypeId);

  // Build pie data from the period-filtered requests
  const statusCounts: Record<string, number> = {};
  filtered.forEach((r) => {
    const key = r.status === "PENDING_SECOND" ? "PENDING" : r.status;
    statusCounts[key] = (statusCounts[key] ?? 0) + 1;
  });
  const pieData = Object.entries(statusCounts)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({
      name:  LEAVE_STATUS_LABELS[k] ?? k,
      value: v,
      fill:  LEAVE_PIE_COLORS[k] ?? "#94a3b8",
    }));

  // Pending requests to show in list (top 5)
  const pendingList = filtered
    .filter((r) => r.status === "PENDING" || r.status === "PENDING_SECOND")
    .slice(0, 5);

  // Leave types distribution (always from all requests, not filtered)
  const typeMap: Record<string, number> = {};
  requests.forEach((r) => {
    const label = r.leave_type?.label ?? "Autre";
    typeMap[label] = (typeMap[label] ?? 0) + 1;
  });
  const typeData = Object.entries(typeMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({ name, value }));

  const totalPeriod    = filtered.length;
  const approvedPeriod = filtered.filter((r) => r.status === "APPROVED").length;
  const pendingPeriod  = filtered.filter((r) => r.status === "PENDING" || r.status === "PENDING_SECOND").length;
  const rejectedPeriod = filtered.filter((r) => r.status === "REJECTED").length;
  const approvedDays   = filtered
    .filter((r) => r.status === "APPROVED")
    .reduce((s, r) => s + parseFloat(r.days || "0"), 0);

  const fmtVal = (n: number) => loading ? "…" : String(n);

  return (
    <Section title="Congés" icon={Calendar} delay={0.05}
      action={<span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg font-medium">{monthLabel}</span>}
    >
      {/* ── Filtre par type de congé ── */}
      {!loading && leaveTypes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedTypeId(null)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all border ${
              selectedTypeId == null
                ? "bg-camublue-900 text-white border-camublue-900 shadow-sm"
                : "bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            Tous les types
          </button>
          {leaveTypes.map((lt) => (
            <button
              key={lt.id}
              onClick={() => setSelectedTypeId(lt.id === selectedTypeId ? null : lt.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all border ${
                selectedTypeId === lt.id
                  ? "bg-camublue-900 text-white border-camublue-900 shadow-sm"
                  : "bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              {lt.label}
            </button>
          ))}
        </div>
      )}
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <KPICard icon={Calendar}    label="Demandes"       value={fmtVal(totalPeriod)}    sub="Sur la période"  color="blue"  delay={0.08} loading={loading} />
        <KPICard icon={CheckCircle} label="Approuvés"      value={fmtVal(approvedPeriod)} sub={`${approvedDays.toFixed(1)} jours`} color="green" delay={0.12} loading={loading} />
        <KPICard icon={Clock}       label="En attente"     value={fmtVal(pendingPeriod)}  sub="À traiter"       color="amber" delay={0.16} loading={loading} />
        <KPICard icon={UserX}       label="Refusés"        value={fmtVal(rejectedPeriod)} sub="Sur la période"  color="red"   delay={0.20} loading={loading} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Pie — répartition statuts */}
        <ChartCard title="Répartition par statut" sub="Sur la période" loading={loading} minH={220}>
          {pieData.length === 0
            ? <p className="text-xs text-slate-400 text-center pt-16">Aucune demande sur la période</p>
            : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                    innerRadius={55} outerRadius={85} paddingAngle={3}
                  >
                    {pieData.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number, n: string) => [v, n]} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            )
          }
        </ChartCard>

        {/* Bar — types de congés */}
        <ChartCard title="Types de congés" sub="Sur la période" loading={loading} minH={220}>
          {typeData.length === 0
            ? <p className="text-xs text-slate-400 text-center pt-16">Aucune donnée</p>
            : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={typeData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="value" name="Demandes" fill="#2563eb" radius={[0, 4, 4, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            )
          }
        </ChartCard>

        {/* List — demandes en attente */}
        <ChartCard title="En attente de validation" sub={`${pendingPeriod} demande(s)`} loading={loading} minH={220}>
          {pendingList.length === 0
            ? (
              <div className="flex flex-col items-center justify-center h-full py-10 gap-2">
                <CheckCircle className="h-8 w-8 text-green-400" />
                <p className="text-xs text-slate-400 text-center">Aucune demande en attente</p>
              </div>
            )
            : (
              <ul className="divide-y divide-slate-100">
                {pendingList.map((r) => (
                  <li key={r.id} className="py-2 flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                      <Clock className="h-3.5 w-3.5 text-amber-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-700 truncate">{r.employee?.full_name ?? "—"}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {r.leave_type?.label} · {r.start_date} → {r.end_date}
                      </p>
                    </div>
                    <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                      {r.days}j
                    </span>
                  </li>
                ))}
              </ul>
            )
          }
        </ChartCard>
      </div>

      {/* Global summary strip (from /stats/summary/ — all-time) */}
      {summary && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[
            { label: "Total global",  value: summary.total,              color: "text-slate-700" },
            { label: "Approuvés",     value: summary.approved,           color: "text-green-600" },
            { label: "En attente",    value: summary.pending,            color: "text-amber-600" },
            { label: "Refusés",       value: summary.rejected,           color: "text-red-600"   },
            { label: "Annulés",       value: summary.cancelled,          color: "text-slate-400" },
            { label: "Jours approv.", value: Math.round(summary.total_days_approved), color: "text-blue-600" },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border border-slate-100 p-3 text-center shadow-sm">
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{s.label}</p>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const now = new Date();
  const defaultStart = firstDayOfYearMonth(now.getFullYear(), now.getMonth() + 1);
  const defaultEnd   = todayStr();

  const [activeSection,  setActiveSection]  = useState<SectionKey>("employees");
  const [empFilter,      setEmpFilter]      = useState<EmpFilter>("ALL");
  const [selectedMonth,  setSelectedMonth]  = useState<MonthYear>({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [dateStart,      setDateStart]      = useState(defaultStart);
  const [dateEnd,        setDateEnd]        = useState(defaultEnd);
  const [draft,          setDraft]          = useState({ start: defaultStart, end: defaultEnd });
  const [refreshing,     setRefreshing]     = useState(false);
  const [showExport,     setShowExport]     = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [daily,      setDaily]      = useState<DailyStatsResponse | null>(null);
  const [shiftDaily, setShiftDaily] = useState<ShiftDailyStatsResponse | null>(null);
  const [weekly,     setWeekly]     = useState<WeeklyStatsResponse | null>(null);
  const [monthly,    setMonthly]    = useState<MonthlyStatsResponse | null>(null);
  const [bulletins, setBulletins] = useState<BulletinMonthSummary[]>([]);
  const [leaveSummary,  setLeaveSummary]  = useState<LeaveSummary | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [loadEmp,        setLoadEmp]        = useState(true);
  const [loadDaily,      setLoadDaily]      = useState(true);
  const [loadShiftDaily, setLoadShiftDaily] = useState(true);
  const [loadWeekly,     setLoadWeekly]     = useState(true);
  const [loadMonthly,    setLoadMonthly]    = useState(true);
  const [loadBulletin,   setLoadBulletin]   = useState(true);
  const [loadLeave,      setLoadLeave]      = useState(true);

  const fetchEmployees = useCallback(async (filter: EmpFilter) => {
    setLoadEmp(true);
    try {
      const data = filter === "ALL"
        ? await getEmployees({ status: "ALL" })
        : await getEmployeesByContractType(filter as ContractType, "ALL");
      setEmployees(data);
    } catch (e) { console.error(e); }
    finally { setLoadEmp(false); }
  }, []);

  const fetchAttendance = useCallback(async (start: string, end: string) => {
    // daily et weekly utilisent toujours la date/semaine du JOUR (comme les pages Pointages)
    const today   = todayStr();
    const weekStr = isoWeekFromDate(new Date());   // semaine courante réelle
    const ymStr   = start.slice(0, 7);             // mois sélectionné pour les stats mensuelles

    setLoadDaily(true); setLoadShiftDaily(true); setLoadWeekly(true); setLoadMonthly(true); setLoadBulletin(true); setLoadLeave(true);
    await Promise.allSettled([
      getDailyStats(today)               .then(setDaily)      .finally(() => setLoadDaily(false)),
      getShiftDailyStats({ date: today }).then(setShiftDaily) .finally(() => setLoadShiftDaily(false)),
      getWeeklyStats(weekStr)            .then(setWeekly)     .finally(() => setLoadWeekly(false)),
      getMonthlyStats(ymStr)             .then(setMonthly)    .finally(() => setLoadMonthly(false)),
      fetchBulletinsSummary({ start, end })
        .then(setBulletins).finally(() => setLoadBulletin(false)),
      leaveRequestService.getSummary()
        .then(setLeaveSummary).catch(() => {}),
      leaveRequestService.getAll({ start_date: start, end_date: end })
        .then(setLeaveRequests).catch(() => {}).finally(() => setLoadLeave(false)),
    ]);
  }, []);

  useEffect(() => {
    fetchEmployees(empFilter);
    fetchAttendance(dateStart, dateEnd);
  }, []);
  useEffect(() => { fetchAttendance(dateStart, dateEnd); }, [dateStart, dateEnd]);
  useEffect(() => { fetchEmployees(empFilter); }, [empFilter]);

  useEffect(() => {
    return onEmployeesSynced(() => { fetchEmployees(empFilter); });
  }, [fetchEmployees, empFilter]);

  const handleMonthChange = (m: MonthYear) => {
    setSelectedMonth(m);
    const firstDay = firstDayOfYearMonth(m.year, m.month);
    const lastDay  = `${m.year}-${String(m.month).padStart(2, "0")}-${new Date(m.year, m.month, 0).getDate()}`;
    const isCurrent = m.month === now.getMonth() + 1 && m.year === now.getFullYear();
    const end = isCurrent ? todayStr() : lastDay;
    setDraft({ start: firstDay, end });
    setDateStart(firstDay);
    setDateEnd(end);
  };

  const handleApplyRange = () => {
    if (draft.start && draft.end) {
      setDateStart(draft.start);
      setDateEnd(draft.end);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([fetchEmployees(empFilter), fetchAttendance(dateStart, dateEnd)]);
    setRefreshing(false);
  };

  // ── Derived: Employees ──────────────────────────────────────────────────────
  const total    = employees.length;
  const actifs   = employees.filter((e) => e.status === "ACTIVE").length;
  const sortis   = employees.filter((e) => e.status === "EXITED").length;
  const hommes   = employees.filter((e) => e.status === "ACTIVE" && e.sexe === "H").length;
  const femmes   = employees.filter((e) => e.status === "ACTIVE" && e.sexe === "F").length;
  const nouveaux = employees.filter(
    (e) => e.status === "ACTIVE" &&
      (e.date_embauche ?? "") >= dateStart &&
      (e.date_embauche ?? "") <= dateEnd
  ).length;

  const contratMap: Record<string, number> = {};
  employees.filter((e) => e.status === "ACTIVE").forEach((e) => {
    const k = e.type_contrat ?? "Autre"; contratMap[k] = (contratMap[k] ?? 0) + 1;
  });
  const contratData = Object.entries(contratMap).map(([name, value]) => ({ name, value }));

  const projetMap: Record<string, number> = {};
  employees.filter((e) => e.status === "ACTIVE").forEach((e) => {
    const k = e.projet || "Non assigné"; projetMap[k] = (projetMap[k] ?? 0) + 1;
  });
  const projetData = Object.entries(projetMap).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([name, value]) => ({ name, value }));

  const sexeData = [
    { name: "Hommes", value: hommes },
    { name: "Femmes", value: femmes },
  ].filter((d) => d.value > 0);

  // ── Derived: Daily ──────────────────────────────────────────────────────────
  const kpis          = daily?.kpis;
  const present       = kpis?.present    ?? 0;
  const absent        = kpis?.absent     ?? 0;
  const incomplete    = kpis?.incomplete ?? 0;
  const late          = kpis?.late       ?? 0;
  const totalPointing = present + absent + incomplete;
  const tauxPresence  = totalPointing > 0 ? Math.round((present / totalPointing) * 100) : 0;

  const attendanceDonut = [
    { name: "Absents",    value: absent,     fill: "#ef4444" },
    { name: "Incomplets", value: incomplete, fill: "#f59e0b" },
    { name: "En retard",  value: late,       fill: "#8b5cf6" },
  ].filter((d) => d.value > 0);

  const dailyRecords = daily?.records ?? [];

  // ── Derived: Shift Daily ─────────────────────────────────────────────────────
  const shiftKpis       = shiftDaily?.kpis;
  const shiftAbsent     = shiftKpis?.absent     ?? 0;
  const shiftIncomplete = shiftKpis?.incomplete ?? 0;
  const shiftLate       = shiftKpis?.late       ?? 0;
  const shiftTotal      = (shiftKpis?.total ?? 0);

  const shiftDonut = [
    { name: "Absents",    value: shiftAbsent,     fill: "#ef4444" },
    { name: "Incomplets", value: shiftIncomplete, fill: "#f59e0b" },
    { name: "En retard",  value: shiftLate,       fill: "#8b5cf6" },
  ].filter((d) => d.value > 0);

  const shiftByTeam = [
    { key: "jour",  label: "08H-16H", color: "#0d9488", bg: "bg-teal-50",   text: "text-teal-800"  },
    { key: "soir1", label: "16H-22H", color: "#d97706", bg: "bg-amber-50",  text: "text-amber-800" },
    { key: "soir2", label: "22H-08H", color: "#7c3aed", bg: "bg-violet-50", text: "text-violet-800"},
  ].map((t) => ({
    ...t,
    kpi: shiftDaily?.kpis?.by_team?.[t.key as "jour" | "soir1" | "soir2"] ?? null,
  }));

  // ── Derived: Weekly ─────────────────────────────────────────────────────────
  const heuresTrav  = weekly ? Math.round(weekly.worked_minutes / 60) : 0;
  const heuresAtt   = weekly ? Math.round(weekly.expected_minutes / 60) : 0;
  const deltaMin    = weekly?.delta_minutes ?? 0;
  const semaineData = (weekly?.by_day ?? []).map((d) => ({
    jour:    d.weekday_label?.slice(0, 3) ?? d.date.slice(5),
    present: d.ok_count     ?? 0,
    absent:  d.absent_count ?? 0,
    retard:  d.late_count   ?? 0,
  }));

  const topAbsents = (weekly?.top_absent ?? []).slice(0, 10).map((e) => ({
    full_name:  e.full_name,
    department: e.department,
    count:      e.count ?? 0,
  }));

  // ── Derived: Monthly ────────────────────────────────────────────────────────
  const heuresMens = (monthly?.by_week ?? []).map((w) => ({
    sem:         `S${(w.week ?? "").split("W")[1] ?? ""}`,
    travaillees: Math.round(w.worked_minutes / 60),
    attendues:   Math.round(w.expected_minutes / 60),
  }));

  // ── Derived: Bulletins ──────────────────────────────────────────────────────
  const totalBulletins = bulletins.reduce((s, b) => s + (b.total ?? 0), 0);
  const totalEnvoyes   = bulletins.reduce((s, b) => s + (b.sent  ?? 0), 0);
  const tauxEnvoi      = actifs > 0 ? Math.round((totalEnvoyes / actifs) * 100) : 0;
  const bulletinsChart = [...bulletins]
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
    .map((b) => ({ mois: MONTH_NAMES[b.month], envoyes: b.sent, total: b.total }));

  const fmtDateFr = (d: string) => {
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  };
  const rangeLabel = dateStart === dateEnd
    ? fmtDateFr(dateStart)
    : `${fmtDateFr(dateStart)} – ${fmtDateFr(dateEnd)}`;
  const monthLabel = rangeLabel;

  return (
    <AppLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-slate-50">

        {/* ── Top bar ── */}
        <div className="shrink-0 bg-white border-b border-slate-100 px-4 md:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-camublue-900 leading-tight">Tableau de bord RH</h1>
              <p className="text-xs text-slate-400 mt-0.5 hidden sm:block">Vue d'ensemble · {monthLabel}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <MonthPicker value={selectedMonth} onChange={handleMonthChange} />
              <DateRangePicker
                draft={draft}
                onDraftChange={setDraft}
                onApply={handleApplyRange}
              />
              <button
                onClick={() => setShowExport(true)}
                className="flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition shadow-sm"
              >
                <Download className="h-3.5 w-3.5 text-camublue-900" />
                <span className="hidden sm:inline">Exporter</span>
              </button>
              <button
                onClick={handleRefresh} disabled={refreshing}
                className="flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Actualiser</span>
              </button>
              <DownloadAppButton />
            </div>
          </div>
          {/* Navigation par onglets */}
          <SectionTabs active={activeSection} onChange={setActiveSection} />
        </div>

        {/* ── Scrollable content ── */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-4 md:px-6 py-5 pb-12">
            <AnimatePresence mode="wait">

              {/* ════ EMPLOYÉS ════ */}
              {activeSection === "employees" && (
                <motion.div key="employees"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }} className="space-y-10"
                >
                  <Section title="Employés" icon={Users} delay={0.05}
                    action={<EmpFilterToggle filter={empFilter} onChange={setEmpFilter} />}
                  >
                    {loadEmp ? <SkeletonGrid count={4} /> : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                        <KPICard icon={Users}      label="Effectif total" value={fmt(total)}    sub="Tous statuts"                              color="blue"  delay={0.08} />
                        <KPICard icon={UserCheck}  label="Actifs"         value={fmt(actifs)}   delta={nouveaux} deltaLabel={`+${nouveaux} ce mois`} color="green" delay={0.12} />
                        <KPICard icon={UserX}      label="Sortis"         value={fmt(sortis)}   sub="Total cumulé"                             color="red"   delay={0.16} />
                        <KPICard icon={TrendingUp} label="Recrutements"   value={fmt(nouveaux)} sub={monthLabel}                               color="amber" delay={0.20} />
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <ChartCard title="Types de contrats" sub="Employés actifs" loading={loadEmp} minH={200}>
                        {contratData.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-16">Aucune donnée</p>
                          : (
                            <ResponsiveContainer width="100%" height={200}>
                              <PieChart>
                                <Pie data={contratData} dataKey="value" nameKey="name" outerRadius={70} innerRadius={42} paddingAngle={3}>
                                  {contratData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                                </Pie>
                                <Tooltip content={<CustomTooltip />} />
                                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
                              </PieChart>
                            </ResponsiveContainer>
                          )
                        }
                      </ChartCard>

                      <ChartCard title="Répartition par genre" sub="Employés actifs" loading={loadEmp} minH={200}>
                        {sexeData.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-16">Aucune donnée genre</p>
                          : (
                            <>
                              <ResponsiveContainer width="100%" height={160}>
                                <PieChart>
                                  <Pie data={sexeData} dataKey="value" nameKey="name" outerRadius={65} innerRadius={40} paddingAngle={3}>
                                    <Cell fill="#2563eb" />
                                    <Cell fill="#ec4899" />
                                  </Pie>
                                  <Tooltip content={<CustomTooltip />} />
                                  <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
                                </PieChart>
                              </ResponsiveContainer>
                              {!loadEmp && actifs > 0 && (
                                <div className="flex gap-4 justify-center mt-2">
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-blue-700">{hommes}</div>
                                    <div className="text-[10px] text-slate-400">Hommes · {Math.round(hommes / actifs * 100)}%</div>
                                  </div>
                                  <div className="w-px bg-slate-100" />
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-pink-600">{femmes}</div>
                                    <div className="text-[10px] text-slate-400">Femmes · {Math.round(femmes / actifs * 100)}%</div>
                                  </div>
                                </div>
                              )}
                            </>
                          )
                        }
                      </ChartCard>

                      <ChartCard title="Projets / Services" sub="Top 6 actifs" loading={loadEmp} minH={200}>
                        {projetData.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-16">Aucune donnée</p>
                          : (
                            <ResponsiveContainer width="100%" height={200}>
                              <BarChart data={projetData} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
                                <XAxis type="number" tick={{ fontSize: 10 }} />
                                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="value" name="Employés" radius={[0, 4, 4, 0]}>
                                  {projetData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          )
                        }
                      </ChartCard>
                    </div>
                  </Section>
                </motion.div>
              )}

              {/* ════ POINTAGES ════ */}
              {activeSection === "pointages" && (
                <motion.div key="pointages"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }} className="space-y-10"
                >
                  <Section title="Pointages" icon={Clock} delay={0.05}
                    action={<span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg font-medium">{monthLabel}</span>}
                  >
                    {/* ── Comparaison Normal vs Shifts ── */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      {/* ─ Normaux ─ */}
                      <ChartCard title="Pointages Normaux" sub={`Aujourd'hui · ${totalPointing} employés suivis`} loading={loadDaily} minH={200}>
                        {attendanceDonut.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-16">Aucun pointage enregistré</p>
                          : (
                            <div className="flex gap-4 items-center">
                              <div className="shrink-0">
                                <ResponsiveContainer width={110} height={110}>
                                  <PieChart>
                                    <Pie data={attendanceDonut} dataKey="value" outerRadius={50} innerRadius={34} paddingAngle={2}>
                                      {attendanceDonut.map((d, i) => <Cell key={i} fill={d.fill} />)}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                  </PieChart>
                                </ResponsiveContainer>
                              </div>
                              <div className="flex-1 space-y-2">
                                {[
                                  { label: "Absents",    value: absent,     cls: "text-red-700 bg-red-50 ring-red-200"          },
                                  { label: "Incomplets", value: incomplete, cls: "text-amber-700 bg-amber-50 ring-amber-200"    },
                                  { label: "Retards",    value: late,       cls: "text-violet-700 bg-violet-50 ring-violet-200" },
                                ].map((s) => (
                                  <div key={s.label} className="flex items-center justify-between">
                                    <span className="text-xs text-slate-500">{s.label}</span>
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ring-1 ${s.cls}`}>{s.value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        }
                      </ChartCard>

                      {/* ─ Shifts ─ */}
                      <ChartCard title="Pointages Shifts" sub={`Aujourd'hui · ${shiftTotal} employés suivis`} loading={loadShiftDaily} minH={200}>
                        {shiftDonut.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-16">Aucun pointage shift enregistré</p>
                          : (
                            <div className="flex gap-4 items-start">
                              <div className="shrink-0">
                                <ResponsiveContainer width={110} height={110}>
                                  <PieChart>
                                    <Pie data={shiftDonut} dataKey="value" outerRadius={50} innerRadius={34} paddingAngle={2}>
                                      {shiftDonut.map((d, i) => <Cell key={i} fill={d.fill} />)}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                  </PieChart>
                                </ResponsiveContainer>
                              </div>
                              <div className="flex-1 space-y-1.5">
                                {shiftByTeam.map((t) => {
                                  const kpi = t.kpi;
                                  if (!kpi || kpi.total === 0) return null;
                                  return (
                                    <div key={t.key} className={`rounded-lg px-2.5 py-1.5 ${t.bg}`}>
                                      <span className={`text-xs font-bold ${t.text}`}>{t.label}</span>
                                      <div className="flex gap-3 mt-0.5 text-[10px]">
                                        <span className="text-red-500 font-semibold">{kpi.absent} abs.</span>
                                        {kpi.incomplete > 0 && <span className="text-amber-600 font-semibold">{kpi.incomplete} incompl.</span>}
                                        {kpi.late > 0 && <span className="text-violet-500 font-semibold">{kpi.late} ret.</span>}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )
                        }
                      </ChartCard>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <ChartCard title="Pointage aujourd'hui" sub={`Effectif suivi : ${totalPointing}`} loading={loadDaily} minH={220}>
                        {attendanceDonut.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-20">Aucun pointage enregistré</p>
                          : (
                            <>
                              <ResponsiveContainer width="100%" height={150}>
                                <PieChart>
                                  <Pie data={attendanceDonut} dataKey="value" outerRadius={62} innerRadius={40} paddingAngle={2}>
                                    {attendanceDonut.map((d, i) => <Cell key={i} fill={d.fill} />)}
                                  </Pie>
                                  <Tooltip content={<CustomTooltip />} />
                                </PieChart>
                              </ResponsiveContainer>
                              <div className="grid grid-cols-2 gap-1.5 mt-1">
                                {attendanceDonut.map((d) => (
                                  <div key={d.name} className="flex items-center gap-1.5 text-xs">
                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.fill }} />
                                    <span className="text-slate-500 truncate">{d.name}</span>
                                    <span className="font-bold text-slate-700 ml-auto">{d.value}</span>
                                  </div>
                                ))}
                              </div>
                            </>
                          )
                        }
                      </ChartCard>

                      <ChartCard title="Absences — Semaine en cours" sub="Par jour de la semaine" loading={loadWeekly} minH={220}>
                        {semaineData.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-20">Aucune donnée</p>
                          : (
                            <ResponsiveContainer width="100%" height={220}>
                              <BarChart data={semaineData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="jour" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 10 }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10 }} />
                                <Bar dataKey="absent"  name="Absents"   fill="#ef4444" radius={[3, 3, 0, 0]} maxBarSize={26} />
                                <Bar dataKey="retard"  name="En retard" fill="#8b5cf6" radius={[3, 3, 0, 0]} maxBarSize={26} />
                              </BarChart>
                            </ResponsiveContainer>
                          )
                        }
                      </ChartCard>

                      <ChartCard title="Heures — Semaine en cours" sub="Travaillées vs attendues" loading={loadWeekly} minH={220}>
                        <div className="space-y-3 mt-2">
                          <ProgressBar value={heuresTrav} max={Math.max(heuresAtt, heuresTrav)} color="#1e3a5f" label="Travaillées" valueLabel={`${fmt(heuresTrav)} h`} />
                          <ProgressBar value={heuresAtt}  max={Math.max(heuresAtt, heuresTrav)} color="#cbd5e1" label="Attendues"   valueLabel={`${fmt(heuresAtt)} h`} />
                          <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                            <span className="text-xs text-slate-500 font-medium">Écart semaine</span>
                            <span className={`text-sm font-bold flex items-center gap-0.5 ${deltaMin < 0 ? "text-red-500" : "text-emerald-600"}`}>
                              {deltaMin < 0 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />}
                              {fmtMinutes(deltaMin)}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 pt-1">
                            {[
                              { label: "Absents",    value: absent,     cls: "text-red-700 bg-red-50"      },
                              { label: "Incomplets", value: incomplete, cls: "text-amber-700 bg-amber-50"  },
                              { label: "Retards",    value: late,       cls: "text-violet-700 bg-violet-50"},
                            ].map((s) => (
                              <div key={s.label} className={`rounded-xl p-2 text-center ${s.cls}`}>
                                <div className="text-lg font-bold">{s.value}</div>
                                <div className="text-[10px] font-semibold">{s.label}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </ChartCard>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <ChartCard title={`Heures — ${monthLabel}`} sub="Travaillées vs attendues par semaine" loading={loadMonthly} minH={220}>
                        {heuresMens.length === 0
                          ? <p className="text-xs text-slate-400 text-center pt-20">Aucune donnée mensuelle</p>
                          : (
                            <ResponsiveContainer width="100%" height={220}>
                              <BarChart data={heuresMens} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="sem" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 10 }} unit="h" />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10 }} />
                                <Bar dataKey="travaillees" name="Travaillées" fill="#1e3a5f" radius={[4, 4, 0, 0]} maxBarSize={30} />
                                <Bar dataKey="attendues"   name="Attendues"   fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={30} />
                              </BarChart>
                            </ResponsiveContainer>
                          )
                        }
                      </ChartCard>

                      <ChartCard title="Top 10 absents" sub="Semaine en cours" loading={loadWeekly} minH={220}>
                        <TopAbsentList items={topAbsents} />
                      </ChartCard>

                      <ChartCard title="Top 10 présents" sub="Aujourd'hui · Arrivée ≤ 08h00 · Départ ≥ 17h30" loading={loadDaily} minH={220}>
                        <TopPresentList records={dailyRecords} />
                      </ChartCard>
                    </div>
                  </Section>
                </motion.div>
              )}

              {/* ════ BULLETINS ════ */}
              {activeSection === "bulletins" && (
                <motion.div key="bulletins"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }} className="space-y-10"
                >
                  <Section title="Bulletins de salaire" icon={FileText} delay={0.05}
                    action={<span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg font-medium">{monthLabel}</span>}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <KPICard icon={FileText}      label="Générés"      value={totalBulletins}                     color="blue"  delay={0.08} loading={loadBulletin} sub={monthLabel} />
                      <KPICard icon={CheckCircle}   label="Envoyés"      value={totalEnvoyes}                       color="green" delay={0.11} loading={loadBulletin} sub="Ce mois" />
                      <KPICard icon={AlertTriangle} label="Non envoyés"  value={Math.max(0, actifs - totalEnvoyes)} color="amber" delay={0.14} loading={loadBulletin || loadEmp} sub="Actifs sans bulletin" />
                      <KPICard icon={TrendingUp}    label="Taux d'envoi" value={`${tauxEnvoi}%`}
                        color={tauxEnvoi >= 90 ? "green" : tauxEnvoi >= 60 ? "amber" : "red"}
                        delay={0.17} loading={loadBulletin || loadEmp} sub="Envoyés / Actifs"
                      />
                    </div>
                    <ChartCard title="Bulletins — Historique" sub="Envoyés vs générés par mois" loading={loadBulletin} minH={200}>
                      {bulletinsChart.length === 0
                        ? <p className="text-xs text-slate-400 text-center pt-20">Aucune donnée</p>
                        : (
                          <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={bulletinsChart} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                              <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 10 }} />
                              <Tooltip content={<CustomTooltip />} />
                              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10 }} />
                              <Bar dataKey="envoyes" name="Envoyés" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={32} />
                              <Bar dataKey="total"   name="Générés" fill="#93c5fd" radius={[4, 4, 0, 0]} maxBarSize={32} />
                            </BarChart>
                          </ResponsiveContainer>
                        )
                      }
                    </ChartCard>
                  </Section>
                </motion.div>
              )}

              {/* ════ CONGÉS ════ */}
              {activeSection === "conges" && (
                <motion.div key="conges"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <CongesSection
                    monthLabel={monthLabel}
                    summary={leaveSummary}
                    requests={leaveRequests}
                    loading={loadLeave}
                  />
                </motion.div>
              )}

            </AnimatePresence>
          </div>
        </div>

        {/* ── Barre d'alertes RH (bas de page) ── */}
        <DashboardAlertesBar />

      </div>

      <AnimatePresence>
        {showExport && (
          <ExportModal
            open={showExport}
            onClose={() => setShowExport(false)}
            rangeLabel={rangeLabel}
            employees={employees}
            daily={daily}
            weekly={weekly}
            monthly={monthly}
            bulletins={bulletins}
          />
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
