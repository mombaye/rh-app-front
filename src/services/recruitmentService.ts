import axios from "axios";
import api from "@/api/axios";
import { BASE_URL } from "@/api/baseUrl";

// ── Types ─────────────────────────────────────────────────────────────────────
export type ContractType = "CDI" | "CDD" | "STAGE" | "INTERIM" | "CONSULTANT";
export type WorkMode = "ONSITE" | "HYBRID" | "REMOTE" | "FIELD";
export type OfferStatus = "DRAFT" | "PUBLISHED" | "CLOSED";
export type ApplicationStatus = "SHORTLISTED" | "ACCEPTED" | "REJECTED";
export type QuestionType = "text" | "yesno" | "choice" | "number";

export interface OfferQuestion {
  label: string;
  type: QuestionType;
  options: string[];
  required: boolean;
}

export interface JobOfferInput {
  title: string;
  reference: string;
  department: string;
  location: string;
  contract_type: ContractType;
  contract_duration: string;
  work_mode: WorkMode;
  positions: number;
  start_date: string | null;
  salary_range: string;
  summary: string;
  missions: string;
  profile: string;
  benefits: string;
  required_skills: string[];
  nice_to_have_skills: string[];
  min_experience_years: number;
  education_level: number;
  education_field: string;
  languages: string[];
  driving_license_required: boolean;
  min_match_score: number;
  questions: OfferQuestion[];
  deadline: string;
  contact_email: string;
}

export interface JobOffer extends JobOfferInput {
  id: number;
  status: OfferStatus;
  is_open: boolean;
  published_at: string | null;
  received_count: number;
  shortlisted_count: number;
  accepted_count: number;
  rejected_count: number;
  created_by_name: string | null;
  created_at: string;
}

export interface PublicJobOffer extends Omit<JobOfferInput, "min_match_score" | "contact_email"> {
  id: number;
  contract_type_label: string;
  work_mode_label: string;
  education_level_label: string;
  published_at: string | null;
}

export interface CandidateFields {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city: string;
  current_title: string;
  experience_years: number;
  education_level: number;
  education: string;
  skills: string[];
  languages: string[];
  driving_license: boolean;
  linkedin: string;
  availability: string;
  salary_expectation: string;
  cover_letter: string;
  answers: Record<string, string>;
}

export interface ScoreBlock {
  points: number;
  max: number;
  found?: string[];
  missing?: string[];
  candidate?: number;
  required?: number;
}

export interface Application extends CandidateFields {
  id: number;
  offer: number;
  offer_title: string;
  score: number;
  score_details: Partial<Record<"required_skills" | "experience" | "education" | "languages" | "nice_to_have", ScoreBlock>>
    & { eliminatory?: string[]; threshold?: number };
  status: ApplicationStatus;
  status_label: string;
  education_level_label: string;
  cv_filename: string | null;
  decision_message: string;
  decided_by_name: string | null;
  decided_at: string | null;
  email_sent_at: string | null;
  created_at: string;
}

// ── Libellés ──────────────────────────────────────────────────────────────────
export const CONTRACT_LABELS: Record<ContractType, string> = {
  CDI: "CDI", CDD: "CDD", STAGE: "Stage", INTERIM: "Intérim", CONSULTANT: "Consultant / Prestataire",
};
export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  ONSITE: "Sur site", HYBRID: "Hybride", REMOTE: "Télétravail", FIELD: "Terrain / déplacements",
};
export const EDUCATION_LABELS: Record<number, string> = {
  0: "Aucun diplôme exigé", 1: "Baccalauréat", 2: "Bac+2 (BTS, DUT, DTS)", 3: "Bac+3 (Licence, Bachelor)",
  4: "Bac+4 (Maîtrise, Master 1)", 5: "Bac+5 (Master, Ingénieur, MBA)", 8: "Doctorat",
};

// ── RH ────────────────────────────────────────────────────────────────────────
const RH = `${BASE_URL}/api/recruitment`;

