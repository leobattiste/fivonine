"use server";
import { isCountry } from "@/lib/countries";
import { assuranceSatisfied } from "@/lib/assurance";
import { normalizeProofChoices } from "@/lib/campaign-proof";
import { campaignProof } from "@/lib/dict/campaign-proof";
import { formText } from "@/lib/dict/form";
import { paymentValid, splitContact } from "@/lib/payment-fields";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { db } from "@/lib/supabase/server";
import { isLocale, t, LOCALE_COOKIE, type Locale } from "@/lib/i18n";
import { commentCopy } from "@/lib/comment-copy";
import { profileCopy, PROFILE_REASONS } from "@/lib/profile-copy";
import { accountCopy } from "@/lib/account-copy";
import { followUp } from "@/lib/dict/follow-up";
import { profileReady, safeNext } from "@/lib/auth";
import { cleanStory, storyText } from "@/lib/story";
import { drainOutbox } from "@/lib/email";
import { slugify } from "@/lib/format";
import { isMissingSession, magicLinkFailure } from "@/lib/auth-errors";
import { METHOD_IDS, REASONS, RELATIONS, VOUCH_ROLES, DEPARTMENTS, US_STATES, SITE_URL } from "@/lib/constants";
import { SOCIALS, cleanOtherLink, cleanUsername } from "@/lib/socials";
import type { ActionResult } from "@/lib/types";

const L = (f: FormData): Locale => {
  const v = String(f.get("locale") ?? "");
  return isLocale(v) ? v : "fr";
};
const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const fail = (message: string): ActionResult => ({ ok: false, message });
const done = (message: string): ActionResult => ({ ok: true, message });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function ctx(f: FormData) {
  const locale = L(f), d = t(locale), sb = await db();
  const auth = sb ? await sb.auth.getUser() : null;
  if (auth?.error && !isMissingSession(auth.error)) throw new Error("Authentication is temporarily unavailable. Please try again.");
  let user = auth?.data.user ?? null;
  if (sb && user) {
    const { data: assurance, error: assuranceError } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!assuranceSatisfied(assurance, assuranceError)) user = null;
  }
  return { locale, d, sb, user };
}
async function origin() {
  // Use the configured callback origin rather than trusting a caller-supplied Origin header.
  return SITE_URL;
}

/* ---------- Accounts ---------- */
export async function signIn(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb } = await ctx(f);
  if (!sb) return fail(d.auth.notConfigured);
  const email = s(f, "email", 254).toLowerCase(), password = String(f.get("password") ?? "");
  if (!EMAIL.test(email) || !password) return fail(d.auth.invalid);
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return fail(error.status === 429 ? d.auth.rate : d.auth.invalid);
  redirect(safeNext(s(f, "next", 300), `/${locale}/dashboard`));
}
export async function signUp(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb } = await ctx(f);
  if (!sb) return fail(d.auth.notConfigured);
  const email = s(f, "email", 254).toLowerCase(), password = String(f.get("password") ?? ""), name = s(f, "name", 80);
  if (!EMAIL.test(email) || !name) return fail(d.common.required);
  if (password.length < 8) return fail(d.auth.weak);
  const next = safeNext(s(f, "next", 300), `/${locale}/dashboard`);
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: { data: { display_name: name, locale }, emailRedirectTo: `${await origin()}/${locale}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    if (["email_exists", "user_already_exists"].includes(error.code ?? "")) return done(d.auth.confirmSent);
    return fail(error.status === 429 ? d.auth.rate : /password/i.test(error.message) ? d.auth.weak : d.auth.deliveryError);
  }
  if (data.user && data.user.identities && data.user.identities.length === 0) return done(d.auth.confirmSent);
  if (data.session) redirect(next);
  return done(d.auth.confirmSent);
}
export async function magicLink(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb } = await ctx(f);
  if (!sb) return fail(d.auth.notConfigured);
  const email = s(f, "email", 254).toLowerCase();
  if (!EMAIL.test(email)) return fail(d.common.required);
  const next = safeNext(s(f, "next", 300), `/${locale}/dashboard`);
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/${locale}/auth/callback?next=${encodeURIComponent(next)}` } });
  const failure = magicLinkFailure(error);
  if (failure) {
    console.error("[auth:magic_link] failed", error?.code ?? "unknown");
    return fail(failure === "rate" ? d.auth.rate : d.auth.deliveryError);
  }
  return done(d.auth.magicSent);
}
export async function signOut(f: FormData) {
  const { locale, sb } = await ctx(f);
  await sb?.auth.signOut();
  redirect(`/${locale}`);
}
export async function changePassword(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const password = String(f.get("password") ?? "");
  if (password.length < 8) return fail(d.auth.weak);
  const { error } = await sb.auth.updateUser({ password });
  return error ? fail(d.common.error) : done(d.dash.passwordChanged);
}
function profilePlace(f: FormData) {
  const country = s(f, "country_code", 2).toUpperCase();
  const city = s(f, "city", 80) || null;
  const dept = s(f, "department", 40);
  if (!isCountry(country)) return { country_code: null, department: null, city };
  if (country === "HT") return { country_code: "HT", department: (DEPARTMENTS as readonly string[]).includes(dept) && dept !== "Diaspora" ? dept : null, city };
  if (country === "US") return { country_code: "US", department: (US_STATES as readonly string[]).includes(dept) ? dept : null, city };
  return { country_code: country, department: "Diaspora", city };
}
function profileUsername(f: FormData): { value?: string; bad?: boolean } {
  if (!f.has("username")) return {};
  const v = s(f, "username", 40).replace(/^@+/, "").toLowerCase();
  return /^[a-z0-9_]{3,30}$/.test(v) ? { value: v } : { bad: true };
}
function profileError(error: { code?: string; message?: string }, locale: Locale) {
  const pf = followUp[locale].pf;
  if (error.code === "23505" && /username/.test(error.message ?? "")) return fail(pf.userTaken);
  if (error.code === "23514" && /username/.test(error.message ?? "")) return fail(pf.userTaken);
  return fail(t(locale).common.error);
}
function profileSocials(f: FormData) {
  const out: Record<string, string> = {};
  for (const n of SOCIALS) { const v = cleanUsername(s(f, `social_${n.key}`, 200)); if (v) out[n.key] = v; }
  const other = cleanOtherLink(s(f, "social_other", 200)); if (other) out.other = other;
  return out;
}
export async function saveProfile(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const display_name = s(f, "display_name", 80);
  if (!display_name) return fail(d.common.required);
  if (f.get("setup") === "1") {
    const avatar = s(f, "avatar_path", 200);
    const patch: Record<string, unknown> = { display_name, bio: s(f, "bio", 600), ...profilePlace(f) };
    const un = profileUsername(f);
    if (un.bad) return fail(followUp[locale].pf.userBad);
    if (un.value) patch.username = un.value;
    if (avatar && avatar.startsWith(`${user.id}/`)) patch.avatar_path = avatar;
    if (!profileReady(patch as Parameters<typeof profileReady>[0])) return fail(d.x.setup.need);
    const { error } = await sb.from("profiles").update(patch).eq("id", user.id);
    if (error) return profileError(error, locale);
    revalidatePath(`/${locale}`, "layout");
    redirect(safeNext(s(f, "next", 300), `/${locale}/create`));
  }
  const avatar = s(f, "avatar_path", 200);
  const patch: Record<string, unknown> = { display_name, bio: s(f, "bio", 600), ...profilePlace(f), socials: profileSocials(f) };
  const un = profileUsername(f);
  if (un.bad) return fail(followUp[locale].pf.userBad);
  if (un.value) patch.username = un.value;
  if (f.has("avatar_path") && !avatar) patch.avatar_path = null;
  if (avatar && avatar.startsWith(`${user.id}/`)) patch.avatar_path = avatar;
  if (f.get("profile_visibility") === "1") {
    const publicProfile = f.get("public_profile") === "on";
    if (!publicProfile) {
      const { count, error: lookupError } = await sb.from("campaigns")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", user.id).in("status", ["live", "completed"]);
      if (lookupError) return fail(d.common.error);
      if (count && count > 0) return fail(accountCopy(locale).cannotHide);
    }
    patch.public_profile = publicProfile;
    if (f.has("show_bio")) patch.show_bio = f.get("show_bio") === "on";
    if (f.has("show_location")) patch.show_location = f.get("show_location") === "on";
  }
  const { error } = await sb.from("profiles").update(patch).eq("id", user.id);
  if (error) return profileError(error, locale);
  revalidatePath(`/${locale}/dashboard`);
  return done(d.common.saved);
}

