import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, Check, Download, FileText, GraduationCap, Languages, Linkedin, Mail, MapPin, Phone, Sparkles,
  ThumbsDown, ThumbsUp, Users, X,
} from "lucide-react";
import { ImSpinner2 } from "react-icons/im";
import toast from "react-hot-toast";
import {
  apiError, recruitmentService, type Application, type ApplicationStatus, type JobOffer, type ScoreBlock,
} from "@/services/recruitmentService";

const TABS: { key: ApplicationStatus; label: string }[] = [
  { key: "SHORTLISTED", label: "À traiter" },
  { key: "ACCEPTED", label: "Validées" },
  { key: "REJECTED", label: "Rejetées" },
];

const CRITERIA: { key: keyof Application["score_details"]; label: string }[] = [
  { key: "required_skills", label: "Compétences obligatoires" },
  { key: "experience", label: "Expérience" },
  { key: "education", label: "Niveau d'études" },
  { key: "languages", label: "Langues" },
  { key: "nice_to_have", label: "Compétences appréciées" },
];

function scoreTone(score: number) {
  if (score >= 80) return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (score >= 60) return "bg-sky-100 text-sky-700 border-sky-200";
  return "bg-amber-100 text-amber-700 border-amber-200";
}

function fmt(d: string | null) {
  return d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "—";
}

const EDU_SHORT: Record<number, string> = { 0: "aucun", 1: "Bac", 2: "Bac+2", 3: "Bac+3", 4: "Bac+4", 5: "Bac+5", 8: "Doctorat" };

function CriterionRow({ label, block, education }: { label: string; block?: ScoreBlock; education?: boolean }) {
  if (!block) return null;
  const pct = block.max ? Math.round((block.points / block.max) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-500">{block.points} / {block.max}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-gray-100">
        <div className="h-1.5 rounded-full bg-[#003c71]" style={{ width: `${pct}%` }} />
      </div>
      {(block.found?.length || block.missing?.length) ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {block.found?.map((f) => (
            <span key={f} className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
              <Check size={10} />{f}
            </span>
          ))}
          {block.missing?.map((m) => (
            <span key={m} className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-[11px] text-red-600">
              <X size={10} />{m}
            </span>
          ))}
        </div>
      ) : block.required !== undefined ? (
        <p className="mt-1 text-[11px] text-gray-500">
          Candidat : {education ? EDU_SHORT[block.candidate ?? 0] : `${block.candidate} an(s)`}
          {" · "}exigé : {education ? EDU_SHORT[block.required ?? 0] : `${block.required} an(s)`}
        </p>
      ) : null}
    </div>
  );
}

function CvViewer({ app }: { app: Application }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const isPdf = (app.cv_filename ?? "").toLowerCase().endsWith(".pdf");

  useEffect(() => {
    let objectUrl: string | null = null;
    setLoading(true);
    setUrl(null);
    recruitmentService.cvBlob(app.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(isPdf ? new Blob([blob], { type: "application/pdf" }) : blob);
        setUrl(objectUrl);
      })
      .catch(() => toast.error("CV introuvable."))
      .finally(() => setLoading(false));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [app.id, isPdf]);

  const ext = (app.cv_filename ?? "cv.pdf").split(".").pop();
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="flex items-center gap-2 text-sm font-bold text-gray-800"><FileText size={15} /> CV</h4>
        {url && (
          <a href={url} download={`CV ${app.first_name} ${app.last_name}.${ext}`}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-50">
            <Download size={13} /> Télécharger
          </a>
        )}
      </div>
      {loading ? (
        <div className="flex h-40 items-center justify-center"><ImSpinner2 className="animate-spin text-[#003c71]" /></div>
      ) : url && isPdf ? (
        <iframe src={url} title="CV" className="h-[70vh] w-full rounded-xl border border-gray-100" />
      ) : (
        <p className="py-6 text-center text-sm text-gray-500">Aperçu indisponible pour ce format : téléchargez le CV.</p>
      )}
    </div>
  );
}

