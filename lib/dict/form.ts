import type { Locale } from "../i18n";

/**
 * Every word the campaign form shows, in one place.
 * One word per idea:  campaign = kanpay / campagne / campaña
 *                     ways to receive money = fason pou resevwa lajan / moyens de recevoir l'argent / formas de recibir el dinero
 * Kreyòl is written first; the other languages follow it. Labels are short and spoken.
 */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const ht = {
  intro: { title: "Kreye yon kanpay", lead: "Kèk minit pou rakonte istwa a. Ekip nou an verifye l anvan l parèt.", how: [["Anviwon 10 a 15 minit", "Ou pa bezwen fini tout an menm tan."], ["Li anrejistre pou kont li", "Ou ka kite epi kontinye pita, sou nenpòt aparèy."], ["Pyès ou rete prive", "Se sèlman ekip verifikasyon an ki wè l. Verifikasyon pran jiska 2 jou."]] as [string, string][], start: "Kòmanse", continueTitle: "Kontinye kote w te rive", savedOn: (d: string) => `Anrejistre ${d}`, needsChanges: "Gen chanjman pou fè", deviceDraft: "Kontinye sa w te kòmanse sou aparèy sa a", untitled: "Kanpay san tit", drafts: "Bouyon", startNew: "Kòmanse yon nouvo kanpay" },
  save: { saving: "L ap anrejistre…", saved: (t: string) => `Anrejistre nan kont ou · ${t}`, deviceOnly: "Anrejistre sou aparèy sa a. Ajoute yon tit pou l anrejistre nan kont ou tou.", failed: "Nou pa t ka anrejistre. Gade koneksyon w; n ap eseye ankò.", readyToSend: "Pare pou soumèt" },
  steps: { basics: "Pou kiyès", story: "Istwa", goal: "Objektif", media: "Foto", receive: "Lajan", verification: "Idantite", submit: "Revizyon" },
  nav: { previous: "Retounen", next: "Kontinye", edit: "Chanje", allSteps: "Tout etap yo", who: "Pou kiyès kanpay la ye?", self: "Pou mwen", other: "Pou yon lòt moun", org: "Pou yon òganizasyon", selfHint: "Pou pwòp bezwen pa m", otherHint: "Yon moun, yon fanmi oswa yon kominote", orgHint: "Yon lekòl, yon legliz oswa yon gwoup", selfName: "Non w", orgName: "Ki non òganizasyon an?", authorization: "Si w ap ranmase pou yon lòt moun, ajoute prèv ou gen dwa fè l (yon lèt, yon mesaj de moun nan)." },
  ready: { title: "Prepare sa yo anvan", items: ["Yon foto ki klè", "Pyès idantite w ak yon selfi kote w kenbe l", "Yon kont MonCash, NatCash, bank oswa transfè"], dismiss: "Mwen pare" },
  c: {
    addDocument: "Ajoute yon dokiman", addPhoto: "Ajoute foto", beneficiary: "Non moun nan", choose: "Chwazi", commune: "Nan ki vil oswa komin?", department: "Nan ki depatman oswa eta?",
    consentTruth: "Tout sa m ekri yo vre.", consentTerms: "M dakò ak kondisyon yo ak règ kominote a.", consentOff: "M konprann moun yo voye lajan an dirèkteman bay moun k ap resevwa a. yon kout men pa janm kenbe lajan an, epi li ka retire yon kanpay ki pa respekte règ yo.",
    contactEmail: "Imèl", contactName: "Non konplè w, jan li ye sou pyès ou", groupApp: "Aplikasyon (aletranje)", groupBank: "Bank", groupTransfer: "Transfè lajan", groupWallet: "Lajan sou telefòn",
    hintApp: "Non sou kont lan ak imèl oswa @non", hintBank: "Non sou kont lan, nimewo kont lan, lajan", hintOther: "Esplike kijan moun ka voye lajan an", hintTransfer: "Non konplè moun k ap resevwa a, vil, peyi", hintWallet: "Non sou kont lan ak nimewo a",
    idBack: "Pyès, dèyè", idFront: "Ajoute devan pyès idantite w", missing: "Sa ki manke toujou", needContact: "Ajoute non w, imèl ou ak telefòn ou.", needIdentity: "Ajoute pyès ou ak yon selfi kote w kenbe l.", needRecipient: "Di pou kiyès kanpay la ye.",
    referenceContact: "Telefòn oswa imèl li", referenceName: "Yon moun ki ka konfime istwa w", relation: "Ki relasyon w ak li?", selfie: "Ajoute yon foto ou k ap kenbe pyès idantite w",
    tooBig: "Fichye a twò gwo. Sèvi ak youn ki pi piti pase 8 MB.", uploadFailed: "Li pa monte. Gade koneksyon w epi eseye ankò.", uploaded: "Li monte", uploading: "L ap monte…",
  },
  ui: {
    coverTitle: "Chwazi foto kouvèti kanpay ou a", coverHint: "Se premye bagay moun wè. Sèvi ak yon vrè foto ki klè.", coverAdd: "Ajoute foto kouvèti a", coverChange: "Chanje foto kouvèti a", galleryPrompt: "Ajoute plis foto nan kanpay ou a", galleryTitle: "Galri", galleryHint: "Ajoute jiska 10 foto.", galleryAdd: "Ajoute foto", galleryPhotosOnly: "Chwazi foto pou galri a.", videoTooBig: "Videyo a twò gwo. Sèvi ak youn ki pi kout (mwens pase 50 MB).", video: "Videyo",
    addMethod: "Ajoute yon fason pou resevwa lajan", chooseMethod: "Chwazi…", city: "Nan ki vil oswa komin?", complete: "Fini", contact: "Kijan ekip nou an ka kontakte w?", contactExtra: "Èske gen lòt bagay ekip nou an ta dwe konnen?", country: "Peyi", cover: "Kouvèti",
    deadline: "Kilè ou vle kanpay ou a fini?", delete: "Efase", desc: "Rakonte moun k ap sipòte w yo istwa ou", details: "Detay", evidence: "Plis prèv", goal: "Konbyen lajan ou ta renmen ranmase?", goalEmpty: "Kite l vid si pa gen yon montan fiks.", identity: "Pyès idantite w",
    invalidDate: "Chwazi yon dat ki bon.", invalidGoal: "Antre yon montan ki pi plis pase 0.", location: "Kote", makeCover: "Mete l kòm kouvèti", noGoal: "Pa gen montan fiks", phone: "Ki nimewo telefòn oswa WhatsApp ou?",
    photoError: "Gen foto ki pa t monte. Eseye ankò.", photoHelp: "Jiska 10 vrè foto. Premye a se kouvèti a.", photoMenu: "Opsyon foto", photoTitle: "Foto", photos: "Foto", addCover: "Ajoute yon foto kouvèti",
    removeMethod: "Retire", requiredCountry: "Chwazi yon peyi.", requiredLocation: "Ajoute vil la oswa rejyon an.", requiredRole: "Ajoute wòl ou.", reviewTitle: "Verifye epi soumèt kanpay ou a", role: "Ki wòl ou nan òganizasyon an?",
    story: "Istwa", storyHelp: "Di kisa ki pase ak kisa lajan an pral peye.", title: "Bay kanpay ou a yon tit", uploading: "Foto yo ap monte",
    summaryPhotos: (n: number) => plural(n, "foto", "foto"), summaryMethods: (n: number) => plural(n, "fason pou resevwa", "fason pou resevwa"), summaryDocs: (n: number) => n ? plural(n, "dokiman prive", "dokiman prive") : "Pa gen dokiman ankò",
    moreProof: "Kontak referans", moreProofHint: "Sa a pa obligatwa, men li ede ekip la verifye pi vit.",
  },
  verification: {
    consent: "M kite ekip verifikasyon an sèvi ak dokiman sa yo pou yo konfime kiyès mwen ye.", consentError: "Tcheke bwat sa a pou w kontinye.", contactHint: "Se sèlman ekip nou an ki wè sa.", correction: "Sa pou w korije",
    format: "Foto JPEG, PNG oswa WebP", identityHint: "Yon pyès idantite ofisyèl ak foto, epi yon foto kote w kenbe l. Figi w ak pyès la dwe klè.", intro: "Prive. Se sèlman ekip verifikasyon an ki wè etap sa a.", invalidFile: "Sèvi ak yon foto JPEG, PNG oswa WebP.",
    privateDraft: "Pyès ou ak kontak ou pa rete sou aparèy sa a. Anrejistre bouyon an pou kenbe yo.", recipientEvidence: "Pa egzanp: yon fakti lopital, yon lèt lekòl, oswa yon mesaj moun w ap ede a.",
    remove: (l: string) => `Retire ${l.toLowerCase()}`, replace: "Ranplase", title: "Konfime idantite w", uploaded: "Li monte an prive",
  },
  k: {
    category: { label: "Ki kalite èd ki nesesè?", hint: "" }, cover: { demoReplace: "Sa a se yon foto egzanp. Mete pa w." }, goal: { label: "Montan" }, items: { consent: "Konfimasyon" },
    media: { documents: "Dokiman", documentsHint: "Foto oswa PDF. Se sèlman ekip nou an ki wè yo." }, receive: { label: "Kijan w ap resevwa lajan an?" }, side: { preview: "Jan l ap parèt" },
    submit: { changesHint: "Vèsyon piblik la rete jiskaske nou apwouve chanjman yo.", eta: "Anjeneral nou reponn nan 2 jou.", hint: "N ap verifye pyès ou ak enfòmasyon pou resevwa lajan an anvan l parèt.", label: "Soumèt pou verifikasyon", reach: (e: string) => `N ap ekri w nan ${e}.` },
    title: { ph: "Ede Marie peye operasyon li" },
  },
  x: {
    err: { cause: "Chwazi yon kategori.", consent: "Tcheke tout bwat yo.", cover: "Ajoute yon foto kouvèti.", department: "Chwazi yon depatman.", details: "Ranpli detay yo.", link: "Yon lyen dwe kòmanse ak https://", method: "Ajoute omwen yon fason pou resevwa lajan.", title: "Ekri yon tit (omwen 4 lèt)." },
    link: "Lyen peman", linkHint: "Pa egzanp yon lyen PayPal oswa Cash App (https://)", liveNote: "Kanpay sa a piblik. Chanjman yo pase pa verifikasyon anvan.", optional: "si w vle",
    saveDraft: "Anrejistre bouyon", saving: "L ap anrejistre…", savedAccount: (t: string) => `Anrejistre a ${t}`, savedDeviceAt: (t: string) => `Kenbe sou aparèy la · ${t}`, submitChanges: "Soumèt chanjman", title: "Kreye yon kanpay",
  },
  pay: { holder: "Non sou kont lan", phone: "Nimewo telefòn", account: "Nimewo kont", currency: "Lajan", country: "Peyi", city: "Vil", handle: "Imèl, telefòn oswa $non", name: "Non metòd la", instructions: "Kijan pou voye" },
};