export async function saveAccountSettings(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const scope = s(f, "scope", 30);
  const checked = (key: string) => f.get(key) === "on";
  let patch: Record<string, unknown>;
  let preferred: Locale = locale;
  if (scope === "simple_language") {
    const l = s(f, "display_locale");
    preferred = isLocale(l) ? l : locale;
    patch = { display_locale: preferred, locale: preferred };
  } else if (scope === "simple_notifications") {
    const bookmarked = checked("notify_bookmarks");
    patch = {
      email_notifications: checked("email_notifications"),
      notify_fundraisers: true,
      notify_bookmarks: bookmarked,
      notify_reminders: bookmarked,
      notify_marketing: false,
    };
  } else if (scope === "general") {
    const l = s(f, "display_locale"), email = s(f, "email_locale");
    preferred = isLocale(l) ? l : locale;
    patch = {
      display_locale: preferred,
      locale: isLocale(email) ? email : locale,
      date_style: s(f, "date_style") === "short" ? "short" : "long",
      currency_style: s(f, "currency_style") === "symbol" ? "symbol" : "code",
      reduce_motion: checked("reduce_motion"),
      large_text: checked("large_text"),
      high_contrast: checked("high_contrast"),
    };
  } else if (scope === "notifications") {
    patch = {
      email_notifications: checked("email_notifications"),
      notify_fundraisers: checked("notify_fundraisers"),
      notify_bookmarks: checked("notify_bookmarks"),
      notify_reminders: checked("notify_reminders"),
      notify_marketing: checked("notify_marketing"),
    };
  } else if (scope === "privacy") {
    if (!checked("public_profile")) {
      const { count, error: campaignCheckError } = await sb.from("campaigns")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", user.id).in("status", ["live", "completed"]);
      if (campaignCheckError) return fail(d.common.error);
      if (count && count > 0) return fail(accountCopy(locale).cannotHide);
    }
    patch = {
      public_profile: checked("public_profile"),
      show_bio: checked("show_bio"),
      show_location: checked("show_location"),
      default_anonymous: checked("default_anonymous"),
    };
  } else return fail(d.common.error);
  const { error } = await sb.from("profiles").update(patch).eq("id", user.id);
  if (error) return fail(d.common.error);
  if (scope === "general" || scope === "simple_language") {
    (await cookies()).set(LOCALE_COOKIE, preferred, {
      path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", httpOnly: true, maxAge: 31536000,
    });
  }
  revalidatePath(`/${locale}`, "layout");
  if ((scope === "general" || scope === "simple_language") && preferred !== locale)
    redirect(`/${preferred}/dashboard?tab=settings`);
  return done(d.common.saved);
}

