// src/services/attestationService.ts
import axios from "axios";
import { AttestationRequest, AttestationDocumentType, AttestationTemplate, TemplatePlaceholder, AttestationHistory } from "@/types/attestation";

import { BASE_URL } from "@/api/baseUrl";
const API      = `${BASE_URL}/api/employees/attestations`;

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("access_token")}`,
});

export const attestationService = {
  // ── Lecture ─────────────────────────────────────────────────────────────────
  getAll: async (params?: { status?: string; employee_id?: number }): Promise<AttestationRequest[]> => {
    const res = await axios.get<AttestationRequest[]>(API + "/", {
      headers: authHeaders(),
      params,
    });
    return res.data;
  },

  getMine: async (params?: { employee_id?: number }): Promise<AttestationRequest[]> => {
    const res = await axios.get<AttestationRequest[]>(API + "/", {
      headers: authHeaders(),
      params,
    });
    return res.data;
  },

  // ── Création ─────────────────────────────────────────────────────────────────
  create: async (payload: {
    document_type: AttestationDocumentType;
    extra_data?:   Record<string, string>;
    employee?:     number;   // RH only
  }): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(API + "/", payload, {
      headers: authHeaders(),
    });
    return res.data;
  },

  // ── Actions RH ───────────────────────────────────────────────────────────────
  /** Génère un aperçu du PDF (sans envoi email, sans clore la demande). */
  generate: async (id: number, notes?: string): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/generate/`,
      { notes: notes || "" },
      { headers: authHeaders() },
    );
    return res.data;
  },

  /** Valide l'aperçu généré et l'envoie par email à l'employé. */
  validate: async (id: number, notes?: string): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/validate/`,
      { notes: notes || "" },
      { headers: authHeaders() },
    );
    return res.data;
  },

  reject: async (id: number, notes: string): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/reject/`,
      { notes },
      { headers: authHeaders() },
    );
    return res.data;
  },

  regenerate: async (id: number): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/regenerate/`,
      {},
      { headers: authHeaders() },
    );
    return res.data;
  },

  /** Aperçu PNG (base64) de la dernière page du PDF généré. no_stamp=true → sans cachet. */
  getPreviewImage: async (id: number, noStamp = false): Promise<{
    image: string; page_width: number; page_height: number; page_index: number; page_count: number;
  }> => {
    const res = await axios.get(`${API}/${id}/preview-image/`, {
      headers: authHeaders(),
      params: noStamp ? { no_stamp: "1" } : undefined,
    });
    return res.data;
  },

  /** Appose la signature de l'utilisateur connecté sur le PDF généré (glisser-déposer). */
  applySignature: async (
    id: number,
    pos: { x: number; y: number; width: number; page?: number },
  ): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/apply-signature/`,
      pos,
      { headers: authHeaders() },
    );
    return res.data;
  },

  /** Annule un document généré non encore envoyé : la demande repasse « En attente ». */
  cancelGeneration: async (id: number, notes?: string): Promise<AttestationRequest> => {
    const res = await axios.post<AttestationRequest>(
      `${API}/${id}/cancel-generation/`,
      { notes: notes || "" },
      { headers: authHeaders() },
    );
    return res.data;
  },

  delete: async (id: number): Promise<void> => {
    await axios.delete(`${API}/${id}/`, { headers: authHeaders() });
  },

  getHistory: async (id: number): Promise<AttestationHistory[]> => {
    const res = await axios.get<AttestationHistory[]>(`${API}/${id}/history/`, {
      headers: authHeaders(),
    });
    return res.data;
  },
};

// ── Modèles Word Camusat fournis avec l'application (et cachet) ─────────────

const MODELS_API = `${BASE_URL}/api/employees/attestation-models`;

export const MODEL_FILENAMES: Record<string, string> = {
  ATTESTATION_TRAVAIL_CDI: "Attestation de travail - CDI.docx",
  ATTESTATION_TRAVAIL_CDD: "Attestation de travail - CDD.docx",
  ATTESTATION_CONGES:      "Attestation de congés.docx",
  DOMICILIATION_CDI:       "Domiciliation de salaire - CDI.docx",
  DOMICILIATION_CDD:       "Domiciliation de salaire - CDD.docx",
  CACHET:                  "Cachet Camusat.png",
  CACHET_SIGNATURE:        "Cachet et signature Camusat.png",
  ALL:                     "Modeles attestations Camusat.zip",
};

