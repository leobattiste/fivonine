"use server";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { isLocale, locales } from "@/lib/i18n";
import { isCountry } from "@/lib/countries";
import { originalCampaignUrl, type Localized } from "@/lib/external-campaigns";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";
const value = (f: FormData, key: string, max = 160) =>
  String(f.get(key) ?? "")
    .trim()
    .slice(0, max);
const translations = (f: FormData, key: string, max: number) =>
  Object.fromEntries(
    locales.map((l) => [l, value(f, `${key}_${l}`, max)]),
  ) as Localized;
const refresh = () => revalidatePath("/", "layout");
export async function saveExternalCampaign(
  _: ActionResult,
  f: FormData,
): Promise<ActionResult> {
  const locale = value(f, "locale");
  if (!isLocale(locale)) return { ok: false, message: "Unknown language." };
  await requireAdmin(locale);
  const source_url = originalCampaignUrl(value(f, "source_url", 2048)),
    title = translations(f, "title", 160),
    summary = translations(f, "summary", 3000),
    organizer = value(f, "organizer"),
    category = value(f, "category", 60),
    country_code = value(f, "country_code", 2),
    location = value(f, "location"),
    status = value(f, "status", 12),
    id = value(f, "id", 36);
  if (
    !source_url ||
    title.en.length < 4 ||
    summary.en.length < 20 ||
    organizer.length < 2 ||
    location.length < 2 ||
    !isCountry(country_code) ||
    !["draft", "published", "archived"].includes(status) ||
    f.get("reviewed") !== "on" ||
    (id &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      ))
  )
    return {
      ok: false,
      message:
        "Check the required fields, original campaign URL, and review confirmation.",
    };
  const sb = await db();
  if (!sb) return { ok: false, message: "Service unavailable." };
  const { data: cat, error: ce } = await sb
    .from("categories")
    .select("slug")
    .eq("slug", category)
    .eq("active", true)
    .maybeSingle();
  if (ce || !cat) return { ok: false, message: "Choose an active category." };
  const date = value(f, "source_published_at", 10);
  if (
    date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)
  )
    return { ok: false, message: "Choose a valid original publication date." };
  const slug =
    "external-" +
    title.en
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 65) +
    "-" +
    crypto.randomUUID().slice(0, 8);
  const { error } = await sb.rpc("save_external_campaign", {
    payload: {
      ...(id ? { id } : {}),
      slug,
      title,
      summary,
      source_url,
      organizer,
      category,
      country_code,
      location,
      status,
      source_published_at: date ? date + "T00:00:00Z" : null,
    },
  });
  if (error)
    return {
      ok: false,
      message:
        error.code === "23505"
          ? "That original campaign is already listed. Edit its existing listing."
          : "The external campaign could not be saved.",
    };
  refresh();
  return { ok: true, message: "External campaign saved." };
}
export async function saveCuratorProfile(
  _: ActionResult,
  f: FormData,
): Promise<ActionResult> {
  const locale = value(f, "locale");
  if (!isLocale(locale)) return { ok: false, message: "Unknown language." };
  await requireAdmin(locale);
  const name = value(f, "name", 120),
    bio = translations(f, "bio", 2000);
  if (name.length < 2 || !bio.en)
    return { ok: false, message: "Add the profile name and an English bio." };
  const sb = await db();
  if (!sb) return { ok: false, message: "Service unavailable." };
  const { error } = await sb.rpc("save_curator_profile", {
    profile_name: name,
    profile_bio: bio,
  });
  if (error) return { ok: false, message: "Profile could not be saved." };
  refresh();
  return { ok: true, message: "Curator profile saved." };
}
