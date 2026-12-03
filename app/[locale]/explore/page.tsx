import { listExternalCampaigns } from '@/lib/external-data';
import { matchesExternal } from '@/lib/external-campaigns';
import { externalCopy } from '@/lib/dict/external-campaigns';
import { ExternalCampaignCard } from '@/components/ExternalCampaign';
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import ExploreShell from "@/components/Explore";
import { FundraiserCard } from "@/components/Campaign";
import { getCategories, listCampaigns } from "@/lib/data";
import { PER_PAGE } from "@/lib/constants";
import { countryOptions, isCountry } from "@/lib/countries";
import { periodCutoff } from "@/lib/campaign-period";
import { isLocale, t } from "@/lib/i18n";

type Search = { q?: string; category?: string; cause?: string; country?: string; period?: string; emergency?: string; sort?: string; page?: string };
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: t(locale).x.explore.title, description: t(locale).x.explore.sub } : {};
}
export default async function Explore({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Search> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const sp = await searchParams, d = t(locale), x = d.x.explore;
  const requestedPage = Number(sp.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [cats, externalCampaigns] = await Promise.all([getCategories(), listExternalCampaigns()]);
  const requestedCategory = sp.category ?? sp.cause;
  const cause = cats.some((c) => c.slug === requestedCategory) ? requestedCategory : undefined;
  const country = isCountry(sp.country) ? sp.country : undefined;
  const publishedSince = periodCutoff(sp.period);
  const { items, total, page: actualPage } = await listCampaigns({ q: sp.q, cause, country, publishedSince, status: "all", emergency: sp.emergency === "1", sort: sp.sort, page });
  const external=externalCampaigns.filter(c=>matchesExternal(c,{q:sp.q,category:cause,country,since:publishedSince??undefined,emergency:sp.emergency==='1'}));
  const filtered = Boolean(sp.q || cause || country || publishedSince || sp.emergency);
  const pages = Math.ceil(total / PER_PAGE);
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ q: sp.q, category: cause, country, period: publishedSince ? sp.period : undefined, emergency: sp.emergency, sort: sp.sort }).filter(([, v]) => v) as [string, string][]);
    if (p > 1) q.set("page", String(p));
    return `/${locale}/explore${q.toString() ? `?${q}` : ""}`;
  };
  if (actualPage !== page) redirect(href(actualPage));
  const options = { causes: cats.map((c) => [c.slug, c[`name_${locale}`]] as [string, string]), places: countryOptions(locale).map(({ code, name }) => [code, name] as [string, string]) };
  return (
    <div className="wrap page" style={{ gap: 20 }}>
      <ExploreShell locale={locale} options={options}>
        {items.length ? (
          <div className="grid-cards">{items.map((c, i) => <FundraiserCard key={c.id} c={c} locale={locale} cats={cats} priority={i < 3} simplified />)}</div>
        ) : external.length&&page===1 ? null : (
          <div className="empty">
            <span className="icon-box"><Icon name="empty" size={26} /></span>
            <h2>{filtered ? x.emptyTitle : x.emptyAllTitle}</h2>
            <p>{filtered ? x.emptyBody : x.emptyAllBody}</p>
            <div className="row">
              {filtered && <Link className="btn" href={`/${locale}/explore`}>{x.clearAll}</Link>}
              <Link className="btn primary" href={`/${locale}/create`}><Icon name="plus" size={18} />{d.x.nav.share}</Link>
            </div>
          </div>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label={x.page(page, pages)} style={{ marginTop: 32 }}>
            {page > 1 ? <Link className="btn" href={href(page - 1)}><Icon name="left" size={18} />{x.prev}</Link> : <span />}
            <span className="small muted">{x.page(page, pages)}</span>
            {page < pages ? <Link className="btn" href={href(page + 1)}>{x.next}<Icon name="right" size={18} /></Link> : <span />}
          </nav>
        )}
        {page===1&&external.length>0&&<section className="stack external-discovery"><header className="row spread"><h2>{externalCopy[locale].heading}</h2><Link className="text-link" href={`/${locale}/organizations/yonkoutmen`}>Yonkoutmen</Link></header><div className="grid-cards">{external.map(c=><ExternalCampaignCard key={c.id} campaign={c} locale={locale}/>)}</div></section>}
      </ExploreShell>
    </div>
  );
}
