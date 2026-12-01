import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n";

export default async function Fundraisers({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { status } = await searchParams;
  const query = new URLSearchParams({ tab: "campaigns" });
  if (status) query.set("status", status);
  redirect(`/${locale}/dashboard?${query}`);
}
