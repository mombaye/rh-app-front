// Page publique /recrutements : offres en cours, candidature en ligne (sans compte)
// et suivi des candidatures (/recrutements/suivi : affiché directement, lien personnel reçu par e-mail).
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, Briefcase, CalendarClock, CheckCircle2, ClipboardList, FileUp, Hourglass, Mail, MapPin, Search, Send,
  Sparkles, UploadCloud, Users, Wand2, X, XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { ImSpinner2 } from "react-icons/im";
import logo from "@/assets/images/logo-camusat.png";
import { COUNTRY } from "@/config/features";
import TagInput from "@/components/recruitment/TagInput";
import {
  CONTRACT_LABELS, EDUCATION_LABELS, apiError, publicRecruitmentService, savedApplications, type CandidateFields,
  type PublicJobOffer, type TrackedApplication,
} from "@/services/recruitmentService";

const EMPTY: CandidateFields = {
  first_name: "", last_name: "", email: "", phone: "", city: "", current_title: "", experience_years: 0,
  education_level: 0, education: "", skills: [], languages: [], driving_license: false, linkedin: "",
  availability: "", salary_expectation: "", cover_letter: "", answers: {},
};

const input = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#003c71] focus:ring-2 focus:ring-[#003c71]/15";

function fmt(d: string | null) {
  return d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
}

function daysLeft(deadline: string) {
  const end = new Date(`${deadline}T23:59:59`);
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86400000));
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/recrutements" className="flex items-center gap-3">
            <img src={logo} alt="Camusat" className="h-9 w-auto" />
            <span className="hidden text-sm font-semibold text-[#003c71] sm:inline">Carrières · {COUNTRY.name}</span>
          </Link>
          <Link to="/recrutements/suivi"
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-[#003c71] hover:bg-slate-50">
            <ClipboardList size={15} /> Mes candidatures
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      <footer className="py-8 text-center text-xs text-gray-400">© {new Date().getFullYear()} Camusat {COUNTRY.name}</footer>
    </div>
  );
}