export async function anonymizePastSupport(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user, locale } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  if (s(f, "confirm") !== "ANONYMOUS") return fail(accountCopy(locale).anonymousConfirm);
  const { data, error } = await sb.rpc("anonymize_my_support");
  if (error || typeof data !== "number") return fail(d.common.error);
  revalidatePath(`/${locale}`, "layout");
  return done(accountCopy(locale).anonymousDone);
}

export async function changeAccountEmail(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const email = s(f, "new_email", 254).toLowerCase();
  if (!EMAIL.test(email) || email === user.email?.toLowerCase()) return fail(d.auth.invalid);
  const { error } = await sb.auth.updateUser({
    email,
  }, { emailRedirectTo: `${SITE_URL}/${locale}/auth/callback?next=${encodeURIComponent(`/${locale}/dashboard?tab=settings`)}` });
  return error ? fail(d.common.error) : done("Confirmation email requested. Confirm the change using the messages sent to your email address(es).");
}

export async function signOutOtherSessions(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const { error } = await sb.auth.signOut({ scope: "others" });
  return error ? fail(d.common.error) : done("Other sessions have been signed out. Active access tokens may remain valid until expiry.");
}

export async function requestAccountDeletion(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  if (s(f, "confirm") !== "DELETE") return fail("Type DELETE to confirm your request.");
  const { data: existing, error: lookupError } = await sb.from("account_deletion_requests").select("status").eq("user_id", user.id).maybeSingle();
  if (lookupError) return fail(d.common.error);
  if (!existing) {
    const { error } = await sb.from("account_deletion_requests").insert({ user_id: user.id, status: "pending" });
    if (error) return fail(d.common.error);
  }
  return done("Deletion requested. Identity and retention requirements will be reviewed before any data is removed.");
}

export async function deleteEmptyAccount(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user || !user.email) return fail(d.common.signInFirst);
  if (s(f, "confirm") !== "DELETE") return fail("Type DELETE to confirm permanent deletion.");
  const password = String(f.get("password") ?? "");
  if (!password) return fail("Enter your current password to verify your identity.");
  // Verify credentials using an isolated, cookie-free client; never record the password.
  const check = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: verified, error: checkError } = await check.auth.signInWithPassword({ email: user.email, password });
  if (checkError || verified.user?.id !== user.id) return fail("Password verification failed. You can still request deletion for review.");
  await check.auth.signOut({ scope: "local" });
  const backend_secret = process.env.APP_BACKEND_SECRET;
  if (!backend_secret) return fail("Automatic deletion is unavailable. Your request will be reviewed.");
  const { data: deleted, error } = await sb.rpc("delete_my_empty_account", { backend_secret });
  if (error || deleted !== true) return fail("Your account has records that must be reviewed or retained. Your deletion request remains pending.");
  await sb.auth.signOut({ scope: "local" });
  redirect(`/${locale}`);
}

