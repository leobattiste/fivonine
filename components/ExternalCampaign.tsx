import Link from "next/link";
import Icon from "./Icon";
import {
  localized,
  sourcePlatform,
  type ExternalCampaign as Campaign,
  type CuratorProfile,
} from "@/lib/external-campaigns";
import { externalCopy } from "@/lib/dict/external-campaigns";
import type { Locale } from "@/lib/i18n";
import { fmtDate } from "@/lib/format";
export function ExternalCampaignCard({
  campaign: c,
  locale,
}: {
  campaign: Campaign;
  locale: Locale;
}) {
  const d = externalCopy[locale];
  return (
    <article className="fcard external-card">
      <Link
        href={`/${locale}/campaigns/${c.slug}`}
        className="external-cover"
        aria-label={localized(c.title, locale)}
      >
        <Icon name="globe" size={40} />
      </Link>
      <div className="stack tight">
        <p className="small muted">
          {d.badge} · {sourcePlatform(c.source_url)}
        </p>
        <h3>
          <Link href={`/${locale}/campaigns/${c.slug}`}>
            {localized(c.title, locale)}
          </Link>
        </h3>
        <p className="small">{localized(c.summary, locale)}</p>
        <p className="small muted">
          {c.organizer} · {c.location}
        </p>
      </div>
    </article>
  );
}
export function ExternalCampaignPage({
  campaign: c,
  curator,
  locale,
}: {
  campaign: Campaign;
  curator: CuratorProfile;
  locale: Locale;
}) {
  const d = externalCopy[locale],
    platform = sourcePlatform(c.source_url);
  return (
    <div className="wrap page">
      <header className="stack">
        <p className="small muted">
          {d.badge} · {platform}
        </p>
        <h1>{localized(c.title, locale)}</h1>
        <p>
          {d.organizer}: {c.organizer}
        </p>
        <p className="small muted">
          {c.location} · {d.updated}: {fmtDate(c.source_checked_at, locale)}
        </p>
        <p>
          {d.curated}{" "}
          <Link
            className="text-link"
            href={`/${locale}/organizations/${curator.slug}`}
          >
            {curator.name}
          </Link>
        </p>
      </header>
      <div className="external-detail-grid">
        <section className="stack">
          <div className="external-cover" aria-hidden="true">
            <Icon name="globe" size={56} />
          </div>
          <h2>{d.summary}</h2>
          <p className="story">{localized(c.summary, locale)}</p>
          <p className="small muted">{d.disclosure}</p>
          <p>{d.progress}</p>
          <a
            className="text-link"
            href={c.source_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {d.source} <Icon name="external" size={16} />
          </a>
        </section>
        <section className="external-donate stack">
          <h2>{d.support}</h2>
          <p>{d.notice}</p>
          <a
            className="btn primary"
            href={c.source_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {d.donate} {platform}
            <Icon name="external" size={18} />
          </a>
          <p className="small muted">
            {d.organizer}: {c.organizer}
          </p>
          <Link href={`/${locale}/organizations/${curator.slug}`}>
            {d.curated} {curator.name}
          </Link>
        </section>
      </div>
    </div>
  );
}