type FormText = typeof ht;

const fr: FormText = {
  intro: { title: "Créer une campagne", lead: "Quelques minutes pour raconter l’histoire. Notre équipe la vérifie avant publication.", how: [["Environ 10 à 15 minutes", "Pas besoin de tout finir d’un coup."], ["Enregistrement automatique", "Partez quand vous voulez et reprenez plus tard, sur n’importe quel appareil."], ["Votre pièce reste privée", "Seule l’équipe de vérification la voit. La vérification prend jusqu’à 2 jours."]], start: "Commencer", continueTitle: "Reprendre là où vous en étiez", savedOn: (d: string) => `Enregistré ${d}`, needsChanges: "Modifications demandées", deviceDraft: "Reprendre ce que vous avez commencé sur cet appareil", untitled: "Campagne sans titre", drafts: "Brouillons", startNew: "Créer une nouvelle campagne" },
  save: { saving: "Enregistrement…", saved: (t: string) => `Enregistré dans votre compte · ${t}`, deviceOnly: "Gardé sur cet appareil. Ajoutez un titre pour l’enregistrer aussi dans votre compte.", failed: "Enregistrement impossible. Vérifiez votre connexion ; nous réessayons.", readyToSend: "Prêt à soumettre" },
  steps: { basics: "Pour qui", story: "Histoire", goal: "Objectif", media: "Photos", receive: "Argent", verification: "Identité", submit: "Vérification" },
  nav: { previous: "Retour", next: "Continuer", edit: "Modifier", allSteps: "Toutes les étapes", who: "Pour qui est cette campagne ?", self: "Pour moi", other: "Pour quelqu’un d’autre", org: "Pour une organisation", selfHint: "Pour mon propre besoin", otherHint: "Une personne, une famille ou une communauté", orgHint: "Une école, une église ou un groupe", selfName: "Votre nom", orgName: "Quel est le nom de l’organisation ?", authorization: "Si vous collectez pour quelqu’un d’autre, ajoutez une preuve que vous en avez le droit (une lettre, un message de sa part)." },
  ready: { title: "Préparez ceci avant de commencer", items: ["Une photo nette", "Votre pièce d’identité et un selfie en la tenant", "Un compte MonCash, NatCash, bancaire ou de transfert"], dismiss: "Je suis prêt" },
  c: {
    addDocument: "Ajouter un document", addPhoto: "Ajouter une photo", beneficiary: "Son nom", choose: "Choisir", commune: "Dans quelle ville ou commune ?", department: "Dans quel département ou État ?",
    consentTruth: "Tout ce que j’ai écrit est vrai.", consentTerms: "J’accepte les conditions et les règles de la communauté.", consentOff: "Je comprends que les donateurs envoient l’argent directement au destinataire. yon kout men ne garde jamais l’argent et peut retirer une campagne qui ne respecte pas les règles.",
    contactEmail: "E-mail", contactName: "Nom complet, comme sur votre pièce", groupApp: "Applications (depuis l’étranger)", groupBank: "Banque", groupTransfer: "Transfert d’argent", groupWallet: "Argent mobile",
    hintApp: "Nom du compte et e-mail ou identifiant", hintBank: "Nom du compte, numéro de compte, devise", hintOther: "Expliquez comment envoyer l’argent", hintTransfer: "Nom complet du destinataire, ville, pays", hintWallet: "Nom du compte et numéro",
    idBack: "Pièce, verso", idFront: "Ajoutez le recto de votre pièce d’identité", missing: "Il manque encore", needContact: "Ajoutez votre nom, e-mail et téléphone.", needIdentity: "Ajoutez votre pièce et un selfie en la tenant.", needRecipient: "Indiquez pour qui est la campagne.",
    referenceContact: "Son téléphone ou e-mail", referenceName: "Quelqu’un qui peut confirmer votre histoire", relation: "Quel est votre lien ?", selfie: "Ajoutez une photo de vous tenant votre pièce d’identité",
    tooBig: "Fichier trop lourd. Utilisez-en un de moins de 8 Mo.", uploadFailed: "L’envoi a échoué. Vérifiez votre connexion et réessayez.", uploaded: "Envoyé", uploading: "Envoi…",
  },
  ui: {
    coverTitle: "Choisissez la photo de couverture de votre campagne", coverHint: "C’est la première chose que les gens voient. Utilisez une vraie photo nette.", coverAdd: "Ajouter la photo de couverture", coverChange: "Changer la photo de couverture", galleryPrompt: "Ajoutez d’autres photos à votre campagne", galleryTitle: "Galerie", galleryHint: "Ajoutez jusqu’à 10 photos.", galleryAdd: "Ajouter des photos", galleryPhotosOnly: "Choisissez des photos pour la galerie.", videoTooBig: "Vidéo trop lourde. Utilisez-en une plus courte (moins de 50 Mo).", video: "Vidéo",
    addMethod: "Ajouter un moyen de recevoir l’argent", chooseMethod: "Choisir…", city: "Dans quelle ville ou commune ?", complete: "Terminé", contact: "Comment notre équipe peut-elle vous contacter ?", contactExtra: "Notre équipe doit-elle savoir autre chose ?", country: "Pays", cover: "Couverture",
    deadline: "Quand votre campagne doit-elle se terminer ?", delete: "Supprimer", desc: "Racontez votre histoire aux donateurs", details: "Détails", evidence: "Plus de preuves", goal: "Combien souhaitez-vous collecter ?", goalEmpty: "Laissez vide s’il n’y a pas de montant fixe.", identity: "Votre pièce d’identité",
    invalidDate: "Choisissez une date valide.", invalidGoal: "Entrez un montant supérieur à 0.", location: "Lieu", makeCover: "Mettre en couverture", noGoal: "Sans montant fixe", phone: "Quel est votre numéro de téléphone ou WhatsApp ?",
    photoError: "Certaines photos n’ont pas été envoyées. Réessayez.", photoHelp: "Jusqu’à 10 vraies photos. La première sert de couverture.", photoMenu: "Options de la photo", photoTitle: "Photos", photos: "Photos", addCover: "Ajouter une photo de couverture",
    removeMethod: "Retirer", requiredCountry: "Choisissez un pays.", requiredLocation: "Ajoutez la ville ou la région.", requiredRole: "Ajoutez votre rôle.", reviewTitle: "Vérifiez et soumettez votre campagne", role: "Quel est votre rôle dans l’organisation ?",
    story: "Histoire", storyHelp: "Dites ce qui s’est passé et ce que l’argent paiera.", title: "Donnez un titre à votre campagne", uploading: "Envoi des photos",
    summaryPhotos: (n: number) => plural(n, "photo", "photos"), summaryMethods: (n: number) => plural(n, "moyen de réception", "moyens de réception"), summaryDocs: (n: number) => n ? plural(n, "document privé", "documents privés") : "Aucun document pour l’instant",
    moreProof: "Contact de référence", moreProofHint: "Facultatif, mais cela aide l’équipe à vérifier plus vite.",
  },
  verification: {
    consent: "J’autorise l’équipe de vérification à utiliser ces documents pour confirmer mon identité.", consentError: "Cochez cette case pour continuer.", contactHint: "Seule notre équipe voit ceci.", correction: "À corriger",
    format: "Photo JPEG, PNG ou WebP", identityHint: "Une pièce d’identité officielle avec photo, et une photo de vous la tenant. Votre visage et la pièce doivent être nets.", intro: "Privé. Seule l’équipe de vérification voit cette étape.", invalidFile: "Utilisez une photo JPEG, PNG ou WebP.",
    privateDraft: "Votre pièce et vos coordonnées ne restent pas sur cet appareil. Enregistrez le brouillon pour les garder.", recipientEvidence: "Par exemple : une facture d’hôpital, une lettre de l’école, ou un message de la personne aidée.",
    remove: (l: string) => `Retirer ${l.toLowerCase()}`, replace: "Remplacer", title: "Confirmez votre identité", uploaded: "Envoyé en privé",
  },
  k: {
    category: { label: "Quel type d’aide est nécessaire ?", hint: "" }, cover: { demoReplace: "Ceci est une photo d’exemple. Ajoutez la vôtre." }, goal: { label: "Montant" }, items: { consent: "Confirmations" },
    media: { documents: "Documents", documentsHint: "Photos ou PDF. Seule notre équipe les voit." }, receive: { label: "Comment recevrez-vous l’argent ?" }, side: { preview: "Aperçu de la carte" },
    submit: { changesHint: "La version publique reste en ligne jusqu’à l’approbation des changements.", eta: "Nous répondons en général sous 2 jours.", hint: "Nous vérifions votre pièce et les coordonnées de réception avant la publication.", label: "Soumettre pour vérification", reach: (e: string) => `Nous vous écrirons à ${e}.` },
    title: { ph: "Aidez Marie à payer son opération" },
  },
  x: {
    err: { cause: "Choisissez une catégorie.", consent: "Cochez toutes les cases.", cover: "Ajoutez une photo de couverture.", department: "Choisissez un département.", details: "Remplissez les détails.", link: "Un lien doit commencer par https://", method: "Ajoutez au moins un moyen de recevoir l’argent.", title: "Écrivez un titre (4 lettres minimum)." },
    link: "Lien de paiement", linkHint: "Par exemple un lien PayPal ou Cash App (https://)", liveNote: "Cette campagne est publique. Les changements passent d’abord en vérification.", optional: "facultatif",
    saveDraft: "Enregistrer le brouillon", saving: "Enregistrement…", savedAccount: (t: string) => `Enregistré à ${t}`, savedDeviceAt: (t: string) => `Gardé sur cet appareil · ${t}`, submitChanges: "Soumettre les modifications", title: "Créer une campagne",
  },
  pay: { holder: "Nom du compte", phone: "Numéro de téléphone", account: "Numéro de compte", currency: "Devise", country: "Pays", city: "Ville", handle: "E-mail, téléphone ou $identifiant", name: "Nom du moyen", instructions: "Comment envoyer" },
};

