import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Briefcase, CalendarClock, Copy, ExternalLink, Lock, MapPin, Pencil, Plus, Send, Trash2, UserCheck, Users,
} from "lucide-react";
import { ImSpinner2 } from "react-icons/im";
import toast from "react-hot-toast";
import AppLayout from "@/layouts/AppLayout";
import OfferForm from "@/components/recruitment/OfferForm";
import ApplicationsReview from "@/components/recruitment/ApplicationsReview";
import { CONTRACT_LABELS, apiError, recruitmentService, type JobOffer } from "@/services/recruitmentService";

type View = { mode: "list" } | { mode: "form"; offer: JobOffer | null } | { mode: "review"; offer: JobOffer };

function fmt(d: string) {
  return new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function StatusBadge({ offer }: { offer: JobOffer }) {
  const expired = offer.status === "PUBLISHED" && !offer.is_open;
  const [cls, label] = expired ? ["bg-gray-100 text-gray-600", "Expirée"]
    : offer.status === "PUBLISHED" ? ["bg-emerald-100 text-emerald-700", "En ligne"]
    : offer.status === "CLOSED" ? ["bg-gray-100 text-gray-600", "Clôturée"]
    : ["bg-amber-100 text-amber-700", "Brouillon"];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}

export default function RhRecruitmentPage() {
  const [offers, setOffers] = useState<JobOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>({ mode: "list" });

  const load = useCallback(() => {
    return recruitmentService.offers()
      .then(setOffers)
      .catch((e) => toast.error(apiError(e, "Chargement des offres impossible.")))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const publicUrl = `${window.location.origin}/recrutements`;
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); load(); } catch (e) { toast.error(apiError(e)); }
  };

  const toReview = offers.reduce((n, o) => n + o.shortlisted_count, 0);
  const online = offers.filter((o) => o.is_open).length;

  return (
    <AppLayout>
      <div className="px-4 pb-10 md:px-6">
        {view.mode === "form" && (
          <OfferForm offer={view.offer} onClose={() => setView({ mode: "list" })}
            onSaved={() => { setView({ mode: "list" }); load(); }} />
        )}
        {view.mode === "review" ? (
          <ApplicationsReview offer={view.offer} onBack={() => { setView({ mode: "list" }); load(); }} onChanged={load} />
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-[#003c71] p-2.5 text-white"><Briefcase size={20} /></div>
                <div>
                  <h1 className="text-2xl font-bold text-[#003c71]">Recrutement</h1>
                  <p className="text-sm text-gray-500">Offres d'emploi et CV présélectionnés automatiquement</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => { navigator.clipboard?.writeText(publicUrl); toast.success("Lien de la page Recrutements copié."); }}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
                  <Copy size={15} /> Copier le lien public
                </button>
                <a href="/recrutements" target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
                  <ExternalLink size={15} /> Voir la page publique
                </a>
                <button onClick={() => setView({ mode: "form", offer: null })}
                  className="flex items-center gap-2 rounded-xl bg-[#003c71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#002d56]">
                  <Plus size={16} /> Nouvelle offre
                </button>
              </div>
            </motion.div>

            {!loading && offers.length > 0 && (
              <div className="mb-6 grid grid-cols-3 gap-3">
                {[
                  { label: "Offres en ligne", value: online },
                  { label: "CV à traiter", value: toReview },
                  { label: "Candidats validés", value: offers.reduce((n, o) => n + o.accepted_count, 0) },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-gray-100 bg-white p-4 text-center shadow-sm">
                    <p className="text-2xl font-bold text-[#003c71]">{s.value}</p>
                    <p className="text-xs text-gray-500">{s.label}</p>
                  </div>
                ))}
              </div>
            )}

            {loading ? (
              <div className="flex justify-center py-24"><ImSpinner2 className="animate-spin text-[#003c71]" size={28} /></div>
            ) : offers.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 bg-white py-20 text-center">
                <Briefcase size={30} className="mb-3 text-gray-300" />
                <p className="font-semibold text-gray-500">Aucune offre pour le moment</p>
                <p className="mb-4 text-sm text-gray-400">Créez une offre : elle sera publiée sur la page Recrutements.</p>
                <button onClick={() => setView({ mode: "form", offer: null })}
                  className="flex items-center gap-2 rounded-xl bg-[#003c71] px-4 py-2 text-sm font-semibold text-white">
                  <Plus size={16} /> Créer une offre
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {offers.map((o, i) => (
                  <motion.div key={o.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                    className="flex flex-col rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-gray-800">{o.title}</h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                          <span className="flex items-center gap-1"><MapPin size={12} />{o.location || "—"}</span>
                          <span>{CONTRACT_LABELS[o.contract_type]}</span>
                          <span className="flex items-center gap-1"><CalendarClock size={12} />Jusqu'au {fmt(o.deadline)}</span>
                        </p>
                      </div>
                      <StatusBadge offer={o} />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-gray-50 py-2"><p className="text-lg font-bold text-gray-700">{o.received_count}</p><p className="text-[11px] text-gray-500">Reçues</p></div>
                      <div className="rounded-xl bg-sky-50 py-2"><p className="text-lg font-bold text-sky-700">{o.shortlisted_count}</p><p className="text-[11px] text-sky-700/80">À traiter</p></div>
                      <div className="rounded-xl bg-emerald-50 py-2"><p className="text-lg font-bold text-emerald-700">{o.accepted_count}</p><p className="text-[11px] text-emerald-700/80">Validées</p></div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                      <button onClick={() => setView({ mode: "review", offer: o })}
                        className="flex items-center gap-1.5 rounded-xl bg-[#003c71] px-3 py-2 text-xs font-semibold text-white hover:bg-[#002d56]">
                        <UserCheck size={14} /> Revoir les CV
                      </button>
                      <button onClick={() => setView({ mode: "form", offer: o })}
                        className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-xs text-gray-600 hover:bg-gray-50">
                        <Pencil size={13} /> Modifier
                      </button>
                      {o.status !== "PUBLISHED" && (
                        <button onClick={() => act(() => recruitmentService.publish(o.id), "Offre publiée.")}
                          className="flex items-center gap-1.5 rounded-xl border border-emerald-200 px-3 py-2 text-xs text-emerald-700 hover:bg-emerald-50">
                          <Send size={13} /> Publier
                        </button>
                      )}
                      {o.status === "PUBLISHED" && (
                        <button onClick={() => act(() => recruitmentService.close(o.id), "Offre clôturée : elle n'est plus visible.")}
                          className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-xs text-gray-600 hover:bg-gray-50">
                          <Lock size={13} /> Clôturer
                        </button>
                      )}
                      {o.received_count === 0 && (
                        <button onClick={() => window.confirm(`Supprimer l'offre « ${o.title} » ?`) && act(() => recruitmentService.remove(o.id), "Offre supprimée.")}
                          className="ml-auto rounded-xl p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Supprimer l'offre">
                          <Trash2 size={15} />
                        </button>
                      )}
                      {o.received_count > 0 && (
                        <span className="ml-auto flex items-center gap-1 text-[11px] text-gray-400">
                          <Users size={12} />{o.received_count - o.shortlisted_count - o.accepted_count - o.rejected_count} écartée(s) par le tri
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
