import "server-only";
import { cache } from "react";
import { db } from "./supabase/server";
import { cleanSearch } from "./format";
import { PER_PAGE } from "./constants";
import { isCountry } from "./countries";
import { checked, unavailable } from "./data-errors";
import { FIXTURES, fxCampaigns, fxCategories, fxContributions, fxMethods, fxMine, fxNotifications, fxPrivate, fxUpdates, fxVouches } from "./fixtures";
import type { Appeal, Campaign, CampaignChange, CampaignPrivate, Category, Contribution, Notification, Profile, Progress, Settings, SupportMethod, Update, MySupport, SupportRecord, SupportTally, Vouch } from "./types";

async function dataDb() { return (await db()) ?? unavailable("connection"); }

const OWNER = "owner:profiles!campaigns_owner_id_fkey(id,username,display_name,avatar_path,kind,org_name,org_verified)";
const defaults: Settings = { emergency: { active: false, ht: "", fr: "", en: "", es: "" }, rate: { htg_per_usd: 131 } };
const spanishCategories: Record<string, string> = { medical: "Salud", education: "Educación", emergency: "Emergencia", community: "Comunidad", personal: "Necesidades personales", funeral: "Funerales", housing: "Vivienda", food: "Alimentación", business: "Pequeños negocios", other: "Otras necesidades" };

export const getSettings = cache(async (): Promise<Settings> => {
  if (FIXTURES) return process.env.FIVONINE_FIXTURE_EMERGENCY ? { ...defaults, emergency: { active: true, ht: "Siklòn Melissa: n ap verifye kanpay ijans yo an premye.", fr: "Ouragan Melissa : les campagnes d'urgence sont vérifiées en priorité.", en: "Hurricane Melissa: emergency campaigns are reviewed first.", es: "Huracán Melissa: revisamos primero las campañas de emergencia." } } : defaults;
  const sb = await dataDb();
  const { data } = checked(await sb.from("settings").select("key,value"), "settings");
  const out = structuredClone(defaults);
  for (const row of data ?? []) {
    if (row.key === "emergency") out.emergency = { ...out.emergency, ...row.value };
    if (row.key === "prelaunch_test_mode") out.testMode = row.value?.active === true;
    if (row.key === "rate" && Number(row.value?.htg_per_usd) > 0) out.rate = { htg_per_usd: Number(row.value.htg_per_usd) };
  }
  return out;
});

export const getCategories = cache(async (all = false): Promise<Category[]> => {
  if (FIXTURES) return fxCategories;
  const sb = await dataDb();
  let q = sb.from("categories").select("*").order("position");
  if (!all) q = q.eq("active", true);
  // Reads remain usable while the additive Spanish database migration is pending.
  return (checked(await q, "categories").data ?? []).map((c) => ({ ...c, name_es: c.name_es?.trim() ? c.name_es : spanishCategories[c.slug] ?? c.name_en })) as Category[];
});

async function withProgress(items: Campaign[]): Promise<Campaign[]> {
  if (!items.length) return items;
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaign_progress").select("*").in("campaign_id", items.map((c) => c.id)), "progress");
  const map = new Map<string, Progress>((data ?? []).map((p: Progress & { campaign_id: string }) => [p.campaign_id, p]));
  return items.map((c) => ({ ...c, progress: map.get(c.id) ?? { total_htg: 0, total_usd: 0, supporters: 0 } }));
}