function Lines({ text }: { text: string }) {
  const items = text.split("\n").map((l) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean);
  if (items.length <= 1) return <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{text}</p>;
  return (
    <ul className="space-y-1.5 text-sm text-gray-700">
      {items.map((l, i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e30613]" />{l}</li>)}
    </ul>
  );
}

// ── Liste des offres ─────────────────────────────────────────────────────────
function OfferList() {
  const [offers, setOffers] = useState<PublicJobOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    publicRecruitmentService.offers().then(setOffers).catch(() => setOffers([])).finally(() => setLoading(false));
  }, []);

  const term = q.trim().toLowerCase();
  const shown = offers.filter((o) => !term || [o.title, o.location, o.department].some((v) => (v || "").toLowerCase().includes(term)));

  return (
    <Shell>
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-[#003c71]">Rejoignez Camusat</h1>
        <p className="mt-2 text-gray-500">Découvrez nos offres d'emploi en cours et postulez en ligne en quelques minutes.</p>
      </div>
      <div className="relative mx-auto mb-6 max-w-xl">
        <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poste, ville, département…"
          className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm outline-none focus:border-[#003c71]" />
      </div>
      {loading ? (
        <div className="flex justify-center py-20"><ImSpinner2 className="animate-spin text-[#003c71]" size={26} /></div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-16 text-center">
          <Briefcase size={28} className="mx-auto mb-3 text-gray-300" />
          <p className="font-semibold text-gray-500">{offers.length ? "Aucune offre ne correspond à votre recherche" : "Aucune offre en cours pour le moment"}</p>
          {!offers.length && <p className="mt-1 text-sm text-gray-400">Revenez bientôt : nos nouvelles offres sont publiées ici.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {shown.map((o, i) => {
            const left = daysLeft(o.deadline);
            return (
              <motion.div key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Link to={`/recrutements/${o.id}`}
                  className="block h-full rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-bold text-gray-800">{o.title}</h2>
                    <span className="shrink-0 rounded-full bg-[#003c71]/10 px-2.5 py-0.5 text-xs font-semibold text-[#003c71]">{o.contract_type_label}</span>
                  </div>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><MapPin size={12} />{o.location}</span>
                    {o.department && <span className="flex items-center gap-1"><Users size={12} />{o.department}</span>}
                    <span className={`flex items-center gap-1 ${left <= 3 ? "font-semibold text-[#e30613]" : ""}`}>
                      <CalendarClock size={12} />{left === 0 ? "Dernier jour" : `Encore ${left} jour${left > 1 ? "s" : ""}`}
                    </span>
                  </p>
                  {o.summary && <p className="mt-3 line-clamp-2 text-sm text-gray-600">{o.summary}</p>}
                  <p className="mt-4 text-sm font-semibold text-[#e30613]">Voir l'offre et postuler →</p>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

// ── Candidature ──────────────────────────────────────────────────────────────
type Step = "upload" | "form" | "done";

function ApplyForm({ offer }: { offer: PublicJobOffer }) {
  const [step, setStep] = useState<Step>("upload");
  const [cv, setCv] = useState<File | null>(null);
  const [fields, setFields] = useState<CandidateFields>(EMPTY);
  const [prefilled, setPrefilled] = useState<Set<string>>(new Set());
  const [parsing, setParsing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof CandidateFields>(k: K, v: CandidateFields[K]) => setFields((f) => ({ ...f, [k]: v }));

  const readCv = async (file: File) => {
    setError(""); setNotice("");
    if (!/\.(pdf|docx)$/i.test(file.name)) return setError("Envoyez votre CV au format PDF ou Word (.docx).");
    if (file.size > 5 * 1024 * 1024) return setError("Le CV dépasse 5 Mo.");
    setCv(file);
    setParsing(true);
    try {
      const res = await publicRecruitmentService.parseCv(offer.id, file);
      const f = res.fields;
      const filled = new Set(Object.entries(f).filter(([, v]) => (Array.isArray(v) ? v.length : !!v)).map(([k]) => k));
      setFields({ ...EMPTY, ...f, experience_years: Number(f.experience_years ?? 0), answers: {} } as CandidateFields);
      setPrefilled(filled);
      setNotice(res.text_found
        ? "Nous avons rempli le formulaire à partir de votre CV. Vérifiez chaque champ et complétez ou corrigez si besoin."
        : "Nous n'avons pas pu lire le texte de votre CV (document scanné ?). Merci de remplir le formulaire.");
      setStep("form");
    } catch (e) {
      setError(String(apiError(e, "Lecture du CV impossible.")));
      setCv(null);
    } finally {
      setParsing(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cv) return;
    setError("");
    const missing = offer.questions.filter((q) => q.required && !String(fields.answers[q.label] ?? "").trim());
    if (missing.length) return setError(`Merci de répondre à : ${missing[0].label}`);
    setSending(true);
    try {
      const res = await publicRecruitmentService.apply(offer.id, cv, fields);
      savedApplications.add(res.tracking_token);
      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(String(apiError(err, "Envoi impossible, réessayez.")));
    } finally {
      setSending(false);
    }
  };

  const mark = (k: string) => prefilled.has(k)
    ? <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-violet-50 px-1.5 text-[10px] font-medium text-violet-600"><Wand2 size={9} />CV</span>
    : null;
  const label = (text: string, k?: string, required?: boolean) => (
    <span className="mb-1 flex items-center text-xs font-semibold text-gray-600">
      {text}{required && <span className="text-red-500"> *</span>}{k && mark(k)}
    </span>
  );

  if (step === "done") {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
        <CheckCircle2 size={44} className="mx-auto text-emerald-500" />
        <h3 className="mt-3 text-xl font-bold text-gray-800">Candidature envoyée !</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
          Merci {fields.first_name}. Votre candidature au poste de <b>{offer.title}</b> a bien été reçue.
          Vous recevrez une réponse par e-mail à l'adresse {fields.email}.
        </p>
        <p className="mx-auto mt-2 max-w-md text-xs text-gray-500">
          Suivez l'état de votre candidature à tout moment depuis « Suivre ma candidature » ou avec le lien reçu par e-mail.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm font-semibold">
          <Link to="/recrutements/suivi" className="text-[#e30613] hover:underline">Suivre ma candidature</Link>
          <Link to="/recrutements" className="text-[#003c71] hover:underline">Voir les autres offres</Link>
        </div>
      </motion.div>
    );
  }

  if (step === "upload") {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold text-gray-800">Postuler</h3>
        <p className="mt-1 text-sm text-gray-500">Étape 1 sur 2 — commencez par votre CV : nous remplirons le formulaire pour vous.</p>
        <div
          onClick={() => !parsing && fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) readCv(f); }}
          className="mt-4 flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-gray-200 px-4 py-10 text-center transition hover:border-[#003c71] hover:bg-[#003c71]/5">
          {parsing ? (
            <><ImSpinner2 className="animate-spin text-[#003c71]" size={28} /><p className="mt-3 text-sm font-semibold text-gray-700">Lecture de votre CV…</p></>
          ) : (
            <>
              <UploadCloud size={34} className="text-[#003c71]" />
              <p className="mt-3 text-sm font-semibold text-gray-700">Déposez votre CV ici ou cliquez pour le choisir</p>
              <p className="mt-1 text-xs text-gray-400">PDF ou Word (.docx) · 5 Mo maximum</p>
            </>
          )}
          <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) readCv(f); e.target.value = ""; }} />
        </div>
        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-gray-800">Vos informations</h3>
          <p className="text-sm text-gray-500">Étape 2 sur 2 — vérifiez, complétez puis envoyez.</p>
        </div>
        <button type="button" onClick={() => { setStep("upload"); setCv(null); }}
          className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50">
          <FileUp size={13} /> {cv?.name ? `Changer de CV (${cv.name})` : "Changer de CV"}
        </button>
      </div>
      {notice && (
        <p className="flex items-start gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-700">
          <Sparkles size={15} className="mt-0.5 shrink-0" />{notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label>{label("Prénom", "first_name", true)}<input required className={input} value={fields.first_name} onChange={(e) => set("first_name", e.target.value)} /></label>
        <label>{label("Nom", "last_name", true)}<input required className={input} value={fields.last_name} onChange={(e) => set("last_name", e.target.value)} /></label>
        <label>{label("E-mail", "email", true)}<input required type="email" className={input} value={fields.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label>{label("Téléphone", "phone", true)}<input required className={input} value={fields.phone} onChange={(e) => set("phone", e.target.value)} /></label>
        <label>{label("Ville de résidence", "city")}<input className={input} value={fields.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label>{label("Poste actuel / dernier poste", "current_title")}<input className={input} value={fields.current_title} onChange={(e) => set("current_title", e.target.value)} /></label>
        <label>{label("Années d'expérience", "experience_years", true)}
          <input required type="number" min={0} max={60} step={0.5} className={input} value={fields.experience_years}
            onChange={(e) => set("experience_years", Number(e.target.value))} /></label>
        <label>{label("Niveau d'études", "education_level")}
          <select className={input} value={fields.education_level} onChange={(e) => set("education_level", Number(e.target.value))}>
            {Object.entries(EDUCATION_LABELS).map(([k, l]) => <option key={k} value={k}>{k === "0" ? "Sans diplôme / autre" : l}</option>)}
          </select></label>
        <label className="sm:col-span-2">{label("Diplôme le plus élevé", "education")}<input className={input} value={fields.education} onChange={(e) => set("education", e.target.value)} placeholder="Ex. BTS Électrotechnique, Lycée technique de Dakar" /></label>
        <div className="sm:col-span-2">{label("Compétences", "skills")}
          <TagInput value={fields.skills} onChange={(v) => set("skills", v)} placeholder="Ajoutez une compétence puis Entrée"
            suggestions={[...offer.required_skills, ...offer.nice_to_have_skills]} /></div>
        <div>{label("Langues", "languages")}
          <TagInput value={fields.languages} onChange={(v) => set("languages", v)} tone="green" suggestions={offer.languages} /></div>
        <label>{label("Profil LinkedIn", "linkedin")}<input type="url" className={input} value={fields.linkedin} onChange={(e) => set("linkedin", e.target.value)} placeholder="https://linkedin.com/in/…" /></label>
        <label className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700">
          <input type="checkbox" checked={fields.driving_license} onChange={(e) => set("driving_license", e.target.checked)} className="h-4 w-4 accent-[#003c71]" />
          J'ai le permis de conduire {mark("driving_license")}
        </label>
        <label>{label("Disponibilité")}<input className={input} value={fields.availability} onChange={(e) => set("availability", e.target.value)} placeholder="Ex. Immédiate, préavis d'un mois" /></label>
        <label className="sm:col-span-2">{label("Prétentions salariales")}<input className={input} value={fields.salary_expectation} onChange={(e) => set("salary_expectation", e.target.value)} /></label>
      </div>

      {offer.questions.length > 0 && (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <h4 className="text-sm font-bold text-gray-800">Questions</h4>
          {offer.questions.map((q) => {
            const v = fields.answers[q.label] ?? "";
            const setA = (val: string) => set("answers", { ...fields.answers, [q.label]: val });
            return (
              <label key={q.label} className="block">
                {label(q.label, undefined, q.required)}
                {q.type === "yesno" ? (
                  <div className="flex gap-2">
                    {["Oui", "Non"].map((o) => (
                      <button type="button" key={o} onClick={() => setA(o)}
                        className={`rounded-xl border px-4 py-2 text-sm ${v === o ? "border-[#003c71] bg-[#003c71] text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>{o}</button>
                    ))}
                  </div>
                ) : q.type === "choice" ? (
                  <select className={input} value={v} onChange={(e) => setA(e.target.value)}>
                    <option value="">— Choisir —</option>
                    {(q.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : q.type === "number" ? (
                  <input type="number" className={input} value={v} onChange={(e) => setA(e.target.value)} />
                ) : (
                  <textarea rows={2} className={input} value={v} onChange={(e) => setA(e.target.value)} />
                )}
              </label>
            );
          })}
        </div>
      )}

      <label className="block border-t border-gray-100 pt-4">{label("Votre motivation")}
        <textarea rows={4} className={input} value={fields.cover_letter} onChange={(e) => set("cover_letter", e.target.value)}
          placeholder="En quelques lignes, pourquoi ce poste vous intéresse." /></label>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <p className="text-[11px] text-gray-400">En envoyant votre candidature, vous acceptez que Camusat conserve votre CV et vos informations pour ce recrutement.</p>
      <div className="flex justify-end">
        <button type="submit" disabled={sending}
          className="flex items-center gap-2 rounded-xl bg-[#e30613] px-6 py-3 text-sm font-semibold text-white hover:bg-[#c00510] disabled:opacity-50">
          {sending ? <ImSpinner2 className="animate-spin" size={14} /> : <Send size={15} />} Envoyer ma candidature
        </button>
      </div>
    </form>
  );
}

// ── Détail d'une offre ───────────────────────────────────────────────────────
function OfferDetail({ id }: { id: number }) {
  const [offer, setOffer] = useState<PublicJobOffer | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "gone">("loading");

  useEffect(() => {
    publicRecruitmentService.offer(id).then((o) => { setOffer(o); setState("ok"); }).catch(() => setState("gone"));
  }, [id]);

  return (
    <Shell>
      <Link to="/recrutements" className="mb-5 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#003c71]">
        <ArrowLeft size={15} /> Toutes les offres
      </Link>
      {state === "loading" ? (
        <div className="flex justify-center py-20"><ImSpinner2 className="animate-spin text-[#003c71]" size={26} /></div>
      ) : state === "gone" || !offer ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-16 text-center">
          <p className="font-semibold text-gray-600">Cette offre n'est plus disponible.</p>
          <p className="mt-1 text-sm text-gray-400">La date limite de candidature est peut-être dépassée.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
          <article className="space-y-5 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div>
              <h1 className="text-2xl font-bold text-[#003c71]">{offer.title}</h1>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {[offer.contract_type_label + (offer.contract_duration ? ` · ${offer.contract_duration}` : ""), offer.location,
                  offer.work_mode_label, offer.department, offer.positions > 1 ? `${offer.positions} postes` : ""]
                  .filter(Boolean).map((t) => <span key={t} className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{t}</span>)}
              </div>
              <p className="mt-3 text-xs text-gray-500">
                Candidatures jusqu'au <b>{fmt(offer.deadline)}</b>
                {offer.start_date && <> · prise de poste : {fmt(offer.start_date)}</>}
                {offer.salary_range && <> · rémunération : {offer.salary_range}</>}
              </p>
            </div>
            {offer.summary && <section><Lines text={offer.summary} /></section>}
            {offer.missions && <section><h2 className="mb-2 font-bold text-gray-800">Vos missions</h2><Lines text={offer.missions} /></section>}
            {offer.profile && <section><h2 className="mb-2 font-bold text-gray-800">Profil recherché</h2><Lines text={offer.profile} /></section>}
            <section className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
              {offer.min_experience_years > 0 && <p><span className="text-gray-500">Expérience : </span><b>{offer.min_experience_years} an(s) minimum</b></p>}
              {offer.education_level > 0 && <p><span className="text-gray-500">Formation : </span><b>{offer.education_level_label}</b>{offer.education_field && ` en ${offer.education_field}`}</p>}
              {offer.languages.length > 0 && <p><span className="text-gray-500">Langues : </span><b>{offer.languages.join(", ")}</b></p>}
              {offer.driving_license_required && <p><b>Permis de conduire exigé</b></p>}
              {offer.required_skills.length > 0 && (
                <div className="sm:col-span-2"><p className="mb-1.5 text-gray-500">Compétences attendues</p>
                  <div className="flex flex-wrap gap-1.5">{offer.required_skills.map((s) => <span key={s} className="rounded-full bg-[#003c71]/10 px-2.5 py-0.5 text-xs text-[#003c71]">{s}</span>)}
                    {offer.nice_to_have_skills.map((s) => <span key={s} className="rounded-full bg-white px-2.5 py-0.5 text-xs text-gray-600 ring-1 ring-gray-200">{s}</span>)}</div></div>
              )}
            </section>
            {offer.benefits && <section><h2 className="mb-2 font-bold text-gray-800">Avantages</h2><Lines text={offer.benefits} /></section>}
          </article>
          <div className="lg:sticky lg:top-6 lg:self-start"><ApplyForm offer={offer} /></div>
        </div>
      )}
    </Shell>
  );
}

// ── Suivi des candidatures ───────────────────────────────────────────────────
const STATUS_STYLE = {
  REVIEW: { icon: Hourglass, badge: "bg-sky-100 text-sky-700", ring: "border-sky-100" },
  ACCEPTED: { icon: CheckCircle2, badge: "bg-emerald-100 text-emerald-700", ring: "border-emerald-200" },
  REJECTED: { icon: XCircle, badge: "bg-gray-100 text-gray-600", ring: "border-gray-200" },
} as const;

function Timeline({ app }: { app: TrackedApplication }) {
  const decided = app.status !== "REVIEW";
  const steps = [
    { label: "Candidature envoyée", date: app.submitted_at, done: true },
    { label: "Étude du dossier", date: null, done: true, current: !decided },
    { label: decided ? `Décision : ${app.status_label.toLowerCase()}` : "Décision", date: app.decided_at, done: decided },
  ];
  return (
    <ol className="mt-4 grid grid-cols-3 gap-2">
      {steps.map((s, i) => (
        <li key={i} className="text-center">
          <div className={`mx-auto h-1.5 rounded-full ${s.done ? (s.current ? "bg-sky-400 animate-pulse" : "bg-[#003c71]") : "bg-gray-200"}`} />
          <p className={`mt-2 text-[11px] font-semibold ${s.done ? "text-gray-700" : "text-gray-400"}`}>{s.label}</p>
          {s.date && <p className="text-[10px] text-gray-400">{fmt(s.date)}</p>}
        </li>
      ))}
    </ol>
  );
}

function TrackedCard({ app, onForget }: { app: TrackedApplication; onForget?: () => void }) {
  const st = STATUS_STYLE[app.status];
  const Icon = st.icon;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border bg-white p-5 shadow-sm ${st.ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-gray-800">{app.offer.title}</h3>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500">
            <span className="flex items-center gap-1"><MapPin size={12} />{app.offer.location}</span>
            <span>{CONTRACT_LABELS[app.offer.contract_type]}</span>
            <span>Envoyée le {fmt(app.submitted_at)}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${st.badge}`}>
            <Icon size={13} />{app.status_label}
          </span>
          {onForget && (
            <button onClick={onForget} aria-label="Retirer de cet appareil" title="Retirer de cet appareil"
              className="rounded-lg p-1 text-gray-300 hover:bg-gray-50 hover:text-gray-500"><X size={14} /></button>
          )}
        </div>
      </div>
      <Timeline app={app} />
      <p className="mt-4 text-sm text-gray-600">{app.status_text}</p>
      {app.message && (
        <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 px-3 py-2 text-sm text-gray-700">
          <span className="block text-[11px] font-semibold text-gray-500">Message de l'équipe RH</span>{app.message}
        </p>
      )}
    </motion.div>
  );
}

function TrackPage() {
  const [apps, setApps] = useState<TrackedApplication[] | null>(null);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    // Lien personnel reçu par e-mail : /recrutements/suivi?t=<jeton> → mémorisé puis retiré de l'adresse
    const params = new URLSearchParams(window.location.search);
    const fromLink = params.get("t");
    if (fromLink) {
      savedApplications.add(fromLink);
      window.history.replaceState(null, "", window.location.pathname);
    }
    Promise.all(savedApplications.list().map((t) => publicRecruitmentService.track(t).catch((e) => {
      if (e?.response?.status === 404) savedApplications.remove(t);
      return null;
    }))).then((r) => setApps(
      r.filter((x): x is TrackedApplication => !!x)
        .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)),
    ));
  }, []);

  const sendLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return toast.error("Saisissez l'adresse e-mail utilisée pour postuler.");
    setSending(true);
    try {
      toast.success((await publicRecruitmentService.resendCodes(email.trim())).message, { duration: 7000 });
      setEmail("");
    } catch (err) {
      toast.error(String(apiError(err, "Envoi impossible, réessayez plus tard.")));
    } finally {
      setSending(false);
    }
  };

  return (
    <Shell>
      <Link to="/recrutements" className="mb-5 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#003c71]">
        <ArrowLeft size={15} /> Toutes les offres
      </Link>
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#003c71]">Mes candidatures</h1>
          <p className="mt-1 text-sm text-gray-500">L'état de vos candidatures, mis à jour dès que l'équipe RH avance sur votre dossier.</p>
        </div>

        {apps === null ? (
          <div className="flex justify-center py-16"><ImSpinner2 className="animate-spin text-[#003c71]" size={26} /></div>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-12 text-center">
            <ClipboardList size={30} className="mx-auto mb-3 text-gray-300" />
            <p className="font-semibold text-gray-600">Aucune candidature sur cet appareil</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-gray-400">
              Vos candidatures s'affichent ici automatiquement. Vous avez postulé depuis un autre appareil ?
              Ouvrez le lien de suivi reçu par e-mail.
            </p>
            <Link to="/recrutements" className="mt-4 inline-block text-sm font-semibold text-[#e30613] hover:underline">Voir les offres en cours →</Link>
          </div>
        ) : (
          apps.map((a) => (
            <TrackedCard key={a.tracking_token} app={a} onForget={() => {
              savedApplications.remove(a.tracking_token);
              setApps((l) => (l || []).filter((x) => x.tracking_token !== a.tracking_token));
            }} />
          ))
        )}

        {apps !== null && (
          <form onSubmit={sendLinks} className="flex flex-col gap-2 rounded-2xl bg-white/60 px-4 py-3 text-xs text-gray-500 ring-1 ring-gray-100 sm:flex-row sm:items-center">
            <span className="flex items-center gap-1.5 sm:flex-1"><Mail size={13} />Lien de suivi perdu ? Recevez-le à nouveau par e-mail :</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com"
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#003c71]" />
            <button type="submit" disabled={sending}
              className="flex items-center justify-center gap-1 rounded-lg bg-[#003c71] px-3 py-1.5 font-semibold text-white disabled:opacity-50">
              {sending ? <ImSpinner2 className="animate-spin" size={11} /> : <Send size={12} />} Envoyer
            </button>
          </form>
        )}
      </div>
    </Shell>
  );
}

export default function RecruitmentPublicPage() {
  const { id } = useParams();
  return (
    <AnimatePresence mode="wait">
      {id === "suivi" ? <TrackPage key="suivi" />
        : id ? <OfferDetail key={id} id={Number(id)} /> : <OfferList key="list" />}
    </AnimatePresence>
  );
}
