import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProfileActions from "@/components/ProfileActions";
import { getViewer } from "@/lib/auth";
import { followsProfile } from "@/lib/profile-data";
import { SITE_URL } from "@/lib/constants";
import Icon from "@/components/Icon";
import { Avatar, FundraiserCard } from "@/components/Campaign";
import { getCategories, getProfile, listCampaigns } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { profileLocation } from "@/lib/countries";
import { socialLinks } from "@/lib/socials";
import { followUp } from "@/lib/dict/follow-up";
import { isLocale, t } from "@/lib/i18n";
type P = { params: Promise<{ locale: string; id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const p = await getProfile(id);
  return p?.public_profile ? { title: p.kind === "organization" && p.org_name ? p.org_name : p.display_name } : {};
}
export default async function ProfilePage({ params }: P) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const [p, viewer] = await Promise.all([getProfile(id), getViewer()]);
  if (!p || p.banned || !p.public_profile) notFound();
  const d = t(locale);
  const [{ items }, cats, following] = await Promise.all([listCampaigns({ owner: p.id, status: "all", perPage: 24 }), getCategories(true), viewer && viewer.id !== p.id ? followsProfile(viewer.id, p.id) : false]);
  const links = socialLinks(p.socials);
  const name = p.kind === "organization" && p.org_name ? p.org_name : p.display_name;
  return (
    <div className="wrap page">
      <header className="row public-profile-head" style={{ gap: 20, alignItems: "center" }}>
        <Avatar name={name} path={p.avatar_path} size={96} />
        <div className="stack tight">
          <h1>{name}</h1>
          <p className="muted">@{p.username}</p>
          <p className="f-meta">
            {p.org_verified && <span className="check-tag"><Icon name="badge" size={16} />{d.profile.verifiedOrg}</span>}
            {p.kind === "organization" && p.org_type && <span>{p.org_type}</span>}
            {p.show_location && (p.city || p.department || p.country_code) && <span><Icon name="pin" size={16} />{profileLocation(p, locale)}</span>}
            <span>{d.profile.joined} {fmtDate(p.created_at, locale)}</span>
            {items.some((c) => c.status === "live") && <span>{followUp[locale].next.profile.live(items.filter((c) => c.status === "live").length)}</span>}
            {items.some((c) => c.status === "completed") && <span>{followUp[locale].next.profile.done(items.filter((c) => c.status === "completed").length)}</span>}
          </p>
          {p.show_bio && p.bio && <p className="measure">{p.bio}</p>}
          {links.length > 0 && (
            <ul className="social-links" aria-label={d.x.nav.socials}>
              {links.map((l) => (
                <li key={l.key}><a href={l.href} target="_blank" rel="noopener noreferrer nofollow" aria-label={`${l.label} (${p.display_name})`} title={l.label}><Icon name={l.icon} size={20} />{l.key === "other" && <span className="small">{l.label}</span>}</a></li>
              ))}
            </ul>
          )}
          <ProfileActions key={p.id} locale={locale} id={p.id} name={name} url={`${SITE_URL}/${locale}/u/${p.username ?? p.id}`} following={following} viewer={!viewer ? "guest" : viewer.id === p.id ? "owner" : viewer.profile.banned ? "restricted" : "member"} />
        </div>
      </header>
      <section className="stack"><h2>{d.profile.campaigns}</h2>
        {items.length ? <div className="grid-cards">{items.map((c) => <FundraiserCard key={c.id} c={c} locale={locale} cats={cats} />)}</div> : <div className="empty"><p>{d.profile.none}</p></div>}
      </section>
    </div>
  );
}
