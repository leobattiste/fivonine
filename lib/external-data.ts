import "server-only";
import { db } from "./supabase/server";
import { checked } from "./data-errors";
import { FIXTURES } from "./fixtures";
import { externalSeeds, curatorSeed } from "./external-seeds";
import type { ExternalCampaign, CuratorProfile } from "./external-campaigns";
export async function listExternalCampaigns(
  admin = false,
): Promise<ExternalCampaign[]> {
  if (FIXTURES) return externalSeeds;
  const sb = await db();
  if (!sb) return [];
  let q = sb
    .from("external_campaigns")
    .select("*")
    .order("created_at", { ascending: false });
  if (!admin) q = q.eq("status", "published");
  return (
    (checked(await q, "external_campaigns").data as ExternalCampaign[]) ?? []
  );
}
export async function getExternalCampaign(
  slug: string,
): Promise<ExternalCampaign | null> {
  if (FIXTURES) return externalSeeds.find((c) => c.slug === slug) ?? null;
  const sb = await db();
  if (!sb) return null;
  return checked(
    await sb
      .from("external_campaigns")
      .select("*")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle(),
    "external_campaign",
  ).data as ExternalCampaign | null;
}
export async function getCurator(
  slug = "yonkoutmen",
): Promise<CuratorProfile | null> {
  if (FIXTURES) return slug === "yonkoutmen" ? curatorSeed : null;
  const sb = await db();
  if (!sb) return null;
  return checked(
    await sb
      .from("curator_profiles")
      .select("slug,name,bio")
      .eq("slug", slug)
      .maybeSingle(),
    "curator_profile",
  ).data as CuratorProfile | null;
}