export type ListOpts = { q?: string; cause?: string; department?: string; country?: string; publishedSince?: string; verified?: boolean; urgent?: boolean; completed?: boolean; status?: "open" | "completed" | "all"; emergency?: boolean; sort?: string; page?: number; perPage?: number; owner?: string; featured?: boolean };
export async function listCampaigns(o: ListOpts = {}): Promise<{ items: Campaign[]; total: number; page: number }> {
  const per = o.perPage ?? PER_PAGE, requestedPage = o.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const country = isCountry(o.country) ? o.country : undefined;
  const publishedUntil = o.publishedSince ? new Date().toISOString() : undefined;
  if (FIXTURES) {
    const q = (o.q ?? "").toLowerCase();
    const want = o.status ?? (o.completed ? "all" : "open");
    let items = fxCampaigns.filter((c) => (want === "all" ? ["live", "completed"].includes(c.status) : want === "completed" ? c.status === "completed" : c.status === "live") && (!o.cause || c.cause === o.cause) && (!o.department || c.department === o.department) && (!o.verified || c.tier !== "none") && (!o.urgent || c.urgent) && (!q || c.title.toLowerCase().includes(q)));
    if (country) items = items.filter((c) => c.country_code === country || (country === "HT" && c.country_code == null && Boolean(c.department) && c.department !== "Diaspora"));
    if (o.publishedSince && publishedUntil) {
      const since = Date.parse(o.publishedSince), until = Date.parse(publishedUntil);
      items = items.filter((c) => c.published_at !== null && Date.parse(c.published_at) >= since && Date.parse(c.published_at) <= until);
    }
    if (o.owner) items = items.filter((c) => c.owner_id === o.owner);
    const actualPage = page > 1 && (page - 1) * per >= items.length ? 1 : page;
    return { items: items.slice((actualPage - 1) * per, actualPage * per), total: items.length, page: actualPage };
  }
  const sb = await dataDb();
  let q = sb.from("campaigns").select(`*, ${OWNER}`, { count: "exact" });
  const want = o.status ?? (o.completed ? "all" : "open");
  q = want === "all" ? q.in("status", ["live", "completed"]) : want === "completed" ? q.eq("status", "completed") : q.eq("status", "live");
  if (o.cause) q = q.eq("cause", o.cause);
  if (o.department) q = q.eq("department", o.department);
  if (country === "HT") q = q.or("country_code.eq.HT,and(country_code.is.null,department.not.is.null,department.neq.Diaspora)");
  else if (country) q = q.eq("country_code", country);
  if (o.publishedSince && publishedUntil) q = q.gte("published_at", o.publishedSince).lte("published_at", publishedUntil);
  if (o.verified) q = q.neq("tier", "none");
  if (o.urgent) q = q.eq("urgent", true);
  if (o.emergency) q = q.eq("emergency", true);
  if (o.featured) q = q.eq("featured", true);
  if (o.owner) q = q.eq("owner_id", o.owner);
  const term = cleanSearch(o.q ?? "");
  if (term) q = q.or(["title", "story", "commune", "department", "beneficiary_name"].map((c) => `${c}.ilike.%${term}%`).join(","));
  if (o.sort === "updated") q = q.order("updated_at", { ascending: false });
  else if (o.sort === "urgent") q = q.order("urgent", { ascending: false }).order("published_at", { ascending: false });
  else q = q.order("published_at", { ascending: false, nullsFirst: false });
  const result = await q.range((page - 1) * per, page * per - 1);
  // A saved result page may disappear as campaigns or filters change.
  if (page > 1 && result.error?.code === "PGRST103") return listCampaigns({ ...o, page: 1 });
  const { data, count } = checked(result, "campaign_list");
  return { items: (data ?? []) as Campaign[], total: count ?? 0, page };
}

export async function featuredCampaigns(): Promise<Campaign[]> {
  const featured = await listCampaigns({ featured: true, perPage: 3, sort: "urgent" });
  if (featured.items.length >= 3 || FIXTURES) return featured.items.slice(0, 3);
  const recent = await listCampaigns({ perPage: 6, sort: "newest" });
  const seen = new Set(featured.items.map((c) => c.id));
  return [...featured.items, ...recent.items.filter((c) => !seen.has(c.id))].slice(0, 3);
}

