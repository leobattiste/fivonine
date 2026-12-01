import "server-only";
import { db } from "./supabase/server";
import { FIXTURES } from "./fixtures";
import { checked, unavailable } from "./data-errors";
export type CampaignComment = { id: string; body: string; created_at: string; author_id: string | null; username: string | null; name: string | null; organizer: boolean; can_delete: boolean };
export type CommentPage = { items: CampaignComment[]; total: number; page: number; pages: number };
export const emptyComments: CommentPage = { items: [], total: 0, page: 1, pages: 1 };
export async function getCampaignComments(id: string, page = 1): Promise<CommentPage> {
  if (FIXTURES) return id === "c1" ? { items: [
    { id: "00000000-0000-0000-0000-000000000020", body: "Thank you for sharing your story. Wishing you strength!", created_at: "2026-11-30T12:00:00Z", author_id: "00000000-0000-0000-0000-000000000009", username: "jane_doe", name: "Jane Doe", organizer: false, can_delete: process.env.FIVONINE_FIXTURE_USER === "admin" },
    { id: "00000000-0000-0000-0000-000000000021", body: "<script>alert('text only')</script>\nBon kouraj!", created_at: "2026-11-29T12:00:00Z", author_id: null, username: null, name: null, organizer: false, can_delete: process.env.FIVONINE_FIXTURE_USER === "admin" },
  ], total: 2, page: 1, pages: 1 } : emptyComments;
  const sb = (await db()) ?? unavailable("connection");
  const { data } = checked(await sb.rpc("campaign_comment_page", { cid: id, requested_page: page }), "campaign_comments");
  return (data as CommentPage | null) ?? emptyComments;
}