const en: FormText = {
  intro: { title: "Create a campaign", lead: "A few minutes to tell the story. Our team checks it before it goes public.", how: [["About 10–15 minutes", "You don’t have to finish in one go."], ["Saves as you go", "Leave anytime and pick up later, on any device."], ["Your ID stays private", "Only our review team sees it. Review takes up to 2 days."]], start: "Start", continueTitle: "Pick up where you left off", savedOn: (d: string) => `Saved ${d}`, needsChanges: "Needs changes", deviceDraft: "Continue what you started on this device", untitled: "Untitled campaign", drafts: "Drafts", startNew: "Start a new campaign" },
  save: { saving: "Saving…", saved: (t: string) => `Saved to your account · ${t}`, deviceOnly: "Saved on this device. Add a title to also save it to your account.", failed: "Couldn’t save. Check your connection; we’ll keep trying.", readyToSend: "Ready to submit" },
  steps: { basics: "Who", story: "Story", goal: "Goal", media: "Photos", receive: "Money", verification: "Identity", submit: "Review" },
  nav: { previous: "Back", next: "Continue", edit: "Edit", allSteps: "All steps", who: "Who is this campaign for?", self: "Me", other: "Someone else", org: "An organization", selfHint: "For my own need", otherHint: "A person, family or community", orgHint: "A school, church or group", selfName: "Your name", orgName: "What is the organization’s name?", authorization: "Raising for someone else? Add proof you’re allowed to (a letter, or a message from them)." },
  ready: { title: "Have these ready", items: ["A clear photo", "Your ID and a selfie holding it", "A MonCash, NatCash, bank or transfer account"], dismiss: "I’m ready" },
  c: {
    addDocument: "Add a document", addPhoto: "Add photo", beneficiary: "Their name", choose: "Choose", commune: "Which town or city?", department: "Which department or state?",
    consentTruth: "Everything I wrote is true.", consentTerms: "I accept the terms and community rules.", consentOff: "I understand supporters send money directly to the receiver. yon kout men never holds the money and can remove a campaign that breaks the rules.",
    contactEmail: "Email", contactName: "Full name, as on your ID", groupApp: "Apps (from abroad)", groupBank: "Bank", groupTransfer: "Money transfer", groupWallet: "Mobile money",
    hintApp: "Name on the account and email or @handle", hintBank: "Name on the account, account number, currency", hintOther: "Explain how people can send the money", hintTransfer: "Receiver’s full name, city, country", hintWallet: "Name on the account and the number",
    idBack: "ID, back", idFront: "Upload the front of your ID", missing: "Still needed", needContact: "Add your name, email and phone.", needIdentity: "Add your ID and a selfie holding it.", needRecipient: "Say who it’s for.",
    referenceContact: "Their phone or email", referenceName: "Someone who can confirm your story", relation: "How do you know them?", selfie: "Upload a photo of yourself holding your ID",
    tooBig: "This file is too big. Use one under 8 MB.", uploadFailed: "Upload failed. Check your connection and try again.", uploaded: "Uploaded", uploading: "Uploading…",
  },
  ui: {
    coverTitle: "Choose your campaign’s cover photo", coverHint: "The first thing people see. Use a clear, real photo.", coverAdd: "Add cover photo", coverChange: "Change cover photo", galleryPrompt: "Add more photos to your campaign", galleryTitle: "Gallery", galleryHint: "Add up to 10 photos.", galleryAdd: "Add photos", galleryPhotosOnly: "Choose photos for the gallery.", videoTooBig: "This video is too big. Use a shorter one (under 50 MB).", video: "Video",
    addMethod: "Add a way to receive money", chooseMethod: "Choose…", city: "Which town or city?", complete: "Done", contact: "How can our team contact you?", contactExtra: "Is there anything else our team should know?", country: "Country", cover: "Cover",
    deadline: "When should your campaign end?", delete: "Delete", desc: "Tell supporters your story", details: "Details", evidence: "More proof", goal: "How much would you like to raise?", goalEmpty: "Leave it empty if there’s no fixed amount.", identity: "Your ID",
    invalidDate: "Choose a valid date.", invalidGoal: "Enter an amount above 0.", location: "Location", makeCover: "Use as cover", noGoal: "No fixed amount", phone: "What is your phone or WhatsApp number?",
    photoError: "Some photos didn’t upload. Try again.", photoHelp: "Up to 10 real photos. The first is the cover.", photoMenu: "Photo options", photoTitle: "Photos", photos: "Photos", addCover: "Add a cover photo",
    removeMethod: "Remove", requiredCountry: "Choose a country.", requiredLocation: "Add the city or region.", requiredRole: "Add your role.", reviewTitle: "Review and submit your campaign", role: "What is your role in the organization?",
    story: "Story", storyHelp: "Say what happened and what the money will pay for.", title: "Give your campaign a title", uploading: "Uploading photos",
    summaryPhotos: (n: number) => plural(n, "photo", "photos"), summaryMethods: (n: number) => plural(n, "way to receive money", "ways to receive money"), summaryDocs: (n: number) => n ? plural(n, "private document", "private documents") : "No documents yet",
    moreProof: "Reference contact", moreProofHint: "Not required, but it helps our team check faster.",
  },
  verification: {
    consent: "I let the review team use these documents to confirm who I am.", consentError: "Tick this box to continue.", contactHint: "Only our team sees this.", correction: "What to fix",
    format: "JPEG, PNG or WebP photo", identityHint: "A government photo ID, and a photo of you holding it. Your face and the ID must be clear.", intro: "Private. Only our review team sees this step.", invalidFile: "Use a JPEG, PNG or WebP photo.",
    privateDraft: "Your ID and contacts aren’t kept on this device. Save the draft to keep them.", recipientEvidence: "For example: a hospital bill, a school letter, or a message from the person you’re helping.",
    remove: (l: string) => `Remove ${l.toLowerCase()}`, replace: "Replace", title: "Confirm your identity", uploaded: "Uploaded privately",
  },
  k: {
    category: { label: "What kind of help is needed?", hint: "" }, cover: { demoReplace: "This is a sample photo. Add your own." }, goal: { label: "Amount" }, items: { consent: "Confirmations" },
    media: { documents: "Documents", documentsHint: "Photos or PDF. Only our team sees them." }, receive: { label: "How will you receive the money?" }, side: { preview: "Card preview" },
    submit: { changesHint: "Your public version stays up until we approve the changes.", eta: "We usually reply within 2 days.", hint: "We check your ID and the receiving details before it goes public.", label: "Submit for review", reach: (e: string) => `We’ll email you at ${e}.` },
    title: { ph: "Help Marie pay for her surgery" },
  },
  x: {
    err: { cause: "Choose a category.", consent: "Tick all the boxes.", cover: "Add a cover photo.", department: "Choose a department.", details: "Fill in the details.", link: "A link must start with https://", method: "Add at least one way to receive money.", title: "Write a title (4+ letters)." },
    link: "Payment link", linkHint: "For example a PayPal or Cash App link (https://)", liveNote: "This campaign is public. Changes go to review first.", optional: "optional",
    saveDraft: "Save draft", saving: "Saving…", savedAccount: (t: string) => `Saved at ${t}`, savedDeviceAt: (t: string) => `Kept on this device · ${t}`, submitChanges: "Submit changes", title: "Create a campaign",
  },
  pay: { holder: "Name on the account", phone: "Phone number", account: "Account number", currency: "Currency", country: "Country", city: "City", handle: "Email, phone or $tag", name: "Method name", instructions: "How to send" },
};