function DecisionDialog({ app, decision, onClose, onDone }: {
  app: Application; decision: "ACCEPTED" | "REJECTED"; onClose: () => void; onDone: (a: Application) => void;
}) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const accept = decision === "ACCEPTED";

  const submit = async () => {
    setSending(true);
    try {
      const res = await recruitmentService.decide(app.id, decision, message);
      if (res.email_sent) toast.success(`Candidature ${accept ? "validée" : "rejetée"} — e-mail envoyé à ${app.email}.`);
      else toast.error(`Candidature ${accept ? "validée" : "rejetée"}, mais l'e-mail n'a pas pu être envoyé.`);
      onDone(res);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-gray-800">
          {accept ? "Valider" : "Rejeter"} la candidature de {app.first_name} {app.last_name}
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          Un e-mail automatique {accept ? "l'informe que sa candidature est retenue" : "l'informe que sa candidature n'est pas retenue"} ({app.email}).
        </p>
        <label className="mt-4 block text-xs font-semibold text-gray-600">
          Message ajouté à l'e-mail <span className="font-normal text-gray-400">(optionnel)</span>
        </label>
        <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)}
          placeholder={accept ? "Ex. Nous vous proposons un entretien le … à … dans nos locaux." : "Ex. Nous conservons votre CV pour de futures opportunités."}
          className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#003c71]" />
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Annuler</button>
          <button onClick={submit} disabled={sending}
            className={`flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 ${accept ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}>
            {sending ? <ImSpinner2 className="animate-spin" size={14} /> : accept ? <ThumbsUp size={15} /> : <ThumbsDown size={15} />}
            {accept ? "Valider et envoyer l'e-mail" : "Rejeter et envoyer l'e-mail"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function ApplicationsReview({ offer, onBack, onChanged }: {
  offer: JobOffer; onBack: () => void; onChanged: () => void;
}) {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ApplicationStatus>("SHORTLISTED");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [decision, setDecision] = useState<"ACCEPTED" | "REJECTED" | null>(null);

  useEffect(() => {
    setLoading(true);
    recruitmentService.applications(offer.id)
      .then(setApps)
      .catch((e) => toast.error(apiError(e)))
      .finally(() => setLoading(false));
  }, [offer.id]);

  const visible = useMemo(() => apps.filter((a) => a.status === tab), [apps, tab]);
  const selected = apps.find((a) => a.id === selectedId) ?? null;
  useEffect(() => {
    if (!visible.some((a) => a.id === selectedId)) setSelectedId(visible[0]?.id ?? null);
  }, [visible, selectedId]);

  const screenedOut = offer.received_count - apps.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className="rounded-xl border border-gray-200 p-2 text-gray-500 hover:bg-gray-50" aria-label="Retour aux offres">
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-[#003c71]">{offer.title}</h2>
          <p className="text-sm text-gray-500">
            {offer.received_count} candidature{offer.received_count > 1 ? "s" : ""} reçue{offer.received_count > 1 ? "s" : ""}
            {" · "}{apps.length} retenue{apps.length > 1 ? "s" : ""} par le tri automatique
            {screenedOut > 0 && ` · ${screenedOut} écartée${screenedOut > 1 ? "s" : ""} (e-mail de refus envoyé)`}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {TABS.map((t) => {
          const n = apps.filter((a) => a.status === t.key).length;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${tab === t.key ? "bg-[#003c71] text-white" : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}>
              {t.label} <span className="ml-1 opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><ImSpinner2 className="animate-spin text-[#003c71]" size={26} /></div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 bg-white py-16 text-center">
          <Users size={28} className="mb-3 text-gray-300" />
          <p className="font-semibold text-gray-500">
            {tab === "SHORTLISTED" ? "Aucun CV à traiter pour le moment" : tab === "ACCEPTED" ? "Aucune candidature validée" : "Aucune candidature rejetée"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[300px_1fr]">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:block xl:max-h-[78vh] xl:space-y-2 xl:overflow-y-auto xl:pr-1">
            {visible.map((a) => (
              <button key={a.id} onClick={() => setSelectedId(a.id)}
                className={`w-full rounded-2xl border p-3 text-left transition ${a.id === selectedId ? "border-[#003c71] bg-[#003c71]/5" : "border-gray-100 bg-white hover:shadow-sm"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-gray-800">{a.first_name} {a.last_name}</p>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-bold ${scoreTone(a.score)}`}>{a.score} %</span>
                </div>
                <p className="truncate text-xs text-gray-500">{a.current_title || "—"}</p>
                <p className="mt-0.5 text-[11px] text-gray-400">{Number(a.experience_years)} an(s) d'exp. · reçue le {fmt(a.created_at)}</p>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {selected && (
              <motion.div key={selected.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="space-y-4">
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-gray-800">{selected.first_name} {selected.last_name}</h3>
                      <p className="text-sm text-gray-500">{selected.current_title || "Poste actuel non précisé"}</p>
                    </div>
                    <span className={`rounded-xl border px-3 py-1.5 text-sm font-bold ${scoreTone(selected.score)}`}>
                      <Sparkles size={13} className="mr-1 inline" />Score {selected.score} %
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2 text-sm text-gray-700 md:grid-cols-2">
                    <a href={`mailto:${selected.email}`} className="flex items-center gap-2 truncate hover:text-[#003c71]"><Mail size={14} className="text-gray-400" />{selected.email}</a>
                    {selected.phone && <a href={`tel:${selected.phone}`} className="flex items-center gap-2 hover:text-[#003c71]"><Phone size={14} className="text-gray-400" />{selected.phone}</a>}
                    {selected.city && <span className="flex items-center gap-2"><MapPin size={14} className="text-gray-400" />{selected.city}</span>}
                    <span className="flex items-center gap-2"><GraduationCap size={14} className="text-gray-400" />{selected.education || selected.education_level_label}</span>
                    {selected.languages.length > 0 && <span className="flex items-center gap-2"><Languages size={14} className="text-gray-400" />{selected.languages.join(", ")}</span>}
                    {selected.linkedin && <a href={selected.linkedin} target="_blank" rel="noreferrer" className="flex items-center gap-2 truncate hover:text-[#003c71]"><Linkedin size={14} className="text-gray-400" />Profil LinkedIn</a>}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-xs md:grid-cols-4">
                    <div><dt className="text-gray-400">Expérience</dt><dd className="font-semibold text-gray-700">{Number(selected.experience_years)} an(s)</dd></div>
                    <div><dt className="text-gray-400">Permis</dt><dd className="font-semibold text-gray-700">{selected.driving_license ? "Oui" : "Non"}</dd></div>
                    <div><dt className="text-gray-400">Disponibilité</dt><dd className="font-semibold text-gray-700">{selected.availability || "—"}</dd></div>
                    <div><dt className="text-gray-400">Prétentions</dt><dd className="font-semibold text-gray-700">{selected.salary_expectation || "—"}</dd></div>
                  </dl>

                  {selected.skills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1">
                      {selected.skills.map((s) => <span key={s} className="rounded-full bg-[#003c71]/10 px-2 py-0.5 text-[11px] text-[#003c71]">{s}</span>)}
                    </div>
                  )}

                  {Object.keys(selected.answers || {}).length > 0 && (
                    <div className="mt-4 space-y-2">
                      {Object.entries(selected.answers).map(([q, r]) => (
                        <div key={q} className="text-sm"><p className="text-xs text-gray-400">{q}</p><p className="text-gray-700">{String(r) || "—"}</p></div>
                      ))}
                    </div>
                  )}

                  {selected.cover_letter && (
                    <div className="mt-4">
                      <p className="text-xs text-gray-400">Motivation</p>
                      <p className="whitespace-pre-line text-sm text-gray-700">{selected.cover_letter}</p>
                    </div>
                  )}

                  {selected.status === "SHORTLISTED" ? (
                    <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
                      <button onClick={() => setDecision("REJECTED")}
                        className="flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                        <ThumbsDown size={15} /> Rejeter
                      </button>
                      <button onClick={() => setDecision("ACCEPTED")}
                        className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
                        <ThumbsUp size={15} /> Valider
                      </button>
                    </div>
                  ) : (
                    <p className={`mt-5 rounded-xl px-3 py-2 text-sm ${selected.status === "ACCEPTED" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {selected.status_label} le {fmt(selected.decided_at)}{selected.decided_by_name ? ` par ${selected.decided_by_name}` : ""}
                      {selected.email_sent_at ? " · e-mail envoyé" : " · e-mail non envoyé"}
                      {selected.decision_message && <span className="mt-1 block text-xs opacity-80">« {selected.decision_message} »</span>}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                  <h4 className="mb-3 text-sm font-bold text-gray-800">Détail du score (seuil {selected.score_details.threshold ?? offer.min_match_score} %)</h4>
                  <div className="space-y-3">
                    {CRITERIA.map((c) => <CriterionRow key={c.key} label={c.label} education={c.key === "education"} block={selected.score_details[c.key] as ScoreBlock | undefined} />)}
                  </div>
                </div>

                <CvViewer app={selected} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {selected && decision && (
        <DecisionDialog app={selected} decision={decision} onClose={() => setDecision(null)}
          onDone={(updated) => {
            setApps((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setDecision(null);
            onChanged();
          }} />
      )}
    </div>
  );
}
