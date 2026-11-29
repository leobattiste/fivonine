import type { IconName } from "@/components/Icon";

export type SocialKey = "facebook" | "instagram" | "tiktok" | "youtube" | "x" | "linkedin" | "other";
export const SOCIALS: { key: Exclude<SocialKey, "other">; label: string; icon: IconName; url: (u: string) => string; hint: string }[] = [
  { key: "facebook", label: "Facebook", icon: "facebook", url: (u) => `https://www.facebook.com/${u}`, hint: "yourname" },
  { key: "instagram", label: "Instagram", icon: "instagram", url: (u) => `https://www.instagram.com/${u}`, hint: "yourname" },
  { key: "tiktok", label: "TikTok", icon: "tiktok", url: (u) => `https://www.tiktok.com/@${u}`, hint: "yourname" },
  { key: "youtube", label: "YouTube", icon: "youtube", url: (u) => `https://www.youtube.com/@${u}`, hint: "yourchannel" },
  { key: "x", label: "X", icon: "x_twitter", url: (u) => `https://x.com/${u}`, hint: "yourname" },
  { key: "linkedin", label: "LinkedIn", icon: "linkedin", url: (u) => `https://www.linkedin.com/in/${u}`, hint: "yourname" },
];
const NAME = /^[A-Za-z0-9._-]{1,60}$/;
/** Accepts "@name", "name" or a pasted profile link and returns the bare username, or "" if unusable. */
export function cleanUsername(raw: string): string {
  let v = raw.trim().replace(/^@+/, "");
  const m = /^(?:https?:\/\/)?(?:www\.|m\.)?[a-z0-9.-]+\.[a-z]{2,}\/(?:in\/|@)?@?([A-Za-z0-9._-]+)\/?(?:[?#].*)?$/i.exec(v);
  if (m) v = m[1];
  return NAME.test(v) ? v : "";
}
export function cleanOtherLink(raw: string): string {
  let v = raw.trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  v = v.replace(/^http:\/\//i, "https://");
  return /^https:\/\/[^\s<>"']{4,200}$/.test(v) && /^https:\/\/[^/\s]+\.[^/\s]{2,}/.test(v) ? v : "";
}
export function socialLinks(socials: unknown): { key: SocialKey; label: string; icon: IconName; href: string }[] {
  const s = (socials && typeof socials === "object" ? socials : {}) as Record<string, unknown>;
  const out: { key: SocialKey; label: string; icon: IconName; href: string }[] = [];
  for (const n of SOCIALS) { const u = typeof s[n.key] === "string" ? (s[n.key] as string) : ""; if (NAME.test(u)) out.push({ key: n.key, label: n.label, icon: n.icon, href: n.url(u) }); }
  const o = typeof s.other === "string" ? (s.other as string) : "";
  if (cleanOtherLink(o) === o && o) out.push({ key: "other", label: o.replace(/^https:\/\//, "").replace(/\/$/, ""), icon: "link", href: o });
  return out;
}