export type PublicContributionNote = Pick<Contribution, "id" | "campaign_id" | "display_name" | "anonymous" | "message" | "created_at">;
export type CampaignDetail = { campaign: Campaign; methods: SupportMethod[]; updates: Update[]; contributions: PublicContributionNote[]; vouches: Vouch[]; team: { user_id: string; profile: { display_name: string } | null }[] };
export const getCampaign = cache(async (slug: string): Promise<CampaignDetail | null> => {
  if (FIXTURES) {
    const campaign = [...fxCampaigns, ...fxMine].find((c) => c.slug === slug);
    if (!campaign) return null;
    const notes = fxContributions.map(({ id, campaign_id, display_name, anonymous, message, created_at }) => ({ id, campaign_id, display_name: anonymous ? null : display_name, anonymous, message, created_at }));
    return { campaign, methods: fxMethods, updates: campaign.id === "c1" ? fxUpdates : [], contributions: campaign.id === "c1" ? notes : [], vouches: campaign.id === "c1" ? fxVouches : [], team: [] };
  }
  if (!/^[a-z0-9-]{3,120}$/.test(slug)) return null;
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaigns").select(`*, ${OWNER}`).eq("slug", slug).maybeSingle(), "campaign");
  if (!data) return null;
  const campaign = data as Campaign;
  const [m, u, k, v, team] = await Promise.all([
    sb.from("support_methods").select("*").eq("campaign_id", data.id).order("position"),
    sb.from("campaign_updates").select("*, author:profiles!campaign_updates_author_id_fkey(display_name)").eq("campaign_id", data.id).eq("hidden", false).order("created_at", { ascending: false }).limit(30),
    sb.rpc("public_contribution_notes", { cid: data.id }),
    sb.from("vouches").select("*, voucher:profiles!vouches_voucher_id_fkey(display_name,org_verified)").eq("campaign_id", data.id).eq("status", "approved").order("created_at"),
    sb.from("campaign_members").select("user_id, profile:profiles!campaign_members_user_id_fkey(display_name)").eq("campaign_id", data.id),
  ]);
  for (const result of [m, u, k, v, team]) checked(result, "campaign_detail");
  return { campaign, methods: (m.data ?? []) as SupportMethod[], updates: (u.data ?? []) as Update[], contributions: (k.data ?? []) as PublicContributionNote[], vouches: (v.data ?? []) as Vouch[], team: (team.data ?? []) as unknown as CampaignDetail["team"] };
});

export async function getViewerState(campaignId: string, viewerId: string) {
  if (FIXTURES) return { bookmarked: false, remind: false, vouched: false };
  const sb = await dataDb();
  const [b, v] = await Promise.all([
    sb.from("bookmarks").select("remind").eq("campaign_id", campaignId).eq("user_id", viewerId).maybeSingle(),
    sb.from("vouches").select("id").eq("campaign_id", campaignId).eq("voucher_id", viewerId).maybeSingle(),
  ]);
  checked(b, "bookmark_state"); checked(v, "vouch_state");
  return { bookmarked: Boolean(b.data), remind: Boolean(b.data?.remind), vouched: Boolean(v.data) };
}

export async function myCampaigns(viewerId: string): Promise<Campaign[]> {
  if (FIXTURES) return fxMine;
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaigns").select("*").eq("owner_id", viewerId).order("updated_at", { ascending: false }), "my_campaigns");
  const { data: member } = checked(await sb.from("campaign_members").select("campaign:campaigns(*)").eq("user_id", viewerId), "my_team_campaigns");
  const teamOf = ((member ?? []) as unknown as { campaign: Campaign | null }[]).map((r) => r.campaign).filter((c): c is Campaign => Boolean(c));
  return withProgress([...((data ?? []) as Campaign[]), ...teamOf]);
}

