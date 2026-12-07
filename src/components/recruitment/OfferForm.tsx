// Fenêtre « Nouvelle offre » : un seul formulaire simple. Les critères de tri des CV
// (compétences, expérience, diplôme, langues, permis) sont déduits du texte par le serveur.
import { useState } from "react";
import { motion } from "framer-motion";
import { Briefcase, Save, Send, Sparkles, X } from "lucide-react";
import { ImSpinner2 } from "react-icons/im";
import toast from "react-hot-toast";
import {
  CONTRACT_LABELS, apiError, recruitmentService, type ContractType, type JobOffer, type JobOfferInput,
} from "@/services/recruitmentService";

type SimpleOffer = Pick<JobOfferInput,
  "title" | "department" | "location" | "contract_type" | "contract_duration" | "positions" | "deadline"
  | "summary" | "missions" | "profile" | "benefits" | "salary_range">;

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

const EMPTY: SimpleOffer = {
  title: "", department: "", location: "Dakar", contract_type: "CDI", contract_duration: "", positions: 1,
  deadline: inDays(30), summary: "", missions: "", profile: "", benefits: "", salary_range: "",
};

const input = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#003c71] focus:ring-2 focus:ring-[#003c71]/15";

function Field({ label, required, hint, className = "", children }: {
  label: string; required?: boolean; hint?: string; className?: string; children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold text-gray-600">
        {label}{required && <span className="text-red-500"> *</span>}
        {hint && <span className="ml-1 font-normal text-gray-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export default function OfferForm({ offer, onClose, onSaved }: {
  offer: JobOffer | null;
  onClose: () => void;
  onSaved: (o: JobOffer) => void;
}) {
  const [form, setForm] = useState<SimpleOffer>(() => {
    if (!offer) return EMPTY;
    const keys = Object.keys(EMPTY) as (keyof SimpleOffer)[];
    return Object.fromEntries(keys.map((k) => [k, offer[k] ?? EMPTY[k]])) as unknown as SimpleOffer;
  });
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const set = <K extends keyof SimpleOffer>(k: K, v: SimpleOffer[K]) => setForm((f) => ({ ...f, [k]: v }));
  const published = offer?.status === "PUBLISHED";

  const save = async (publish: boolean) => {
    if (!form.title.trim()) return toast.error("L'intitulé du poste est obligatoire.");
    if (!form.profile.trim()) return toast.error("Décrivez le profil recherché : il sert au tri des CV.");
    if (!form.deadline) return toast.error("La date limite est obligatoire.");
    if (publish && form.deadline < new Date().toISOString().slice(0, 10)) return toast.error("La date limite est déjà passée.");
    setSaving(publish ? "publish" : "draft");
    try {
      let saved: JobOffer;
      if (offer) {
        saved = await recruitmentService.update(offer.id, form);
        if (publish && saved.status !== "PUBLISHED") saved = await recruitmentService.publish(offer.id);
      } else {
        saved = await recruitmentService.create(form as JobOfferInput, publish);
      }
      toast.success(publish ? "Offre publiée sur la page Recrutements." : "Offre enregistrée en brouillon.");
      onSaved(saved);
    } catch (e) {
      toast.error(apiError(e, "Enregistrement impossible."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between bg-[#003c71] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/15 p-2"><Briefcase size={18} /></div>
            <div>
              <h2 className="font-bold">{offer ? "Modifier l'offre" : "Nouvelle offre"}</h2>
              <p className="text-xs text-white/70">Tout ce que vous saisissez est affiché aux candidats.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Intitulé du poste" required className="sm:col-span-2">
              <input autoFocus className={input} value={form.title} onChange={(e) => set("title", e.target.value)}
                placeholder="Ex. Technicien Fibre Optique" />
            </Field>
            <Field label="Lieu">
              <input className={input} value={form.location} onChange={(e) => set("location", e.target.value)} />
            </Field>
            <Field label="Service" hint="(optionnel)">
              <input className={input} value={form.department} onChange={(e) => set("department", e.target.value)} placeholder="Ex. Opérations Fibre" />
            </Field>
            <Field label="Type de contrat">
              <select className={input} value={form.contract_type} onChange={(e) => set("contract_type", e.target.value as ContractType)}>
                {Object.entries(CONTRACT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            {form.contract_type !== "CDI" ? (
              <Field label="Durée">
                <input className={input} value={form.contract_duration} onChange={(e) => set("contract_duration", e.target.value)} placeholder="Ex. 12 mois" />
              </Field>
            ) : (
              <Field label="Nombre de postes">
                <input type="number" min={1} className={input} value={form.positions}
                  onChange={(e) => set("positions", Math.max(1, Number(e.target.value) || 1))} />
              </Field>
            )}
            <Field label="Date limite de candidature" required>
              <input type="date" className={input} value={form.deadline} onChange={(e) => set("deadline", e.target.value)} />
            </Field>
            <Field label="Rémunération" hint="(optionnel)">
              <input className={input} value={form.salary_range} onChange={(e) => set("salary_range", e.target.value)} placeholder="Ex. Selon profil" />
            </Field>
          </div>

          <Field label="Présentation du poste">
            <textarea rows={3} className={input} value={form.summary} onChange={(e) => set("summary", e.target.value)}
              placeholder="Contexte, équipe, enjeux du poste…" />
          </Field>
          <Field label="Missions" hint="(une par ligne)">
            <textarea rows={4} className={input} value={form.missions} onChange={(e) => set("missions", e.target.value)}
              placeholder={"Raccordement des abonnés FTTH\nMesures OTDR et soudure fibre"} />
          </Field>
          <Field label="Profil recherché" required hint="(une exigence par ligne)">
            <textarea rows={4} className={input} value={form.profile} onChange={(e) => set("profile", e.target.value)}
              placeholder={"BTS en télécommunications\n3 ans d'expérience en fibre optique\nPermis de conduire\nFrançais et anglais"} />
          </Field>
          <Field label="Avantages" hint="(optionnel)">
            <textarea rows={2} className={input} value={form.benefits} onChange={(e) => set("benefits", e.target.value)} />
          </Field>

          <p className="flex items-start gap-2 rounded-xl bg-violet-50 px-3 py-2.5 text-xs text-violet-700">
            <Sparkles size={14} className="mt-0.5 shrink-0" />
            Les CV sont triés automatiquement d'après l'annonce : compétences, années d'expérience, diplôme, langues et permis
            cités dans le profil et les missions. Précisez-les pour un tri plus juste.
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 px-6 py-4">
          {!published && (
            <button onClick={() => save(false)} disabled={!!saving}
              className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              {saving === "draft" ? <ImSpinner2 className="animate-spin" size={14} /> : <Save size={15} />} Brouillon
            </button>
          )}
          <button onClick={() => save(true)} disabled={!!saving}
            className="flex items-center gap-2 rounded-xl bg-[#003c71] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#002d56] disabled:opacity-50">
            {saving === "publish" ? <ImSpinner2 className="animate-spin" size={14} /> : <Send size={15} />}
            {published ? "Enregistrer" : "Publier l'offre"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