export const recruitmentService = {
  offers: async (): Promise<JobOffer[]> => (await api.get(`${RH}/offers/`)).data,
  create: async (data: JobOfferInput, publish: boolean): Promise<JobOffer> =>
    (await api.post(`${RH}/offers/`, { ...data, publish })).data,
  update: async (id: number, data: Partial<JobOfferInput>): Promise<JobOffer> =>
    (await api.patch(`${RH}/offers/${id}/`, data)).data,
  remove: async (id: number) => api.delete(`${RH}/offers/${id}/`),
  publish: async (id: number): Promise<JobOffer> => (await api.post(`${RH}/offers/${id}/publish/`)).data,
  close: async (id: number): Promise<JobOffer> => (await api.post(`${RH}/offers/${id}/close/`)).data,
  applications: async (offerId: number): Promise<Application[]> =>
    (await api.get(`${RH}/offers/${offerId}/applications/`)).data,
  decide: async (id: number, decision: "ACCEPTED" | "REJECTED", message: string): Promise<Application & { email_sent: boolean }> =>
    (await api.post(`${RH}/applications/${id}/decide/`, { decision, message })).data,
  cvBlob: async (id: number): Promise<Blob> =>
    (await api.get(`${RH}/applications/${id}/cv/`, { responseType: "blob" })).data,
};

// ── Public (sans connexion) ───────────────────────────────────────────────────
const PUB = `${BASE_URL}/api/recruitment/public/offers`;

export const publicRecruitmentService = {
  offers: async (): Promise<PublicJobOffer[]> => (await axios.get(`${PUB}/`)).data,
  offer: async (id: number): Promise<PublicJobOffer> => (await axios.get(`${PUB}/${id}/`)).data,
  parseCv: async (id: number, cv: File): Promise<{ fields: Partial<CandidateFields>; text_found: boolean }> => {
    const fd = new FormData();
    fd.append("cv", cv);
    return (await axios.post(`${PUB}/${id}/parse-cv/`, fd)).data;
  },
  apply: async (id: number, cv: File, fields: CandidateFields): Promise<{ message: string; tracking_token: string }> => {
    const fd = new FormData();
    fd.append("cv", cv);
    Object.entries(fields).forEach(([k, v]) => {
      if (Array.isArray(v) || (v && typeof v === "object")) fd.append(k, JSON.stringify(v));
      else if (v !== null && v !== undefined && v !== "") fd.append(k, String(v));
    });
    return (await axios.post(`${PUB}/${id}/apply/`, fd)).data;
  },
  track: async (token: string): Promise<TrackedApplication> =>
    (await axios.get(`${BASE_URL}/api/recruitment/public/track/${encodeURIComponent(token)}/`)).data,
  resendCodes: async (email: string): Promise<{ message: string }> =>
    (await axios.post(`${BASE_URL}/api/recruitment/public/track/resend/`, { email })).data,
};

export type TrackedStatus = "REVIEW" | "ACCEPTED" | "REJECTED";
export interface TrackedApplication {
  tracking_token: string;
  first_name: string;
  offer: { id: number; title: string; location: string; contract_type: ContractType; is_open: boolean };
  submitted_at: string;
  status: TrackedStatus;
  status_label: string;
  status_text: string;
  decided_at: string | null;
  message: string;
}

/** Liens de suivi des candidatures de ce candidat, mémorisés sur l'appareil (/recrutements/suivi). */
const SAVED_KEY = "erh_recrutement_suivi";
export const savedApplications = {
  list(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      return Array.isArray(v) ? v.filter((t) => typeof t === "string") : [];
    } catch { return []; }
  },
  add(token: string) {
    localStorage.setItem(SAVED_KEY, JSON.stringify([token, ...savedApplications.list().filter((t) => t !== token)].slice(0, 20)));
  },
  remove(token: string) {
    localStorage.setItem(SAVED_KEY, JSON.stringify(savedApplications.list().filter((t) => t !== token)));
  },
};

/** Premier message d'erreur lisible d'une réponse DRF. */
export function apiError(err: any, fallback = "Une erreur est survenue."): string {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === "string") return fallback;
  const text = (v: unknown): string => (Array.isArray(v) ? text(v[0]) : v && typeof v === "object" ? text(Object.values(v)[0]) : String(v ?? ""));
  if (d.error) return text(d.error) || fallback;
  if (d.detail) return text(d.detail) || fallback;
  const first = Object.entries(d)[0];
  if (!first) return fallback;
  return text(first[1]) || fallback;
}