/* ---------- Campaigns ---------- */
type Payload = {
  id?: string; title?: string; story?: string; cause?: string; country_code?: string; organization_role?: string; department?: string; commune?: string; beneficiary_name?: string; beneficiary_relation?: string;
  goal_amount?: string | number | null; goal_currency?: string; deadline?: string; urgent?: boolean; cover_path?: string | null; gallery?: string[];
  video_url?: string; voice_path?: string | null; language?: string; methods?: { method: string; details: string; link?: string }[];
  budget?: { label?: string; amount?: string | number }[]; hadBudget?: boolean;
  priv?: { contact_name?: string; contact_email?: string; contact_details?: string; id_front_path?: string | null; id_back_path?: string | null; selfie_path?: string | null; reference_name?: string; reference_contact?: string; documents?: string[]; proof_choices?: unknown };
  consent?: boolean;
};
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export async function saveCampaign(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  let p: Payload;
  try {
    p = JSON.parse(String(f.get("payload") ?? "{}"));
  } catch {
    return fail(d.common.error);
  }
  const submit = f.get("intent") === "submit";
  const own = (v: unknown) => (typeof v === "string" && new RegExp(`^${user.id}/[a-z0-9-]{8,60}\\.(webp|jpg|jpeg|png|webm|m4a|mp4|mov|ogg|mp3|pdf)$`).test(v) ? v : null);
  const ownedCover = own(p.cover_path);
  const uploadedCoverPath = ownedCover && /\.(webp|jpg|jpeg|png)$/.test(ownedCover) ? ownedCover : null;
  // Existing Pexels/demo covers are for preview while editing a draft only.
  // They cannot satisfy the real-photo requirement for submission.
  let previewCover: string | null = null;
  if (!submit && !uploadedCoverPath && typeof p.id === "string" && UUID.test(p.id) &&
      typeof p.cover_path === "string" && /^(?:pexels:[0-9]{4,10}|demo:[a-z0-9-]+\.svg)$/.test(p.cover_path)) {
    const { data: existingDraft } = await sb.from("campaigns").select("cover_path")
      .eq("id", p.id).eq("owner_id", user.id).eq("status", "draft").maybeSingle();
    if (existingDraft?.cover_path === p.cover_path) previewCover = p.cover_path;
  }
  const requestedVideos = (Array.isArray(p.gallery) ? p.gallery : []).map(own).filter((path): path is string => Boolean(path && /\.(mp4|webm|mov)$/.test(path)));
  if (requestedVideos.length) {
    const id = typeof p.id === "string" && UUID.test(p.id) ? p.id : "";
    const existing = id ? await sb.from("campaigns").select("gallery").eq("id", id).eq("owner_id", user.id).maybeSingle() : { data: null, error: null };
    if (existing.error) return fail(d.common.error);
    const retained = new Set(Array.isArray(existing.data?.gallery) ? existing.data.gallery : []);
    if (requestedVideos.some(path => !retained.has(path))) return { ok: false, message: formText[locale].ui.galleryPhotosOnly, field: "gallery" };
  }
  const title = str(p.title, 120), story = cleanStory(str(p.story, 20000));
  const storyLen = storyText(story).length;
  if (storyLen > 8000) return fail(d.common.error);
  const goal = Number(p.goal_amount);
  const video = str(p.video_url, 300);
  const row = {
    title, story,
    cause: str(p.cause, 40) || null,
    country_code: isCountry(p.country_code) ? p.country_code : null,
    organization_role: p.beneficiary_relation === "organization" ? str(p.organization_role, 120) || null : null,
    department: p.country_code === "US" && (US_STATES as readonly string[]).includes(str(p.department, 40)) ? str(p.department, 40) : isCountry(p.country_code) && p.country_code !== "HT" ? "Diaspora" : (DEPARTMENTS as readonly string[]).includes(str(p.department, 40)) && p.department !== "Diaspora" ? str(p.department, 40) : null,
    commune: str(p.commune, 80) || null,
    beneficiary_name: str(p.beneficiary_name, 120) || null,
    beneficiary_relation: (RELATIONS as readonly string[]).includes(str(p.beneficiary_relation, 40)) ? str(p.beneficiary_relation, 40) : null,
    goal_amount: Number.isFinite(goal) && goal > 0 ? Math.min(Math.round(goal * 100) / 100, 999999999) : null,
    goal_currency: p.goal_currency === "USD" ? "USD" : "HTG",
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(str(p.deadline, 10)) ? str(p.deadline, 10) : null,
    urgent: p.urgent === true,
    cover_path: uploadedCoverPath ?? previewCover,
    gallery: Array.from(new Set((Array.isArray(p.gallery) ? p.gallery : []).map(own).filter((x): x is string => Boolean(x && /\.(webp|jpg|jpeg|png|mp4|webm|mov)$/.test(x) && x !== uploadedCoverPath)))).slice(0, 9),
    video_url: /^https:\/\/[^\s]+$/.test(video) ? video : null,
    voice_path: own(p.voice_path),
    language: isLocale(str(p.language, 2)) ? str(p.language, 2) : locale,
  };
  // Optional public breakdown. Only written when the organizer filled it, so drafts keep working before the column exists.
  const budget = (Array.isArray(p.budget) ? p.budget : [])
    .map((l) => ({ label: str(l?.label, 80), amount: Math.round(Number(l?.amount) * 100) / 100 }))
    .filter((l) => l.label.length >= 2 && Number.isFinite(l.amount) && l.amount > 0 && l.amount <= 999999999)
    .slice(0, 6);
  const fullRow: typeof row & { budget?: typeof budget | null } = budget.length ? { ...row, budget } : p.hadBudget === true ? { ...row, budget: null } : row;
  const seen = new Set<string>();
  const methods = (Array.isArray(p.methods) ? p.methods : [])
    .map((m) => { const link = str(m?.link, 300); return { method: str(m?.method, 30), details: str(m?.details, 600), link: /^https:\/\/[^\s]+$/.test(link) ? link : null }; })
    .filter((m) => METHOD_IDS.includes(m.method) && m.details.length >= 3 && !seen.has(m.method) && seen.add(m.method))
    .slice(0, 12);
  const pv = p.priv ?? {};
  const documents = Array.from(new Set((Array.isArray(pv.documents) ? pv.documents : []).map(own).filter((path): path is string => Boolean(path)))).slice(0, 8);
  const priv = {
    contact_name: str(pv.contact_name, 120) || null,
    contact_email: EMAIL.test(str(pv.contact_email, 254)) ? str(pv.contact_email, 254) : null,
    contact_details: str(pv.contact_details, 600) || null,
    id_front_path: /\.(webp|jpg|jpeg|png)$/.test(own(pv.id_front_path) ?? "") ? own(pv.id_front_path) : null,
    id_back_path: /\.(webp|jpg|jpeg|png)$/.test(own(pv.id_back_path) ?? "") ? own(pv.id_back_path) : null,
    selfie_path: /\.(webp|jpg|jpeg|png)$/.test(own(pv.selfie_path) ?? "") ? own(pv.selfie_path) : null,
    reference_name: str(pv.reference_name, 120) || null, reference_contact: str(pv.reference_contact, 200) || null,
    documents,
    proof_choices: normalizeProofChoices(pv.proof_choices, documents),
  };
  // A private draft can be saved before it has a title; everything else needs one.
  if (submit && title.length < 4) return fail(`${d.create.missing} ${d.create.needTitle}`);
  if (submit) {
    const missing: string[] = [];
    if (!row.cause) missing.push(d.create.needCause);
    if (!row.country_code || !row.department || (row.country_code !== "HT" && !row.commune)) missing.push(d.create.needPlace);
    if (row.beneficiary_relation === "organization" && !row.organization_role) missing.push(d.create.needRecipient);
    if (storyLen < 40) missing.push(({en:"a description of at least 40 characters",fr:"une description d’au moins 40 caractères",ht:"yon deskripsyon omwen 40 karaktè",es:"una descripción de al menos 40 caracteres"})[locale]);
    if (!methods.length || methods.some(m => !paymentValid(m.method,m.details,m.link??""))) missing.push(d.create.needMethod);
    if (!priv.id_front_path || !priv.selfie_path) missing.push(d.create.needIdentity);
    if (!row.beneficiary_relation || (!row.beneficiary_name && row.beneficiary_relation !== "self")) missing.push(d.create.needRecipient);
    // Name and email come from the profile and account below. Only the phone must be given here.
    if (!priv.contact_details || splitContact(priv.contact_details).phone.length < 3) missing.push(d.create.needContact);
    if (!p.consent) missing.push(d.create.needConsent);
    if (missing.length) return fail(`${d.create.missing} ${missing.join(", ")}`);
  }
  if (submit && !row.cover_path) return {
    ok: false, message: d.x.form.err.cover, field: "cover_path"
  };
  if (submit && row.cover_path) {
    const checks = await Promise.all([row.cover_path,...row.gallery].map(async(path)=>{
      const name=path.slice(user.id.length+1);
      const {data:files,error}=await sb.storage.from("media").list(user.id,{search:name,limit:10});
      return !error && Boolean(files?.some(file=>file.name===name));
    }));
    if (checks.some(ok=>!ok)) return {ok:false,message:d.x.form.compose.cover.uploadError,field:"cover_path"};
  }
  if (submit) {
    // An owner-prefixed path is not proof of an upload. Check the private bucket before accepting it.
    const paths = [priv.id_front_path!, priv.selfie_path!, ...priv.documents];
    const results = await Promise.all(paths.map(async (path) => {
      const name = path.slice(user.id.length + 1);
      const { data, error } = await sb.storage.from("documents").list(user.id, { search: name, limit: 10 });
      return !error && data?.some((object) => object.name === name);
    }));
    if (results.slice(0, 2).some(exists => !exists)) return fail(d.create.needIdentity);
    if (results.slice(2).some(exists => !exists)) return { ok: false, message: campaignProof[locale].missing, field: "proof_choices" };
  }
  const { data: me, error: profileError } = await sb.from("profiles").select("display_name,bio,department,city").eq("id", user.id).maybeSingle();
  if (profileError) return fail(d.common.error);
  if (!me || !profileReady(me)) return fail(d.x.setup.need);
  // The organizer is the profile that posts it: contact details come from the account.
  if (!priv.contact_name) priv.contact_name = me.display_name;
  // "Me" fundraisers are for the profile owner: no need to type the name again.
  if (row.beneficiary_relation === "self" && !row.beneficiary_name) row.beneficiary_name = me.display_name;
  if (!priv.contact_email) priv.contact_email = user.email ?? null;
  let id = typeof p.id === "string" && UUID.test(p.id) ? p.id : "";
  let status = "draft", currentSlug = "";
  if (id) {
    const { data: existing } = await sb.from("campaigns").select("id,status,owner_id,slug").eq("id", id).maybeSingle();
    if (!existing || existing.owner_id !== user.id) return fail(d.common.error);
    status = existing.status;
    currentSlug = existing.slug;
    if (["suspended", "completed", "closed"].includes(status)) return fail(d.common.error);
  }
  // A public fundraiser keeps its published version; the edit waits in review as proposed changes.
  if (status === "live") {
    const privRow = { campaign_id: id, ...priv, ...(submit && p.consent ? { consent_at: new Date().toISOString() } : {}) };
    const { error: pe } = await sb.from("campaign_private").upsert(privRow, { onConflict: "campaign_id" });
    if (pe) return fail(d.common.error);
    // Replacing verified evidence withdraws publication in the database. Resubmit that draft normally.
    const { data: latest, error: latestError } = await sb.from("campaigns").select("status").eq("id", id).single();
    if (latestError || !latest) return fail(d.common.error);
    status = latest.status;
    if (status === "live") {
      const { error } = await sb.from("campaign_changes").upsert({ campaign_id: id, author_id: user.id, payload: { row: fullRow, methods }, status: "pending" }, { onConflict: "campaign_id" });
      if (error) return fail(d.common.error);
      after(() => drainOutbox());
      revalidatePath(`/${locale}/dashboard`);
      revalidatePath(`/${locale}/my-campaigns`);
      redirect(`/${locale}/dashboard/campaigns/${id}?changes=1`);
    }
    if (status !== "needs_changes") return fail(d.common.error);
  }
  if (id) {
    // A draft started before it had a title got a placeholder address. Give it a real one once the title exists.
    const retitle = status === "draft" && title.length >= 4 && /^kanpay-[a-z0-9]{4}$/.test(currentSlug);
    const { error } = await sb.from("campaigns").update(retitle ? { ...fullRow, slug: slugify(title) } : fullRow).eq("id", id);
    if (error) return fail(error.message.includes("no longer") ? error.message : d.common.error);
  } else {
    const { data, error } = await sb.from("campaigns").insert({ ...fullRow, slug: slugify(title), owner_id: user.id, status: "draft" }).select("id").single();
    if (error || !data) return fail(/limit|restricted/i.test(error?.message ?? "") ? (error?.message ?? d.common.error) : d.common.error);
    id = data.id;
  }
  const privRow = { campaign_id: id, ...priv, ...(submit && p.consent ? { consent_at: new Date().toISOString() } : {}) };
  const { error: pe } = await sb.from("campaign_private").upsert(privRow, { onConflict: "campaign_id" });
  if (pe) return fail(d.common.error);
  const { data: current, error: methodsError } = await sb.from("support_methods").select("method,details,link,position").eq("campaign_id", id).order("position");
  if (methodsError) return fail(d.common.error);
  const same = (current ?? []).length === methods.length && (current ?? []).every((c, i) => c.method === methods[i].method && c.details === methods[i].details && (c.link ?? null) === methods[i].link);
  if (!same) {
    const { error: de } = await sb.from("support_methods").delete().eq("campaign_id", id);
    if (de) return fail(d.common.error);
    if (methods.length) {
      const { error: ie } = await sb.from("support_methods").insert(methods.map((m, i) => ({ campaign_id: id, ...m, position: i })));
      if (ie) return fail(d.common.error);
    }
  }
  if (submit && ["draft", "needs_changes", "rejected"].includes(status)) {
    const { error } = await sb.from("campaigns").update({ status: "pending" }).eq("id", id);
    if (error) return fail(d.common.error);
  }
  after(() => drainOutbox());
  revalidatePath(`/${locale}/dashboard`);
  revalidatePath(`/${locale}/my-campaigns`);
  if (!submit) {
    const at = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "America/Port-au-Prince" }).format(new Date());
    return { ok: true, message: d.common.saved, id, at };
  }
  redirect(`/${locale}/dashboard/campaigns/${id}?sent=1`);
}
export async function discardChanges(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id");
  if (!sb || !user || !UUID.test(id)) return;
  await sb.from("campaign_changes").delete().eq("campaign_id", id);
  revalidatePath(`/${locale}/dashboard/campaigns/${id}`);
  revalidatePath(`/${locale}/my-campaigns`);
}
export async function setCampaignStatus(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id"), to = s(f, "to");
  if (!sb || !user || !UUID.test(id) || !["pending", "draft", "completed", "closed"].includes(to)) return;
  await sb.from("campaigns").update({ status: to }).eq("id", id).eq("owner_id", user.id);
  after(() => drainOutbox());
  revalidatePath(`/${locale}`, "layout");
}
export async function deleteCampaign(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id");
  if (!sb || !user || !UUID.test(id)) return;
  await sb.from("campaigns").delete().eq("id", id).eq("owner_id", user.id);
  revalidatePath(`/${locale}/dashboard`);
  revalidatePath(`/${locale}/my-campaigns`);
  redirect(`/${locale}/my-campaigns`);
}
export async function postUpdate(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "id"), body = s(f, "body", 4000);
  if (!UUID.test(id) || !body) return fail(d.common.required);
  let proof: string[] = [];
  try {
    const submitted: unknown = JSON.parse(String(f.get("proof") || "[]"));
    const ownPhoto = new RegExp(`^${user.id}/[a-z0-9-]{8,60}\\.(webp|jpg|jpeg|png)$`);
    if (!Array.isArray(submitted) || submitted.length > 6 || submitted.some((path) => typeof path !== "string" || !ownPhoto.test(path))) return fail(d.common.error);
    proof = submitted;
  } catch { return fail(d.common.error); }
  if (proof.length) {
    const uploaded = await Promise.all(proof.map(async (path) => {
      const name = path.slice(user.id.length + 1);
      const { data, error } = await sb.storage.from("media").list(user.id, { search: name, limit: 10 });
      return !error && data?.some((object) => object.name === name);
    }));
    if (uploaded.some((exists) => !exists)) return fail(d.common.error);
  }
  const { error } = await sb.from("campaign_updates").insert({ campaign_id: id, author_id: user.id, body, proof });
  if (error) return fail(d.common.error);
  after(() => drainOutbox());
  revalidatePath(`/${locale}`, "layout");
  return done(d.dash.updatePosted);
}
export async function confirmSupport(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id");
  if (!sb || !user || !UUID.test(id)) return;
  await sb.rpc("confirm_support", { rid: id, got: s(f, "got") === "1" });
  after(() => drainOutbox());
  revalidatePath(`/${locale}`, "layout");
}
/** Closing a fundraiser needs a short account of how the money was used; it is published as the final update. */
export async function completeCampaign(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "id"), body = s(f, "body", 4000);
  if (!UUID.test(id)) return fail(d.common.required);
  if (body.length < 20) return fail(followUp[locale].final.short);
  const { data: mine } = await sb.from("campaigns").select("id,status").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!mine || mine.status !== "live") return fail(d.common.error);
  const { error } = await sb.from("campaign_updates").insert({ campaign_id: id, author_id: user.id, body, proof: [], final: true });
  if (error) return fail(d.common.error);
  const { error: closeError } = await sb.from("campaigns").update({ status: "completed" }).eq("id", id).eq("owner_id", user.id);
  if (closeError) return fail(d.common.error);
  after(() => drainOutbox());
  revalidatePath(`/${locale}`, "layout");
  return done(followUp[locale].final.done);
}
export async function deleteUpdate(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id");
  if (!sb || !user || !UUID.test(id)) return;
  await sb.from("campaign_updates").delete().eq("id", id);
  revalidatePath(`/${locale}`, "layout");
}
export async function addTeamMember(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "id"), email = s(f, "email", 254);
  if (!UUID.test(id) || !EMAIL.test(email)) return fail(d.common.required);
  const { data, error } = await sb.rpc("add_team_member", { cid: id, member_email: email });
  if (error) return fail(d.common.error);
  revalidatePath(`/${locale}/dashboard/campaigns/${id}`);
  return data === "ok" ? done(d.dash.teamAdded) : fail(data === "full" ? d.dash.teamFull : data === "not_found" || data === "self" ? d.dash.teamNotFound : d.common.error);
}
export async function removeTeamMember(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "id"), member = s(f, "user_id");
  if (!sb || !user || !UUID.test(id) || !UUID.test(member)) return;
  await sb.from("campaign_members").delete().eq("campaign_id", id).eq("user_id", member);
  revalidatePath(`/${locale}/dashboard/campaigns/${id}`);
}