export async function myBookmarks(viewerId: string): Promise<(Campaign & { remind: boolean })[]> {
  if (FIXTURES) return fxCampaigns.slice(1, 3).map((c) => ({ ...c, remind: false }));
  const sb = await dataDb();
  const { data } = checked(await sb.from("bookmarks").select(`remind, campaign:campaigns(*, ${OWNER})`).eq("user_id", viewerId).order("created_at", { ascending: false }), "bookmarks");
  const rows = ((data ?? []) as unknown as { remind: boolean; campaign: Campaign | null }[]).filter((r) => r.campaign);
  const items = await withProgress(rows.map((r) => r.campaign as Campaign));
  return items.map((c, i) => ({ ...c, remind: rows[i].remind }));
}

export async function myNotifications(viewerId: string): Promise<Notification[]> {
  if (FIXTURES) return fxNotifications;
  const sb = await dataDb();
  const { data } = checked(await sb.from("notifications").select("*").eq("user_id", viewerId).order("created_at", { ascending: false }).limit(40), "notifications");
  return (data ?? []) as Notification[];
}

export async function unreadCount(viewerId: string) {
  if (FIXTURES) return 1;
  const sb = await dataDb();
  const { count } = checked(await sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", viewerId).is("read_at", null), "unread_notifications");
  return count ?? 0;
}

export type ManageData = { campaign: Campaign; priv: CampaignPrivate | null; methods: SupportMethod[]; updates: Update[]; team: { user_id: string; profile: { display_name: string } | null }[] };
export async function getManaged(id: string): Promise<ManageData | null> {
  if (FIXTURES) {
    const campaign = fxMine.find((c) => c.id === id) ?? fxMine[0];
    return { campaign, priv: fxPrivate, methods: fxMethods, updates: fxUpdates, team: [] };
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaigns").select("*").eq("id", id).maybeSingle(), "managed_campaign");
  if (!data) return null;
  const [p, m, u, team] = await Promise.all([
    sb.from("campaign_private").select("*").eq("campaign_id", id).maybeSingle(),
    sb.from("support_methods").select("*").eq("campaign_id", id).order("position"),
    sb.from("campaign_updates").select("*").eq("campaign_id", id).order("created_at", { ascending: false }),
    sb.from("campaign_members").select("user_id, profile:profiles!campaign_members_user_id_fkey(display_name)").eq("campaign_id", id),
  ]);
  for (const result of [p, m, u, team]) checked(result, "managed_detail");
  return { campaign: data as Campaign, priv: (p.data ?? null) as CampaignPrivate | null, methods: (m.data ?? []) as SupportMethod[], updates: (u.data ?? []) as Update[], team: (team.data ?? []) as unknown as ManageData["team"] };
}

export async function getProfile(id: string): Promise<Profile | null> {
  if (FIXTURES) {
    const p = (await import("./fixtures")).fxProfile;
    return id === "jane_doe" || id === "00000000-0000-0000-0000-000000000009" ? { ...p, id: "00000000-0000-0000-0000-000000000009", username: "jane_doe", display_name: "Jane Doe" } : p;
  }
  const byId = /^[0-9a-f-]{36}$/.test(id);
  if (!byId && !/^[A-Za-z0-9_]{3,30}$/.test(id)) return null;
  const sb = await dataDb();
  const q = sb.from("profiles").select("*");
  const { data } = checked(await (byId ? q.eq("id", id) : q.eq("username", id.toLowerCase())).maybeSingle(), "profile");
  return (data ?? null) as Profile | null;
}

export type Stats = { live: number; completed: number; reviewed: number; declined: number; verified: number; reports_handled: number; supporters: number; reported_htg: number; reported_usd: number };
export const getStats = cache(async (): Promise<Stats> => {
  const zero: Stats = { live: 0, completed: 0, reviewed: 0, declined: 0, verified: 0, reports_handled: 0, supporters: 0, reported_htg: 0, reported_usd: 0 };
  if (FIXTURES) return { live: 5, completed: 1, reviewed: 9, declined: 2, verified: 5, reports_handled: 3, supporters: 98, reported_htg: 293200, reported_usd: 1850 };
  const sb = await dataDb();
  const { data } = checked(await sb.rpc("public_stats"), "public_stats");
  return { ...zero, ...(data ?? {}) };
});

export async function getChange(campaignId: string): Promise<CampaignChange | null> {
  if (FIXTURES) return null;
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaign_changes").select("*").eq("campaign_id", campaignId).maybeSingle(), "campaign_change");
  return (data ?? null) as CampaignChange | null;
}
export async function myChanges(viewerId: string): Promise<CampaignChange[]> {
  if (FIXTURES) return [];
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaign_changes").select("*").eq("author_id", viewerId), "my_changes");
  return (data ?? []) as CampaignChange[];
}
export async function ownerSince(id: string) {
  if (FIXTURES) return "2026-09-02T12:00:00Z";
  const sb = await dataDb();
  const { data } = checked(await sb.from("profiles").select("created_at").eq("id", id).maybeSingle(), "owner_since");
  return (data?.created_at as string | undefined) ?? null;
}
export async function reviewNotes(ids: string[]): Promise<Record<string, string>> {
  if (FIXTURES) return { c7: fxPrivate.review_note ?? "" };
  if (!ids.length) return {};
  const sb = await dataDb();
  const { data } = checked(await sb.from("campaign_private").select("campaign_id,review_note").in("campaign_id", ids), "review_notes");
  return Object.fromEntries((data ?? []).filter((r) => r.review_note).map((r) => [r.campaign_id, r.review_note as string]));
}

export async function getMyAppeals(userId: string): Promise<Appeal[]> {
  if (FIXTURES) return [];
  const sb = await dataDb();
  const { data } = checked(await sb.from("appeals").select("id,campaign_id,body,status,admin_note,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(50), "my_appeals");
  return (data ?? []) as Appeal[];
}

/** Public count of people who say they sent help, and how many the organizer confirmed. */
export const getSupportTally = cache(async (cid: string): Promise<SupportTally> => {
  if (FIXTURES) return { reported: fxContributions.filter((k) => k.campaign_id === cid).length, confirmed: 0 };
  const sb = await dataDb();
  const { data } = await sb.rpc("support_tally", { cid });
  const row = (Array.isArray(data) ? data[0] : data) as { reported?: number | string; confirmed?: number | string } | null;
  return { reported: Number(row?.reported ?? 0), confirmed: Number(row?.confirmed ?? 0) };
});
async function withReceiptLinks<T extends { receipt_path: string | null; receipt_url?: string | null }>(sb: Awaited<ReturnType<typeof dataDb>>, rows: T[]): Promise<T[]> {
  return Promise.all(rows.map(async (row) => ({ ...row, receipt_url: row.receipt_path ? (await sb.storage.from("documents").createSignedUrl(row.receipt_path, 600)).data?.signedUrl ?? null : null })));
}
const noDetails = { reference: null, sent_on: null, sender_phone: null, receipt_path: null, receipt_url: null };
/** The organizer's own list of reported support. Empty for anyone who is not on the team. */
export async function getSupportRecords(cid: string): Promise<SupportRecord[]> {
  if (FIXTURES) return fxContributions.filter((k) => k.campaign_id === cid).map((k) => ({ id: k.id, amount: k.amount, currency: k.currency, method: k.method, display_name: k.display_name, anonymous: k.anonymous, message: k.message, created_at: k.created_at, received_at: null, ...noDetails, reference: "MC-48213907", sent_on: k.created_at.slice(0, 10) }));
  const sb = await dataDb();
  const { data } = await sb.rpc("campaign_support_records", { cid });
  return withReceiptLinks(sb, ((data ?? []) as SupportRecord[]).map((k) => ({ ...k, amount: Number(k.amount) })));
}
/** Everything the signed-in supporter has reported, with the details they added. */
export async function mySupport(userId: string): Promise<MySupport[]> {
  if (FIXTURES) return [];
  const sb = await dataDb();
  const { data } = checked(await sb.from("contributions").select("id,campaign_id,amount,currency,method,display_name,anonymous,message,created_at,received_at,reference,sent_on,sender_phone,receipt_path,campaign:campaigns(title,slug,status)").eq("user_id", userId).order("created_at", { ascending: false }).limit(100), "my_support");
  return withReceiptLinks(sb, ((data ?? []) as unknown as MySupport[]).map((k) => ({ ...k, amount: Number(k.amount) })));
}

export async function getThreads(): Promise<import("./types").Thread[]> {
  if (FIXTURES) return [{ campaign_id: "c1", supporter_id: "00000000-0000-0000-0000-000000000009", title: "Ede Marie peye operasyon li nan Okap", slug: "ede-marie-peye-operasyon-li", other_name: "Jane Doe", last_body: "Hello, can I send through MonCash?", last_at: "2026-11-26T15:00:00Z", unread: 1, as_organizer: true }];
  const sb = await dataDb();
  const { data } = await sb.rpc("my_threads");
  return ((data ?? []) as (Omit<import("./types").Thread, "unread"> & { unread: number | string })[]).map((r) => ({ ...r, unread: Number(r.unread) }));
}
export async function getThread(cid: string, sid: string): Promise<import("./types").ThreadMessage[]> {
  if (FIXTURES) return [{ id: "m1", body: "Hello, can I send through MonCash?", created_at: "2026-11-26T15:00:00Z", mine: false, sender_name: "Jane Doe" }, { id: "m2", body: "Yes, the number is on the page.", created_at: "2026-11-26T15:10:00Z", mine: true, sender_name: "You" }];
  const sb = await dataDb();
  const [{ data }, { data: auth }] = await Promise.all([sb.rpc("read_thread", { cid, sid }), sb.auth.getUser()]);
  // Opening the conversation clears its notification, so the next new message notifies (and emails) again.
  if (auth.user) await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", auth.user.id).eq("kind", "message").eq("campaign_id", cid).eq("payload->>with", sid).is("read_at", null);
  return (data ?? []) as import("./types").ThreadMessage[];
}

/** Fundraisers among `ids` that already have at least one way to receive support. */
export async function withMethods(ids: string[]): Promise<Set<string>> {
  if (FIXTURES || !ids.length) return new Set();
  const sb = await dataDb();
  const { data } = await sb.from("support_methods").select("campaign_id").in("campaign_id", ids);
  return new Set(((data ?? []) as { campaign_id: string }[]).map((r) => r.campaign_id));
}

export async function threadBlocked(cid: string, sid: string): Promise<boolean> {
  if (FIXTURES) return false;
  const sb = await dataDb();
  const { data } = await sb.rpc("thread_blocked", { cid, sid });
  return data === true;
}
export async function getCampaignStats(cid: string): Promise<{ views: number; shares: number; week: number }> {
  if (FIXTURES) return { views: 214, shares: 31, week: 58 };
  const sb = await dataDb();
  const { data } = await sb.rpc("campaign_stat_totals", { cid });
  const r = (Array.isArray(data) ? data[0] : data) as { views?: number | string; shares?: number | string; views_week?: number | string } | null;
  return { views: Number(r?.views ?? 0), shares: Number(r?.shares ?? 0), week: Number(r?.views_week ?? 0) };
}

/** Public updates from fundraisers the viewer helped, newest first. */
export async function updatesFrom(ids: string[]): Promise<(import("./types").Update & { campaign: { title: string; slug: string } | null })[]> {
  if (FIXTURES || !ids.length) return [];
  const sb = await dataDb();
  const { data } = await sb.from("campaign_updates").select("*, campaign:campaigns(title,slug,status)").in("campaign_id", ids).eq("hidden", false).order("created_at", { ascending: false }).limit(20);
  return ((data ?? []) as unknown as (import("./types").Update & { campaign: { title: string; slug: string; status: string } | null })[]).filter((u) => u.campaign && ["live", "completed"].includes(u.campaign.status));
}
