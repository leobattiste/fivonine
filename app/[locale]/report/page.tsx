import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm, { Submit } from "@/components/ActionForm";
import { reportCampaign, reportProfile } from "@/app/actions";
import { getViewer } from "@/lib/auth";
import { getCampaign, getProfile } from "@/lib/data";
import { getProfileConversation } from "@/lib/profile-data";
import { profileCopy, PROFILE_REASONS } from "@/lib/profile-copy";
import { REASONS } from "@/lib/constants";
import { isLocale, t } from "@/lib/i18n";
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ campaign?: string; profile?: string }> };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params, sp = await searchParams;
  return isLocale(locale) ? { title: sp.profile ? profileCopy(locale).reportTitle : t(locale).report.title, robots: { index: false } } : {};
}
export default async function Report({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = t(locale), x = d.report, sp = await searchParams;
  const [viewer, data] = await Promise.all([getViewer(), sp.campaign ? getCampaign(sp.campaign) : null]);
  if (sp.profile && sp.campaign) notFound();
  const c = profileCopy(locale);
  const p = sp.profile ? await getProfile(sp.profile) : null;
  const conversation = sp.profile && !p && viewer && /^[0-9a-f-]{36}$/.test(sp.profile) ? await getProfileConversation(sp.profile) : null;
  const profile = p ? { id: p.id, name: p.kind === "organization" && p.org_name ? p.org_name : p.display_name, username: p.username, public_profile: p.public_profile } : conversation?.peer;
  if (sp.profile && (!profile || profile.id === viewer?.id)) notFound();
  const target = profile ? { id: profile.id, title: profile.name, href: profile.public_profile ? `/${locale}/u/${profile.username ?? profile.id}` : `/${locale}/dashboard/messages/people/${profile.id}` } : data ? { id: data.campaign.id, title: data.campaign.title, href: `/${locale}/campaigns/${data.campaign.slug}` } : null;
  const query = new URLSearchParams();
  if (sp.profile) query.set("profile", sp.profile); else if (sp.campaign) query.set("campaign", sp.campaign);
  const next = `/${locale}/report${query.size ? `?${query}` : ""}`;
  return (
    <div className="wrap page"><div className="contact-layout">
      <div className="stack" style={{ gap: 24 }}><header className="page-head"><h1>{profile ? c.reportTitle : x.title}</h1><p className="lead">{profile ? c.reportSub : x.sub}</p></header>
      {!target ? (
        <div className="empty"><p>{x.pick}</p><Link className="btn" href={`/${locale}/explore`}>{d.x.nav.explore}</Link></div>
      ) : !viewer ? (
        <div className="empty"><p>{d.auth.sub}</p><Link className="btn primary" href={`/${locale}/login?next=${encodeURIComponent(next)}`}>{d.nav.signIn}</Link></div>
      ) : (
        <ActionForm action={profile ? reportProfile : reportCampaign} locale={locale} className="panel" reset>
          <input type="hidden" name={profile ? "profile_id" : "campaign_id"} value={target.id} />
          <p><Link href={target.href} prefetch={false}><strong>{target.title}</strong></Link></p>
          <fieldset className="field"><legend>{x.reason}</legend>
            {(profile ? PROFILE_REASONS : REASONS).map((r, i) => <label key={r} className="check"><input type="radio" name="reason" value={r} required defaultChecked={i === 0} /><span>{d.reasons[r]}</span></label>)}
          </fieldset>
          <label className="field"><span>{x.details}</span><textarea className="input" name="body" rows={5} maxLength={2000} /></label>
          <Submit>{x.send}</Submit>
        </ActionForm>
      )}
      </div>
      <aside className="panel mint"><h2>{d.x.pages.safety.wrongTitle}</h2><ol className="checklist">{d.x.pages.safety.wrong.map((w) => <li key={w}><span>{w}</span></li>)}</ol><p className="small muted">{d.x.pages.safety.limits}</p></aside>
    </div></div>
  );
}