/* ---------- Supporter actions ---------- */
export async function toggleBookmark(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "campaign_id"), back = safeNext(s(f, "back", 300), `/${locale}/donate`);
  if (!user) redirect(`/${locale}/login?next=${encodeURIComponent(back)}`);
  if (!sb || !UUID.test(id)) return;
  if (f.get("on") === "1") await sb.from("bookmarks").upsert({ user_id: user.id, campaign_id: id }, { onConflict: "user_id,campaign_id", ignoreDuplicates: true });
  else await sb.from("bookmarks").delete().eq("user_id", user.id).eq("campaign_id", id);
  revalidatePath(back);
  revalidatePath(`/${locale}/dashboard`);
}
export async function toggleRemind(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const id = s(f, "campaign_id");
  if (!sb || !user || !UUID.test(id)) return;
  await sb.from("bookmarks").update({ remind: f.get("on") === "1" }).eq("user_id", user.id).eq("campaign_id", id);
  revalidatePath(`/${locale}`, "layout");
}
export async function addContribution(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "campaign_id"), amount = Number(s(f, "amount", 20).replace(/[\s,]/g, "")), method = s(f, "method", 30);
  if (!UUID.test(id) || !Number.isFinite(amount) || amount <= 0 || amount > 50000000) return fail(d.common.required);
  const anonymous = f.get("anonymous") === "on";
  const sentOn = /^\d{4}-\d{2}-\d{2}$/.test(s(f, "sent_on", 10)) && !Number.isNaN(Date.parse(s(f, "sent_on", 10))) && Date.parse(s(f, "sent_on", 10)) <= Date.now() + 36e5 * 36 ? s(f, "sent_on", 10) : null;
  const receipt = s(f, "receipt", 200);
  if (receipt) {
    if (!new RegExp(`^${user.id}/[a-z0-9-]{8,60}\\.(webp|jpg|jpeg|png|pdf)$`).test(receipt)) return fail(d.common.error);
    const name = receipt.slice(user.id.length + 1);
    const { data: found, error: listError } = await sb.storage.from("documents").list(user.id, { search: name, limit: 10 });
    if (listError || !found?.some((object) => object.name === name)) return fail(d.common.error);
  }
  const { error } = await sb.from("contributions").insert({
    reference: s(f, "reference", 60) || null, sent_on: sentOn, sender_phone: s(f, "sender_phone", 30) || null, receipt_path: receipt || null,
    campaign_id: id, user_id: user.id, amount: Math.round(amount * 100) / 100, currency: s(f, "currency") === "USD" ? "USD" : "HTG",
    method: METHOD_IDS.includes(method) ? method : null, display_name: anonymous ? null : s(f, "display_name", 80) || null, anonymous, message: s(f, "message", 500) || null,
  });
  if (error) return fail(/limit/i.test(error.message) ? error.message : d.common.error);
  after(() => drainOutbox());
  revalidatePath(`/${locale}`, "layout");
  return done(d.support.sentDone);
}
export async function addVouch(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "campaign_id"), role = s(f, "role"), statement = s(f, "statement", 600);
  if (!UUID.test(id) || !(VOUCH_ROLES as readonly string[]).includes(role) || statement.length < 10) return fail(d.common.required);
  const { error } = await sb.from("vouches").insert({ campaign_id: id, voucher_id: user.id, role, organization: s(f, "organization", 120) || null, statement });
  if (error) return fail(d.common.error);
  return done(d.campaign.vouchSent);
}
export async function reportCampaign(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "campaign_id"), reason = s(f, "reason");
  if (!UUID.test(id) || !(REASONS as readonly string[]).includes(reason)) return fail(d.common.required);
  const { error } = await sb.from("reports").insert({ campaign_id: id, reporter_id: user.id, reason, body: s(f, "body", 2000) });
  if (error) return fail(/limit/i.test(error.message) ? error.message : d.common.error);
  return done(d.report.sent);
}
export async function sendContact(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (f.get("website")) return done(d.contact.sent);
  if (!sb) return fail(d.common.error);
  const email = s(f, "email", 254), body = s(f, "body", 4000);
  if (!EMAIL.test(email) || !body) return fail(d.common.required);
  const { error } = await sb.from("contact_messages").insert({ user_id: user?.id ?? null, name: s(f, "name", 120) || null, email, topic: s(f, "topic", 60) || null, body });
  if (error) return fail(/Too many/i.test(error.message) ? error.message : d.common.error);
  return done(d.contact.sent);
}
export async function submitAppeal(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const body = s(f, "body", 2000), cid = s(f, "campaign_id");
  if (body.length < 10) return fail(d.common.required);
  const { error } = await sb.from("appeals").insert({ user_id: user.id, campaign_id: UUID.test(cid) ? cid : null, body });
  return error ? fail(d.common.error) : done(d.dash.appealSent);
}
export async function markNotificationsRead(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  if (!sb || !user) return;
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath(`/${locale}`, "layout");
}

