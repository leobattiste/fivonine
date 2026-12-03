import type { Locale } from "./i18n";
export type Localized = Partial<Record<Locale, string>> & { en: string };
export type CuratorProfile = { slug: string; name: string; bio: Localized };
export type ExternalCampaign = {
  id: string;
  slug: string;
  curator_slug: string;
  title: Localized;
  summary: Localized;
  source_url: string;
  organizer: string;
  category: string;
  country_code: string;
  location: string;
  status: "draft" | "published" | "archived";
  source_checked_at: string;
  source_published_at: string | null;
  created_at: string;
};
export function localized(value: Localized, locale: Locale) {
  return value[locale]?.trim() || value.en;
}
export function originalCampaignUrl(value: string): string | null {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!["gofundme.com", "givebutter.com"].includes(host)) return null;
    if (
      !/^\/[A-Za-z0-9][A-Za-z0-9/_-]*\/?$/.test(u.pathname) ||
      (host === "gofundme.com" && !/^\/f\/[a-z0-9-]+\/?$/i.test(u.pathname))
    )
      return null;
    return `https://${host}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return null;
  }
}
export const sourcePlatform = (url: string) =>
  new URL(url).hostname.replace(/^www\./, "") === "gofundme.com"
    ? "GoFundMe"
    : "Givebutter";
export function matchesExternal(
  c: ExternalCampaign,
  f: {
    q?: string;
    category?: string;
    country?: string;
    since?: string;
    emergency?: boolean;
  },
) {
  const haystack = [
    ...Object.values(c.title),
    ...Object.values(c.summary),
    c.organizer,
    c.location,
  ]
    .join(" ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase();
  return (
    (!f.q ||
      haystack.includes(
        f.q.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(),
      )) &&
    (!f.category || c.category === f.category) &&
    (!f.country || c.country_code === f.country) &&
    (!f.since ||
      Boolean(c.source_published_at && c.source_published_at >= f.since)) &&
    (!f.emergency ||
      c.category === "emergency" ||
      c.category === "disaster-relief")
  );
}
