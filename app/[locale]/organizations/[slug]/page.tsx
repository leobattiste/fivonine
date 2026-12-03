import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { getCurator, listExternalCampaigns } from "@/lib/external-data";
import { localized } from "@/lib/external-campaigns";
import { externalCopy } from "@/lib/dict/external-campaigns";
import { ExternalCampaignCard } from "@/components/ExternalCampaign";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const profile = await getCurator(slug);
  return profile
    ? { title: profile.name, description: localized(profile.bio, locale) }
    : {};
}
export default async function Curator({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [profile, campaigns] = await Promise.all([
    getCurator(slug),
    listExternalCampaigns(),
  ]);
  if (!profile) notFound();
  const items = campaigns.filter((c) => c.curator_slug === slug);
  return (
    <div className="wrap page">
      <header className="stack">
        <h1>{profile.name}</h1>
        <p className="lead">{localized(profile.bio, locale)}</p>
      </header>
      <section className="stack">
        <h2>{externalCopy[locale].list}</h2>
        <div className="grid-cards">
          {items.map((c) => (
            <ExternalCampaignCard key={c.id} campaign={c} locale={locale} />
          ))}
        </div>
      </section>
    </div>
  );
}