/** A supporter writes to the organizers of a fundraiser, or an organizer answers an existing thread. */
export async function sendMessage(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const cid = s(f, "id"), sid = s(f, "with") || user.id, body = s(f, "body", 1500);
  const m = followUp[locale].msg;
  if (!UUID.test(cid) || !UUID.test(sid)) return fail(d.common.required);
  if (!body) return fail(m.empty);
  const { data, error } = await sb.rpc("send_message", { cid, sid, msg: body });
  if (error || data === "forbidden" || data === "not_found") return fail(m.failed);
  if (data === "rate") return fail(m.rate);
  if (data === "blocked") return fail(m.blocked);
  if (data !== "ok") return fail(m.failed);
  revalidatePath(`/${locale}`, "layout");
  return done(m.sent);
}

/** Anonymous visit and share counts for organizers. Silent: never fails the page. */
export async function recordStat(cid: string, kind: "view" | "share") {
  if (!UUID.test(cid) || (kind !== "view" && kind !== "share")) return;
  const sb = await db();
  if (!sb) return;
  await sb.rpc("record_stat", { cid, k: kind });
}
/** An organizer stops (or allows again) messages from one supporter on one fundraiser. */
export async function blockThread(f: FormData) {
  const { locale, sb, user } = await ctx(f);
  const cid = s(f, "id"), sid = s(f, "with");
  if (!sb || !user || !UUID.test(cid) || !UUID.test(sid)) return;
  await sb.rpc("block_thread", { cid, sid, on_off: s(f, "on") === "1" });
  revalidatePath(`/${locale}/dashboard/messages/${cid}`);
}

