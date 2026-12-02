import type { Locale } from "../i18n";
import type { IdentityType, ProofType } from "../campaign-proof";
type Copy = {
  identityLabel: string; required: string; supporting: string; hint: string; add: string; remove: string; saved: string; missing: string;
  identity: Record<IdentityType, string>; evidence: Record<ProofType, string>;
};
export const campaignProof: Record<Locale, Copy> = {
  en: {
    identityLabel: "Identity document", required: "Your photo ID and a selfie holding it are required.",
    supporting: "Supporting proof", hint: "Choose the documents you can provide for this campaign. Supporting proof is optional and stays private.",
    add: "Add a photo or PDF", remove: "Remove document", saved: "Other saved documents", missing: "A supporting file is missing. Upload it again or remove it.",
    identity: { government_id: "Government-issued photo ID", national_id: "National identity card", passport: "Passport", drivers_license: "Driver’s license", residence_permit: "Residence permit with photo" },
    evidence: { authorization: "Permission from the person or group you are helping", relationship: "Proof of relationship or guardianship", organization_registration: "Organization registration", medical: "Medical bill, treatment estimate or hospital letter", education: "School letter, enrollment record or fee invoice", funeral: "Funeral invoice or death certificate", damage: "Damage photos, incident report or repair estimate", budget: "Budget or cost estimate", invoice: "Invoice or receipt", residency: "Proof of address or housing", legal: "Legal or immigration document", project_plan: "Project plan or letter from the community", other: "Other supporting document" },
  },
  fr: {
    identityLabel: "Pièce d’identité", required: "Votre pièce d’identité avec photo et un selfie où vous la tenez sont obligatoires.",
    supporting: "Justificatifs", hint: "Choisissez les documents que vous pouvez fournir pour cette campagne. Ces justificatifs sont facultatifs et restent privés.",
    add: "Ajouter une photo ou un PDF", remove: "Retirer le document", saved: "Autres documents enregistrés", missing: "Un justificatif est introuvable. Ajoutez-le à nouveau ou retirez-le.",
    identity: { government_id: "Pièce d’identité officielle avec photo", national_id: "Carte nationale d’identité", passport: "Passeport", drivers_license: "Permis de conduire", residence_permit: "Titre de séjour avec photo" },
    evidence: { authorization: "Autorisation de la personne ou du groupe aidé", relationship: "Justificatif du lien familial ou de tutelle", organization_registration: "Enregistrement de l’organisation", medical: "Facture médicale, devis de soins ou lettre de l’hôpital", education: "Lettre de l’école, inscription ou facture de scolarité", funeral: "Facture funéraire ou acte de décès", damage: "Photos des dégâts, rapport d’incident ou devis de réparation", budget: "Budget ou estimation des coûts", invoice: "Facture ou reçu", residency: "Justificatif d’adresse ou de logement", legal: "Document juridique ou d’immigration", project_plan: "Plan du projet ou lettre de la communauté", other: "Autre justificatif" },
  },
  ht: {
    identityLabel: "Pyès idantite", required: "Pyès idantite ou ki gen foto ak yon selfi kote ou kenbe l obligatwa.",
    supporting: "Lòt prèv", hint: "Chwazi dokiman ou ka bay pou kanpay sa a. Lòt prèv sa yo pa obligatwa epi yo rete prive.",
    add: "Ajoute yon foto oswa PDF", remove: "Retire dokiman an", saved: "Lòt dokiman ki anrejistre", missing: "Gen yon dokiman ki manke. Voye l ankò oswa retire l.",
    identity: { government_id: "Pyès idantite ofisyèl ki gen foto", national_id: "Kat idantite nasyonal", passport: "Paspò", drivers_license: "Lisans kondwi", residence_permit: "Kat rezidans ki gen foto" },
    evidence: { authorization: "Pèmisyon moun oswa gwoup w ap ede a", relationship: "Prèv relasyon oswa responsablite legal", organization_registration: "Anrejistreman òganizasyon an", medical: "Bòdwo medikal, estimasyon tretman oswa lèt lopital", education: "Lèt lekòl, prèv enskripsyon oswa bòdwo lekòl", funeral: "Bòdwo antèman oswa sètifika lanmò", damage: "Foto dega, rapò ensidan oswa estimasyon reparasyon", budget: "Bidjè oswa estimasyon depans", invoice: "Bòdwo oswa resi", residency: "Prèv adrès oswa lojman", legal: "Dokiman legal oswa imigrasyon", project_plan: "Plan pwojè oswa lèt kominote a", other: "Lòt dokiman kòm prèv" },
  },
  es: {
    identityLabel: "Documento de identidad", required: "Son obligatorios tu documento con foto y una selfie sosteniéndolo.",
    supporting: "Documentos de respaldo", hint: "Elige los documentos que puedes aportar para esta campaña. Son opcionales y permanecen privados.",
    add: "Añadir una foto o PDF", remove: "Quitar documento", saved: "Otros documentos guardados", missing: "Falta un documento. Súbelo otra vez o quítalo.",
    identity: { government_id: "Documento oficial con foto", national_id: "Documento nacional de identidad", passport: "Pasaporte", drivers_license: "Licencia de conducir", residence_permit: "Permiso de residencia con foto" },
    evidence: { authorization: "Permiso de la persona o del grupo que ayudas", relationship: "Prueba de parentesco o tutela", organization_registration: "Registro de la organización", medical: "Factura médica, presupuesto de tratamiento o carta del hospital", education: "Carta escolar, matrícula o factura de estudios", funeral: "Factura funeraria o certificado de defunción", damage: "Fotos de daños, informe del incidente o presupuesto de reparación", budget: "Presupuesto o estimación de gastos", invoice: "Factura o recibo", residency: "Prueba de domicilio o vivienda", legal: "Documento legal o migratorio", project_plan: "Plan del proyecto o carta de la comunidad", other: "Otro documento de respaldo" },
  },
};
