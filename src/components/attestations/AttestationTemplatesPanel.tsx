// src/components/attestations/AttestationTemplatesPanel.tsx
import { useEffect, useRef, useState } from "react";
// useRef conservé pour TemplateCard (fileRef) et StampCard (fileInputRef)
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload, Trash2, Download, FileText, CheckCircle,
  HelpCircle, X, ChevronDown, ChevronUp, AlertTriangle,
} from "lucide-react";
import { ImSpinner2 } from "react-icons/im";
import toast from "react-hot-toast";
import {
  templateService,
  attestationStampService, AttestationStamp,
  attestationModelService,
} from "@/services/attestationService";

/** Bouton de téléchargement d'un modèle Camusat (Word, cachet ou .zip). */
function ModelDownloadButton({ modelKey, label, title }: { modelKey: string; label: string; title: string }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      await attestationModelService.download(modelKey);
    } catch {
      toast.error("Téléchargement impossible.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      onClick={download}
      disabled={busy}
      title={title}
      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-[#003c71] transition disabled:opacity-60"
    >
      {busy ? <ImSpinner2 className="animate-spin" size={12} /> : <Download size={12} />}
      {label}
    </button>
  );
}
import { AttestationTemplate, AttestationDocumentType, TemplatePlaceholder, DOC_TYPE_LABELS } from "@/types/attestation";

const DOC_TYPES: AttestationDocumentType[] = [
  "ATTESTATION_TRAVAIL_CDI",
  "ATTESTATION_TRAVAIL_CDD",
  "ATTESTATION_CONGES",
  "DOMICILIATION_CDI",
  "DOMICILIATION_CDD",
];

const DOC_ICONS: Record<AttestationDocumentType, string> = {
  ATTESTATION_TRAVAIL_CDI: "📄",
  ATTESTATION_TRAVAIL_CDD: "📄",
  ATTESTATION_CONGES:      "🏖️",
  DOMICILIATION_CDI:       "🏦",
  DOMICILIATION_CDD:       "🏦",
};

function fmtSize(bytes: number) {
  if (bytes < 1024)       return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("fr-FR", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

// ─── Carte par type de document ───────────────────────────────────────────────

interface TemplateCardProps {
  docType:      AttestationDocumentType;
  template:     AttestationTemplate | null;
  onUploaded:   (t: AttestationTemplate) => void;
  onDeleted:    (id: number) => void;
  /** Un modèle Word Camusat est fourni pour ce type */
  hasModel?:    boolean;
}

function TemplateCard({ docType, template, onUploaded, onDeleted, hasModel }: TemplateCardProps) {
  const [uploading, setUploading] = useState(false);
  const [deleting,  setDeleting]  = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".docx") && !file.name.toLowerCase().endsWith(".doc")) {
      toast.error("Seuls les fichiers .doc et .docx sont acceptés.");
      return;
    }
    setUploading(true);
    try {
      const t = await templateService.upload(docType, file);
      onUploaded(t);
      toast.success(`Template « ${DOC_TYPE_LABELS[docType]} » mis à jour !`);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Erreur lors de l'upload");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDelete = async () => {
    if (!template) return;
    setDeleting(true);
    try {
      await templateService.delete(template.id);
      onDeleted(template.id);
      toast.success("Template supprimé.");
      setConfirmDel(false);
    } catch {
      toast.error("Erreur lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={`rounded-2xl border transition ${
      template
        ? "border-emerald-200 bg-emerald-50/40"
        : "border-gray-200 bg-white"
    }`}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4">
        <span className="text-2xl select-none">{DOC_ICONS[docType]}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-800 truncate">
            {DOC_TYPE_LABELS[docType]}
          </p>
          {template ? (
            <p className="text-xs text-emerald-700 mt-0.5 flex items-center gap-1">
              <CheckCircle size={11} className="shrink-0" />
              Template actif · mis à jour le {fmtDate(template.uploaded_at)}
            </p>
          ) : (
            <p className="text-xs text-gray-400 mt-0.5">Aucun template — génération reportlab utilisée</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {hasModel && (
            <ModelDownloadButton
              modelKey={docType}
              label="Modèle Word"
              title="Télécharger le modèle Word Camusat à compléter puis importer"
            />
          )}
          {template?.template_url && (
            <a
              href={template.template_url}
              download
              title="Télécharger le template actuel"
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-gray-500 hover:text-[#003c71] transition"
            >
              <Download size={14} />
            </a>
          )}

          {template && !confirmDel && (
            <button
              onClick={() => setConfirmDel(true)}
              title="Supprimer le template"
              className="p-2 rounded-lg bg-white border border-red-100 hover:bg-red-50 text-red-400 hover:text-red-600 transition"
            >
              <Trash2 size={14} />
            </button>
          )}

          {confirmDel && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1 px-2.5 py-1 bg-red-500 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition disabled:opacity-60"
              >
                {deleting ? <ImSpinner2 className="animate-spin" size={11} /> : <Trash2 size={11} />}
                Supprimer
              </button>
              <button
                onClick={() => setConfirmDel(false)}
                className="px-2.5 py-1 border border-gray-200 rounded-lg text-xs text-gray-600 hover:bg-gray-50 transition"
              >
                Annuler
              </button>
            </div>
          )}

          {/* Upload */}
          <input
            ref={fileRef}
            type="file"
            accept=".doc,.docx"
            className="hidden"
            onChange={handleFile}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
              template
                ? "bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                : "bg-[#003c71] text-white hover:bg-[#003c71]/90"
            }`}
          >
            {uploading
              ? <ImSpinner2 className="animate-spin" size={12} />
              : <Upload size={12} />
            }
            {template ? "Remplacer" : "Uploader"}
          </button>
        </div>
      </div>

      {/* Détails si template existant */}
      {template && (
        <div className="border-t border-emerald-100 px-5 py-2.5 flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <FileText size={11} />
            {template.original_filename}
          </span>
          <span>{fmtSize(template.file_size)}</span>
          {template.uploaded_by && (
            <span>par {template.uploaded_by}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Cachet de l'entreprise (PDF, apposé automatiquement sur les documents) ──

function StampCard({ hasModel, hasSignedModel }: { hasModel?: boolean; hasSignedModel?: boolean }) {
  const [stamp,    setStamp]    = useState<AttestationStamp | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    attestationStampService.get()
      .then(setStamp)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const allowed = ["application/pdf", "image/png", "image/jpeg"];
    const allowedExt = [".pdf", ".png", ".jpg", ".jpeg"];
    if (!allowed.includes(file.type) && !allowedExt.some(e => file.name.toLowerCase().endsWith(e))) {
      toast.error("Le cachet doit être un fichier PDF ou PNG.");
      return;
    }
    setSaving(true);
    try {
      const updated = await attestationStampService.upload(file);
      setStamp(updated);
      toast.success("Cachet enregistré ! Il sera apposé automatiquement sur les prochains documents générés.");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Erreur lors de l'enregistrement du cachet");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await attestationStampService.delete();
      setStamp(null);
      toast.success("Cachet supprimé.");
    } catch {
      toast.error("Erreur lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={`transition ${stamp ? "bg-emerald-50/40" : "bg-white"}`}>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <span className="text-2xl select-none">🟦</span>
        <div className="flex-1 min-w-[220px]">
          <p className="text-sm font-semibold text-gray-800 truncate">Cachet de l'entreprise</p>
          {loading ? (
            <p className="text-xs text-gray-400 mt-0.5">Chargement…</p>
          ) : stamp ? (
            <p className="text-xs text-emerald-700 mt-0.5 flex items-center gap-1">
              <CheckCircle size={11} className="shrink-0" />
              Enregistré le {fmtDate(stamp.uploaded_at)} — apposé automatiquement sur tous
              les documents générés
            </p>
          ) : (
            <p className="text-xs text-gray-400 mt-0.5">
              Téléversez le cachet de l'entreprise (PDF, PNG ou JPEG) : il sera apposé
              automatiquement sur tous les documents d'attestation générés.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {stamp && (
            <a
              href={stamp.image ?? stamp.file_url ?? "#"}
              {...(stamp.image ? { download: "Cachet Camusat.png" } : { target: "_blank", rel: "noreferrer" })}
              title="Télécharger le cachet importé"
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-gray-500 hover:text-gray-700 transition"
            >
              <Download size={14} />
            </a>
          )}
          {stamp && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              title="Supprimer le cachet"
              className="p-2 rounded-lg bg-white border border-red-100 hover:bg-red-50 text-red-400 hover:text-red-600 transition disabled:opacity-60"
            >
              {deleting ? <ImSpinner2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
            </button>
          )}
          {hasModel && (
            <ModelDownloadButton
              modelKey="CACHET"
              label="Cachet PNG"
              title="Télécharger le cachet Camusat (PNG transparent)"
            />
          )}
          {hasSignedModel && (
            <ModelDownloadButton
              modelKey="CACHET_SIGNATURE"
              label="Cachet + signature"
              title="Télécharger le cachet avec la signature du Directeur Général (PNG transparent)"
            />
          )}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
              stamp
                ? "bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                : "bg-[#003c71] text-white hover:bg-[#003c71]/90"
            }`}
          >
            {saving ? <ImSpinner2 className="animate-spin" size={12} /> : <Upload size={12} />}
            {stamp ? "Remplacer" : "Téléverser"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}

// ─── Guide des variables ──────────────────────────────────────────────────────

function PlaceholdersGuide({ placeholders }: { placeholders: TemplatePlaceholder[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50 overflow-hidden">
      <button
        onClick={() => setOpen(p => !p)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left"
      >
        <HelpCircle size={18} className="text-blue-600 shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-blue-800">
            Guide des variables disponibles
          </p>
          <p className="text-xs text-blue-600 mt-0.5">
            Utilisez ces variables dans vos templates Word pour insérer les données de l'employé automatiquement
          </p>
        </div>
        {open ? <ChevronUp size={16} className="text-blue-500" /> : <ChevronDown size={16} className="text-blue-500" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-4 border-t border-blue-200">
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                {placeholders.map(p => (
                  <div key={p.variable} className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-blue-100">
                    <code className="text-xs font-mono font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-lg shrink-0">
                      {p.variable}
                    </code>
                    <span className="text-xs text-gray-600 truncate">{p.description}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
                <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">
                  Écrivez les variables <strong>exactement</strong> comme indiqué, entre doubles accolades.
                  Exemple : <code className="font-mono">{"{{PRENOM}}"}</code> sera remplacé par le prénom de l'employé.
                  Les formats <strong>.doc</strong> et <strong>.docx</strong> sont acceptés.
                  La conversion en PDF nécessite <strong>LibreOffice</strong> installé sur le serveur.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Panneau principal ────────────────────────────────────────────────────────

export default function AttestationTemplatesPanel() {
  const [templates,    setTemplates]    = useState<AttestationTemplate[]>([]);
  const [placeholders, setPlaceholders] = useState<TemplatePlaceholder[]>([]);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loading,      setLoading]      = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [tpls, phs, models] = await Promise.all([
          templateService.getAll(),
          templateService.getPlaceholders(),
          attestationModelService.available().catch(() => [] as string[]),
        ]);
        setTemplates(tpls);
        setPlaceholders(phs);
        setAvailableModels(models);
      } catch {
        toast.error("Erreur chargement des templates");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const templateByType = (dt: AttestationDocumentType) =>
    templates.find(t => t.document_type === dt) ?? null;

  const handleUploaded = (t: AttestationTemplate) => {
    setTemplates(prev => {
      const without = prev.filter(x => x.document_type !== t.document_type);
      return [...without, t];
    });
  };

  const handleDeleted = (id: number) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <ImSpinner2 className="animate-spin text-[#003c71]" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Cachet de l'entreprise */}
      <div className="rounded-2xl border border-gray-200 overflow-hidden">
        <StampCard
          hasModel={availableModels.includes("CACHET")}
          hasSignedModel={availableModels.includes("CACHET_SIGNATURE")}
        />
      </div>

      {/* Guide variables */}
      <PlaceholdersGuide placeholders={placeholders} />

      {/* Modèles de documents */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <h3 className="text-sm font-semibold text-gray-700">Modèles de documents</h3>
          {availableModels.length > 0 && (
            <ModelDownloadButton
              modelKey="ALL"
              label="Tout télécharger (.zip)"
              title="Tous les modèles Word Camusat, le cachet et le cachet avec signature"
            />
          )}
        </div>
        {DOC_TYPES.map(dt => (
          <TemplateCard
            key={dt}
            docType={dt}
            template={templateByType(dt)}
            onUploaded={handleUploaded}
            onDeleted={handleDeleted}
            hasModel={availableModels.includes(dt)}
          />
        ))}
      </div>
    </div>
  );
}
