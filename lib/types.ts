import type { Locale } from "./i18n";

export type Profile = {
  id: string; display_name: string; username: string; bio: string; avatar_path: string | null; department: string | null; city: string | null; country_code?: string | null; socials?: Record<string, string> | null;
  kind: "individual" | "organization"; org_name: string | null; org_type: string | null; org_verified: boolean;
  role: "user" | "admin"; banned: boolean; locale: Locale; email_notifications: boolean; created_at: string;
  display_locale: Locale; date_style: "long" | "short"; currency_style: "code" | "symbol";
  reduce_motion: boolean; large_text: boolean; high_contrast: boolean;
  notify_fundraisers: boolean; notify_bookmarks: boolean; notify_reminders: boolean; notify_marketing: boolean;
  public_profile: boolean; show_bio: boolean; show_location: boolean; default_anonymous: boolean;
};
export type OwnerLite = Pick<Profile, "id" | "display_name" | "avatar_path" | "kind" | "org_name" | "org_verified"> & { username?: string };
export type Status = "draft" | "pending" | "needs_changes" | "live" | "completed" | "closed" | "rejected" | "suspended";
export type Tier = "none" | "id_checked" | "community" | "organization";
export type Progress = { total_htg: number; total_usd: number; supporters: number };
export type Campaign = {
  id: string; slug: string; owner_id: string; status: Status; title: string; story: string; cause: string | null;
  country_code?: string | null; organization_role?: string | null; department: string | null; commune: string | null; beneficiary_name: string | null; beneficiary_relation: string | null;
  goal_amount: number | null; goal_currency: "HTG" | "USD"; deadline: string | null; urgent: boolean; emergency: boolean;
  cover_path: string | null; gallery: string[]; video_url: string | null; voice_path: string | null; tier: Tier;
  budget?: { label: string; amount: number }[] | null;
  featured: boolean; language: Locale; created_at: string; updated_at: string; submitted_at: string | null;
  published_at: string | null; owner?: OwnerLite | null; progress?: Progress;
};
export type CampaignPrivate = {
  campaign_id: string; contact_name: string | null; contact_email: string | null; contact_details: string | null;
  id_front_path: string | null; id_back_path: string | null; selfie_path: string | null; reference_name: string | null;
  reference_contact: string | null; documents: string[]; consent_at: string | null; review_note: string | null;
  proof_choices?: unknown;
  identity_checked_at?: string | null; identity_checked_by?: string | null;
  recipient_checked_at?: string | null; recipient_checked_by?: string | null;
};
export type SupportMethod = { id: string; campaign_id: string; method: string; details: string; link: string | null; position: number };
export type CampaignChange = { campaign_id: string; author_id: string; payload: { row: Record<string, unknown>; methods: { method: string; details: string; link: string | null }[] }; status: "pending" | "needs_changes"; review_note: string | null; submitted_at: string };
export type Update = { final?: boolean; id: string; campaign_id: string; author_id: string; body: string; proof: string[]; hidden: boolean; created_at: string; author?: { display_name: string } | null };
export type Contribution = { id: string; campaign_id: string; amount: number; currency: "HTG" | "USD"; method: string | null; display_name: string | null; anonymous: boolean; message: string | null; hidden: boolean; created_at: string };
export type Vouch = { id: string; campaign_id: string; voucher_id: string; role: string; organization: string | null; statement: string; status: string; created_at: string; voucher?: { display_name: string; org_verified: boolean } | null };
export type Category = { slug: string; name_ht: string; name_fr: string; name_en: string; name_es: string; position: number; active: boolean };
export type Settings = { emergency: { active: boolean } & Record<Locale, string>; rate: { htg_per_usd: number }; testMode?: boolean };
export type Notification = { id: string; kind: string; campaign_id: string | null; payload: { profile_id?: string; title?: string; slug?: string; note?: string; with?: string }; read_at: string | null; created_at: string };
export type ActionResult = { ok: boolean; message: string; following?: boolean; id?: string; at?: string; undo?: string; field?: "cover_path" | "gallery" | "proof_choices" } | null;
export type Appeal = { id: string; campaign_id: string | null; body: string; status: "open" | "accepted" | "declined"; admin_note: string | null; created_at: string };
export type SupportRecord = { id: string; amount: number; currency: "HTG" | "USD"; method: string | null; display_name: string | null; anonymous: boolean; message: string | null; created_at: string; received_at: string | null; reference: string | null; sent_on: string | null; sender_phone: string | null; receipt_path: string | null; receipt_url?: string | null };
export type MySupport = SupportRecord & { campaign_id: string; campaign: { title: string; slug: string; status: string } | null };
export type SupportTally = { reported: number; confirmed: number };

export type Thread = { campaign_id: string; supporter_id: string; title: string; slug: string; other_name: string | null; last_body: string; last_at: string; unread: number; as_organizer: boolean };
export type ThreadMessage = { id: string; body: string; created_at: string; mine: boolean; sender_name: string };
