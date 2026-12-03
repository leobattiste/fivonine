import type { CuratorProfile, ExternalCampaign } from "./external-campaigns";
export const curatorSeed: CuratorProfile = {
  slug: "yonkoutmen",
  name: "Yonkoutmen",
  bio: {
    en: "Connecting supporters with public campaigns helping Haitians worldwide. We curate these listings; the original organizers receive donations through their original platforms.",
    fr: "Nous relions les donateurs à des campagnes publiques aidant les Haïtiens dans le monde. Les organisateurs d’origine reçoivent les dons sur leurs plateformes.",
    ht: "Nou mete moun k ap sipòte yo an kontak ak kanpay piblik ki ede Ayisyen toupatou. Òganizatè orijinal yo resevwa don yo sou platfòm orijinal yo.",
    es: "Conectamos a quienes apoyan con campañas públicas para haitianos en todo el mundo. Los organizadores originales reciben las donaciones en sus plataformas.",
  },
};
export const externalSeeds: ExternalCampaign[] = [
  {
    id: "eee00000-0000-4000-8000-000000000001",
    slug: "external-haiti-family-support",
    curator_slug: "yonkoutmen",
    title: {
      en: "Support for Families Affected by Haiti and Crisis",
    },
    summary: {
      en: "Choupa and Kelsey are raising support for relatives affected by violence in Haiti and immigration-related hardship in the United States. The campaign seeks help with their families’ basic needs.",
      fr: "Choupa et Kelsey collectent des fonds pour des proches touchés par la violence en Haïti et les difficultés migratoires aux États-Unis, afin de couvrir leurs besoins essentiels.",
      ht: "Choupa ak Kelsey ap chèche èd pou fanmi yo ki afekte pa vyolans ann Ayiti ak difikilte imigrasyon Ozetazini. Kanpay la vize ede ak bezwen esansyèl yo.",
      es: "Choupa y Kelsey buscan apoyo para familiares afectados por la violencia en Haití y dificultades migratorias en Estados Unidos. La campaña ayuda a cubrir necesidades básicas.",
    },
    organizer: "Choupa Charlemagne and Kelsey Charlemagne",
    category: "emergency",
    country_code: "HT",
    location: "Haiti and United States",
    source_url:
      "https://gofundme.com/f/support-for-families-affected-by-haiti-and-crisis",
    status: "published",
    source_checked_at: "2026-12-03T00:00:00Z",
    source_published_at: "2026-08-27T00:00:00Z",
    created_at: "2026-12-03T00:00:00Z",
  },
  {
    id: "eee00000-0000-4000-8000-000000000002",
    slug: "external-haitian-family-stability",
    curator_slug: "yonkoutmen",
    title: {
      en: "Help a Hard-Working Haitian Family Stay Afloat",
    },
    summary: {
      en: "Dianthia is organizing support for a Haitian family in the United States after a loss of household income. The campaign focuses on everyday family expenses while preserving the beneficiaries’ anonymity.",
      fr: "Dianthia organise un soutien pour une famille haïtienne aux États-Unis après une perte de revenus. La campagne vise les dépenses quotidiennes tout en préservant l’anonymat des bénéficiaires.",
      ht: "Dianthia ap òganize sipò pou yon fanmi ayisyen Ozetazini apre yon pèt revni. Kanpay la ede ak depans chak jou, pandan idantite moun k ap jwenn èd yo rete prive.",
      es: "Dianthia organiza apoyo para una familia haitiana en Estados Unidos tras perder ingresos. La campaña busca cubrir gastos cotidianos y mantiene el anonimato de los beneficiarios.",
    },
    organizer: "Dianthia Jean-Jacques",
    category: "family-children",
    country_code: "US",
    location: "United States",
    source_url:
      "https://gofundme.com/f/help-a-hardworking-haitian-family-stay-afloat",
    status: "published",
    source_checked_at: "2026-12-03T00:00:00Z",
    source_published_at: "2026-08-27T00:00:00Z",
    created_at: "2026-12-03T00:00:00Z",
  },
  {
    id: "eee00000-0000-4000-8000-000000000003",
    slug: "external-haitian-documentation-support",
    curator_slug: "yonkoutmen",
    title: {
      en: "Documentation Support for Haitian Families",
    },
    summary: {
      en: "Edlin is raising funds for passport applications for Haitian households in the Dominican Republic. The campaign describes documentation as a step toward greater stability and access to essential services.",
      fr: "Edlin collecte des fonds pour des demandes de passeport de foyers haïtiens en République dominicaine. Ces documents peuvent faciliter la stabilité et l’accès aux services essentiels.",
      ht: "Edlin ap ranmase lajan pou demann paspò fanmi ayisyen nan Repiblik Dominikèn. Kanpay la prezante dokiman sa yo kòm yon etap pou plis estabilite ak aksè nan sèvis esansyèl.",
      es: "Edlin recauda fondos para solicitudes de pasaporte de hogares haitianos en República Dominicana. La documentación busca facilitar la estabilidad y el acceso a servicios esenciales.",
    },
    organizer: "Edlin Veras",
    category: "immigration-relocation",
    country_code: "DO",
    location: "Dominican Republic",
    source_url:
      "https://gofundme.com/f/documentation-support-for-haitian-families",
    status: "published",
    source_checked_at: "2026-12-03T00:00:00Z",
    source_published_at: "2026-10-12T00:00:00Z",
    created_at: "2026-12-03T00:00:00Z",
  },
  {
    id: "eee00000-0000-4000-8000-000000000004",
    slug: "external-konbit-haiti-christmas-camp",
    curator_slug: "yonkoutmen",
    title: {
      en: "Konbit Haiti Christmas Camp 2026",
    },
    summary: {
      en: "KONBIT HAITI is raising support for its 2026 Christmas camp for children in Haiti. Donations are collected through the organization’s original Givebutter campaign.",
      fr: "KONBIT HAITI collecte des fonds pour son camp de Noël 2026 destiné aux enfants en Haïti. Les dons passent par sa campagne Givebutter d’origine.",
      ht: "KONBIT HAITI ap chèche sipò pou kan Nwèl 2026 li pou timoun ann Ayiti. Don yo fèt atravè kanpay orijinal òganizasyon an sou Givebutter.",
      es: "KONBIT HAITI busca apoyo para su campamento navideño de 2026 para niños en Haití. Las donaciones se realizan en su campaña original de Givebutter.",
    },
    organizer: "KONBIT HAITI",
    category: "family-children",
    country_code: "HT",
    location: "Haiti",
    source_url: "https://givebutter.com/khcamp",
    status: "published",
    source_checked_at: "2026-12-03T00:00:00Z",
    source_published_at: null,
    created_at: "2026-12-03T00:00:00Z",
  },
];
