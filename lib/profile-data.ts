import "server-only";
import { db } from "./supabase/server";
import { checked, unavailable } from "./data-errors";
import { FIXTURES } from "./fixtures";
export type ProfileThread = { other_id: string; other_name: string; last_body: string; last_at: string; unread: number };
export type ProfileConversation = {
  peer: { id: string; name: string; username: string | null; public_profile: boolean };
  messages: { id: string; body: string; created_at: string; mine: boolean }[];
  blocked: boolean; own_block: boolean;
};
export const FIXTURE_PEER = "00000000-0000-0000-0000-000000000009";
export async function followsProfile(viewerId: string, target: string) {
  if (FIXTURES) return false;
  const sb = (await db()) ?? unavailable("connection");
  const { data } = checked(await sb.from("profile_follows").select("followed_id").eq("follower_id", viewerId).eq("followed_id", target).maybeSingle(), "profile_follow");
  return Boolean(data);
}
export async function getProfileThreads(): Promise<ProfileThread[]> {
  if (FIXTURES) return [{ other_id: FIXTURE_PEER, other_name: "Jane Doe", last_body: "Hello!", last_at: "2026-11-30T15:00:00Z", unread: 1 }];
  const sb = (await db()) ?? unavailable("connection");
  const { data } = checked(await sb.rpc("my_profile_threads"), "profile_threads");
  return ((data ?? []) as ProfileThread[]).map((x) => ({ ...x, unread: Number(x.unread) }));
}
export async function getProfileConversation(target: string): Promise<ProfileConversation | null> {
  if (FIXTURES) return target === FIXTURE_PEER ? { peer: { id: target, name: "Jane Doe", username: "jane_doe", public_profile: true }, messages: [], blocked: false, own_block: false } : null;
  const sb = (await db()) ?? unavailable("connection");
  const { data } = checked(await sb.rpc("profile_conversation", { target }), "profile_conversation");
  return data as ProfileConversation | null;
}