const es: FormText = {
  intro: { title: "Crear una campaña", lead: "Unos minutos para contar la historia. Nuestro equipo la revisa antes de publicarla.", how: [["Unos 10 a 15 minutos", "No tienes que terminar de una vez."], ["Se guarda sola", "Sal cuando quieras y sigue después, en cualquier dispositivo."], ["Tu documento es privado", "Solo el equipo de revisión lo ve. La revisión tarda hasta 2 días."]], start: "Empezar", continueTitle: "Sigue donde lo dejaste", savedOn: (d: string) => `Guardado ${d}`, needsChanges: "Requiere cambios", deviceDraft: "Continuar lo que empezaste en este dispositivo", untitled: "Campaña sin título", drafts: "Borradores", startNew: "Crear una nueva campaña" },
  save: { saving: "Guardando…", saved: (t: string) => `Guardado en tu cuenta · ${t}`, deviceOnly: "Guardado en este dispositivo. Añade un título para guardarlo también en tu cuenta.", failed: "No se pudo guardar. Revisa tu conexión; lo seguiremos intentando.", readyToSend: "Listo para presentar" },
  steps: { basics: "Para quién", story: "Historia", goal: "Meta", media: "Fotos", receive: "Dinero", verification: "Identidad", submit: "Revisión" },
  nav: { previous: "Atrás", next: "Continuar", edit: "Editar", allSteps: "Todos los pasos", who: "¿Para quién es esta campaña?", self: "Para mí", other: "Para otra persona", org: "Para una organización", selfHint: "Para mi propia necesidad", otherHint: "Una persona, familia o comunidad", orgHint: "Una escuela, iglesia o grupo", selfName: "Tu nombre", orgName: "¿Cómo se llama la organización?", authorization: "¿Recaudas para otra persona? Añade una prueba de que puedes hacerlo (una carta o un mensaje suyo)." },
  ready: { title: "Ten esto a mano", items: ["Una foto clara", "Tu documento y una selfie sosteniéndolo", "Una cuenta MonCash, NatCash, bancaria o de envío"], dismiss: "Estoy listo" },
  c: {
    addDocument: "Añadir un documento", addPhoto: "Añadir foto", beneficiary: "Su nombre", choose: "Elegir", commune: "¿En qué ciudad o localidad?", department: "¿En qué departamento o estado?",
    consentTruth: "Todo lo que escribí es verdad.", consentTerms: "Acepto las condiciones y las reglas de la comunidad.", consentOff: "Entiendo que los donantes envían el dinero directamente a quien lo recibe. yon kout men nunca guarda el dinero y puede retirar una campaña que no cumpla las reglas.",
    contactEmail: "Correo", contactName: "Nombre completo, como en tu documento", groupApp: "Apps (desde el exterior)", groupBank: "Banco", groupTransfer: "Envío de dinero", groupWallet: "Dinero móvil",
    hintApp: "Nombre de la cuenta y correo o usuario", hintBank: "Nombre de la cuenta, número de cuenta, moneda", hintOther: "Explica cómo enviar el dinero", hintTransfer: "Nombre completo de quien recibe, ciudad, país", hintWallet: "Nombre de la cuenta y el número",
    idBack: "Documento, reverso", idFront: "Sube el frente de tu documento de identidad", missing: "Aún falta", needContact: "Añade tu nombre, correo y teléfono.", needIdentity: "Añade tu documento y una selfie sosteniéndolo.", needRecipient: "Di para quién es.",
    referenceContact: "Su teléfono o correo", referenceName: "Alguien que pueda confirmar tu historia", relation: "¿Qué relación tienes?", selfie: "Sube una foto tuya sosteniendo tu documento de identidad",
    tooBig: "El archivo es muy grande. Usa uno de menos de 8 MB.", uploadFailed: "No se pudo subir. Revisa tu conexión e inténtalo de nuevo.", uploaded: "Subido", uploading: "Subiendo…",
  },
  ui: {
    coverTitle: "Elige la foto de portada de tu campaña", coverHint: "Es lo primero que ven. Usa una foto real y clara.", coverAdd: "Añadir foto de portada", coverChange: "Cambiar foto de portada", galleryPrompt: "Añade más fotos a tu campaña", galleryTitle: "Galería", galleryHint: "Añade hasta 10 fotos.", galleryAdd: "Añadir fotos", galleryPhotosOnly: "Elige fotos para la galería.", videoTooBig: "El video es muy grande. Usa uno más corto (menos de 50 MB).", video: "Video",
    addMethod: "Añadir una forma de recibir el dinero", chooseMethod: "Elegir…", city: "¿En qué ciudad o localidad?", complete: "Listo", contact: "¿Cómo puede contactarte nuestro equipo?", contactExtra: "¿Hay algo más que nuestro equipo deba saber?", country: "País", cover: "Portada",
    deadline: "¿Cuándo debería terminar tu campaña?", delete: "Eliminar", desc: "Cuenta tu historia a quienes te apoyan", details: "Datos", evidence: "Más pruebas", goal: "¿Cuánto te gustaría recaudar?", goalEmpty: "Déjalo vacío si no hay un monto fijo.", identity: "Tu documento",
    invalidDate: "Elige una fecha válida.", invalidGoal: "Escribe un monto mayor que 0.", location: "Ubicación", makeCover: "Usar como portada", noGoal: "Sin monto fijo", phone: "¿Cuál es tu número de teléfono o WhatsApp?",
    photoError: "Algunas fotos no se subieron. Inténtalo de nuevo.", photoHelp: "Hasta 10 fotos reales. La primera es la portada.", photoMenu: "Opciones de foto", photoTitle: "Fotos", photos: "Fotos", addCover: "Añadir una foto de portada",
    removeMethod: "Quitar", requiredCountry: "Elige un país.", requiredLocation: "Añade la ciudad o la región.", requiredRole: "Añade tu función.", reviewTitle: "Revisa y presenta tu campaña", role: "¿Cuál es tu función en la organización?",
    story: "Historia", storyHelp: "Di qué pasó y qué pagará el dinero.", title: "Dale un título a tu campaña", uploading: "Subiendo fotos",
    summaryPhotos: (n: number) => plural(n, "foto", "fotos"), summaryMethods: (n: number) => plural(n, "forma de recibir dinero", "formas de recibir dinero"), summaryDocs: (n: number) => n ? plural(n, "documento privado", "documentos privados") : "Aún no hay documentos",
    moreProof: "Contacto de referencia", moreProofHint: "No es obligatorio, pero ayuda a revisar más rápido.",
  },
  verification: {
    consent: "Permito que el equipo de revisión use estos documentos para confirmar quién soy.", consentError: "Marca esta casilla para continuar.", contactHint: "Solo nuestro equipo ve esto.", correction: "Qué corregir",
    format: "Foto JPEG, PNG o WebP", identityHint: "Un documento oficial con foto y una foto tuya sosteniéndolo. Tu cara y el documento deben verse claros.", intro: "Privado. Solo el equipo de revisión ve este paso.", invalidFile: "Usa una foto JPEG, PNG o WebP.",
    privateDraft: "Tu documento y tus contactos no se guardan en este dispositivo. Guarda el borrador para conservarlos.", recipientEvidence: "Por ejemplo: una factura del hospital, una carta de la escuela o un mensaje de la persona a quien ayudas.",
    remove: (l: string) => `Quitar ${l.toLowerCase()}`, replace: "Reemplazar", title: "Confirma tu identidad", uploaded: "Subido en privado",
  },
  k: {
    category: { label: "¿Qué tipo de ayuda se necesita?", hint: "" }, cover: { demoReplace: "Es una foto de ejemplo. Añade la tuya." }, goal: { label: "Monto" }, items: { consent: "Confirmaciones" },
    media: { documents: "Documentos", documentsHint: "Fotos o PDF. Solo nuestro equipo los ve." }, receive: { label: "¿Cómo recibirás el dinero?" }, side: { preview: "Vista de la tarjeta" },
    submit: { changesHint: "Tu versión pública sigue visible hasta que aprobemos los cambios.", eta: "Solemos responder en 2 días.", hint: "Revisamos tu documento y los datos para recibir el dinero antes de publicar.", label: "Presentar para revisión", reach: (e: string) => `Te escribiremos a ${e}.` },
    title: { ph: "Ayuda a Marie a pagar su cirugía" },
  },
  x: {
    err: { cause: "Elige una categoría.", consent: "Marca todas las casillas.", cover: "Añade una foto de portada.", department: "Elige un departamento.", details: "Completa los datos.", link: "Un enlace debe empezar por https://", method: "Añade al menos una forma de recibir el dinero.", title: "Escribe un título (4 letras o más)." },
    link: "Enlace de pago", linkHint: "Por ejemplo un enlace de PayPal o Cash App (https://)", liveNote: "Esta campaña es pública. Los cambios pasan primero por revisión.", optional: "opcional",
    saveDraft: "Guardar borrador", saving: "Guardando…", savedAccount: (t: string) => `Guardado a las ${t}`, savedDeviceAt: (t: string) => `Guardado en este dispositivo · ${t}`, submitChanges: "Presentar cambios", title: "Crear una campaña",
  },
  pay: { holder: "Nombre de la cuenta", phone: "Número de teléfono", account: "Número de cuenta", currency: "Moneda", country: "País", city: "Ciudad", handle: "Correo, teléfono o $usuario", name: "Nombre del método", instructions: "Cómo enviar" },
};

export const formText: Record<Locale, FormText> = { ht, fr, en, es };