export const attestationModelService = {
  /** Clés des modèles disponibles pour le pays (types de document, CACHET). */
  available: async (): Promise<string[]> => {
    const res = await axios.get<{ available: string[] }>(`${MODELS_API}/`, { headers: authHeaders() });
    return res.data.available ?? [];
  },

  /** Télécharge un modèle (type de document), le cachet (CACHET) ou tout en .zip (ALL). */
  download: async (key: string): Promise<void> => {
    const res = await axios.get(`${MODELS_API}/${key}/`, { headers: authHeaders(), responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = MODEL_FILENAMES[key] ?? `${key}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

// ── Gestion des templates de documents ──────────────────────────────────────

const TEMPLATE_API = `${BASE_URL}/api/employees/attestation-templates`;

export const templateService = {
  getAll: async (): Promise<AttestationTemplate[]> => {
    const res = await axios.get<AttestationTemplate[]>(TEMPLATE_API + "/", {
      headers: authHeaders(),
    });
    return res.data;
  },

  upload: async (documentType: AttestationDocumentType, file: File): Promise<AttestationTemplate> => {
    const formData = new FormData();
    formData.append("document_type",  documentType);
    formData.append("template_file",  file);
    const res = await axios.post<AttestationTemplate>(TEMPLATE_API + "/", formData, {
      headers: { ...authHeaders(), "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  delete: async (id: number): Promise<void> => {
    await axios.delete(`${TEMPLATE_API}/${id}/`, { headers: authHeaders() });
  },

  getPlaceholders: async (): Promise<TemplatePlaceholder[]> => {
    const res = await axios.get<TemplatePlaceholder[]>(
      `${BASE_URL}/api/employees/attestation-template-placeholders/`,
      { headers: authHeaders() },
    );
    return res.data;
  },
};

// ── Signature RH (glisser-déposer sur les attestations) ──────────────────────

export interface AttestationSignature {
  id:          number;
  image_url:   string | null;
  uploaded_at: string;
}

const SIGNATURE_API = `${BASE_URL}/api/employees/attestation-signature`;

export const attestationSignatureService = {
  get: async (): Promise<AttestationSignature | null> => {
    const res = await axios.get(`${SIGNATURE_API}/`, { headers: authHeaders() });
    return res.data;
  },

  upload: async (file: File): Promise<AttestationSignature> => {
    const formData = new FormData();
    formData.append("image", file);
    const res = await axios.post<AttestationSignature>(`${SIGNATURE_API}/`, formData, {
      headers: { ...authHeaders(), "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  delete: async (): Promise<void> => {
    await axios.delete(`${SIGNATURE_API}/`, { headers: authHeaders() });
  },
};

// ── Cachet de l'entreprise (PDF, apposé automatiquement sur les attestations) ─

export interface AttestationStamp {
  id:          number;
  file_url:    string | null;
  /** Cachet en data URI PNG/JPEG (aperçu fiable, indépendant de /media/) */
  image?:      string | null;
  pos_x:       number;
  pos_y:       number;
  width:       number;
  uploaded_by: string;
  uploaded_at: string;
}

const STAMP_API = `${BASE_URL}/api/employees/attestation-stamp`;

export const attestationStampService = {
  get: async (): Promise<AttestationStamp | null> => {
    const res = await axios.get(`${STAMP_API}/`, { headers: authHeaders() });
    return res.data;
  },

  upload: async (file: File): Promise<AttestationStamp> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await axios.post<AttestationStamp>(`${STAMP_API}/`, formData, {
      headers: { ...authHeaders(), "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  /** Met à jour uniquement la position du cachet (sans re-uploader le fichier). */
  updatePosition: async (pos_x: number, pos_y: number, width: number): Promise<AttestationStamp> => {
    const formData = new FormData();
    formData.append("pos_x", String(pos_x));
    formData.append("pos_y", String(pos_y));
    formData.append("width", String(width));
    const res = await axios.post<AttestationStamp>(`${STAMP_API}/`, formData, {
      headers: { ...authHeaders(), "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  delete: async (): Promise<void> => {
    await axios.delete(`${STAMP_API}/`, { headers: authHeaders() });
  },
};

// ── Profil employé pour pré-remplissage ──────────────────────────────────────
export interface AttestationProfile {
  prenom:          string;
  nom:             string;
  sexe:            string;
  date_naissance:  string;
  lieu_naissance:  string;
  numero_piece:    string;
  type_contrat:    string;
  date_embauche:   string;
  date_fin_cdd:    string;
  fonction:        string;
  banque:          string;
  rib:             string;
}

export const getAttestationProfile = async (): Promise<AttestationProfile> => {
  const res = await axios.get<AttestationProfile>(
    `${BASE_URL}/api/employees/attestation-profile/`,
    { headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` } },
  );
  return res.data;
};
