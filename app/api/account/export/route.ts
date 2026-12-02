import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";
import { assuranceSatisfied } from "@/lib/assurance";
export const dynamic = "force-dynamic";
const COLLECTIONS = [
  "profile", "fundraisers", "bookmarks", "support_records", "vouches", "notifications",
  "contact_messages", "reports", "appeals", "team_memberships", "authored_updates",
  "proposed_changes", "deletion_requests", "follows", "profile_messages", "campaign_comments",
  "profile_message_blocks", "messages", "message_blocks", "owned_fundraiser_private_details",
  "owned_fundraiser_payment_methods", "owned_campaign_stats",
] as const;
export async function GET() {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
  };
  const sb = await db();
  if (!sb) return NextResponse.json({ error: "Unavailable" }, { status: 503, headers });
  const { data: { user }, error: authError } = await sb.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers });
  const { data: aal, error: aalError } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!assuranceSatisfied(aal, aalError))
    return NextResponse.json({ error: "Two-factor verification required" }, { status: 403, headers });
  let records: Record<string, unknown>;
  try {
    const { data, error } = await sb.rpc("export_my_account_data");
    if (error || !data || typeof data !== "object" || Array.isArray(data) ||
        COLLECTIONS.some(name => !Array.isArray(data[name])) ||
        data.profile.length !== 1 || data.profile[0]?.id !== user.id) {
      throw new Error("Export unavailable");
    }
    records = data;
  } catch {
    console.error("[account:export] data collection unavailable");
    return NextResponse.json({ error: "Export temporarily unavailable" }, { status: 503, headers });
  }
  const payload = JSON.stringify({
    exported_at:new Date().toISOString(), account:{id:user.id,email:user.email,
    email_confirmed_at:user.email_confirmed_at??null,created_at:user.created_at},
    records,
  }, null, 2);
  return new NextResponse(payload,{
    status:200,headers:{
      ...headers,
      "Content-Type":"application/json; charset=utf-8",
      "Content-Disposition":"attachment; filename=\"yon-kout-men-account-data.json\"",
    }
  });
}