/** A follow belongs to the signed-in follower; callers cannot choose its owner. */
export async function followProfile(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "profile_id"), on = s(f, "on") === "1";
  if (!UUID.test(id) || id === user.id) return fail(d.common.required);
  const result = on
    ? await sb.from("profile_follows").upsert({ follower_id: user.id, followed_id: id }, { onConflict: "follower_id,followed_id", ignoreDuplicates: true })
    : await sb.from("profile_follows").delete().eq("follower_id", user.id).eq("followed_id", id);
  if (result.error) return fail(d.common.error);
  const { data: target } = await sb.from("profiles").select("username").eq("id", id).maybeSingle();
  revalidatePath(`/${locale}/u/${id}`);
  if (target?.username) revalidatePath(`/${locale}/u/${target.username}`);
  return { ok: true, message: on ? profileCopy(locale).followed : profileCopy(locale).unfollowed, following: on };
}
export async function sendProfileMessage(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "profile_id"), body = s(f, "body", 1501), m = followUp[locale].msg;
  if (!UUID.test(id) || id === user.id) return fail(d.common.required);
  if (!body || body.length > 1500) return fail(m.empty);
  const { data, error } = await sb.rpc("send_profile_message", { target: id, msg: body });
  if (error) return fail(m.failed);
  if (data === "rate") return fail(m.rate);
  if (data === "blocked") return fail(m.blocked);
  if (data !== "ok") return fail(m.failed);
  revalidatePath(`/${locale}`, "layout");
  return done(m.sent);
}
export async function blockProfileMessages(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "profile_id"), on = s(f, "on") === "1";
  if (!UUID.test(id) || id === user.id) return fail(d.common.required);
  const result = on
    ? await sb.from("profile_message_blocks").upsert({ user_id: user.id, blocked_id: id }, { onConflict: "user_id,blocked_id", ignoreDuplicates: true })
    : await sb.from("profile_message_blocks").delete().eq("user_id", user.id).eq("blocked_id", id);
  if (result.error) return fail(d.common.error);
  revalidatePath(`/${locale}/dashboard/messages/people/${id}`);
  return done(d.common.saved);
}
export async function reportProfile(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "profile_id"), reason = s(f, "reason");
  if (!UUID.test(id) || id === user.id || !(PROFILE_REASONS as readonly string[]).includes(reason)) return fail(d.common.required);
  const { error } = await sb.from("reports").insert({ profile_id: id, reporter_id: user.id, reason, body: s(f, "body", 2000) });
  return error ? fail(/limit/i.test(error.message) ? d.auth.rate : d.common.error) : done(d.report.sent);
}

export async function postCampaignComment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "campaign_id"), body = s(f, "body", 2001), c = commentCopy(locale);
  if (!UUID.test(id)) return fail(d.common.required);
  if (!body || body.length > 2000) return fail(c.invalid);
  const { error } = await sb.from("campaign_comments").insert({ campaign_id: id, author_id: user.id, body });
  if (error) return fail(/limit/i.test(error.message) ? c.rate : d.common.error);
  const { data } = await sb.from("campaigns").select("slug").eq("id", id).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/${locale}/campaigns/${data.slug}`);
    if (Number(s(f, "comments_page")) > 1) redirect(`/${locale}/campaigns/${data.slug}#comments`);
  }
  return done(c.posted);
}
export async function deleteCampaignComment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { locale, d, sb, user } = await ctx(f);
  if (!sb || !user) return fail(d.common.signInFirst);
  const id = s(f, "comment_id");
  if (!UUID.test(id)) return fail(d.common.required);
  const { data, error } = await sb.rpc("delete_campaign_comment", { comment_id: id });
  if (error || typeof data !== "string") return fail(d.common.error);
  revalidatePath(`/${locale}/campaigns/${data}`);
  return done(commentCopy(locale).deleted);
}
