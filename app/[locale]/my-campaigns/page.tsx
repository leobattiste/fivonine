import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import CampaignsTab from "@/components/dashboard/CampaignsTab";
import { requireViewer } from "@/lib/auth";
import { isLocale, t } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale).x.nav.fundraisers, robots: { index: false, follow: false } } : {};
}

export default async function MyCampaigns({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { status } = await searchParams;
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  const viewer = await requireViewer(locale, `/${locale}/my-campaigns${query.size ? `?${query}` : ""}`);
  return (
    <div className="wrap page">
      {viewer.profile.banned && <p className="notice err"><Icon name="lock" size={18} />{t(locale).dash.restricted}</p>}
      <CampaignsTab locale={locale} viewerId={viewer.id} />
    </div>
  );
}
