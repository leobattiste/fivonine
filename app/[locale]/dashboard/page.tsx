import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import ActionForm, { Submit } from "@/components/ActionForm";
import { getProfileThreads } from "@/lib/profile-data";
import { profileCopy } from "@/lib/profile-copy";
import DashNav from "@/components/DashNav";
import CampaignsTab from "@/components/dashboard/CampaignsTab";
import DonationsTab from "@/components/dashboard/DonationsTab";
import AccountSettings from "@/components/AccountSettings";
import { accountCopy } from "@/lib/account-copy";
import { FundraiserCard } from "@/components/Campaign";
import { AvatarInput } from "@/components/Uploads";
import BioField from "@/components/BioField";
import UsernameField from "@/components/UsernameField";
import ProfileLocation from "@/components/ProfileLocation";
import { SOCIALS } from "@/lib/socials";
import { saveProfile } from "@/app/actions";
import { db } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth";
import { followUp } from "@/lib/dict/follow-up";
import { getCategories, getThreads, myBookmarks } from "@/lib/data";
import { isLocale, t, type Locale } from "@/lib/i18n";
export const metadata: Metadata = { robots: { index: false } };
const TABS = ["profile", "campaigns", "donations", "saved", "messages", "settings"] as const;

export default async function Dashboard({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string; status?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = t(locale), sp = await searchParams;
  if (sp.tab === "support") redirect(`/${locale}/dashboard?tab=donations`);
  if (sp.tab === "notifications") redirect(`/${locale}/notifications`);
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as (typeof TABS)[number]) : "profile";
  const query = new URLSearchParams();
  if (tab !== "profile") query.set("tab", tab);
  if (tab === "campaigns" && sp.status) query.set("status", sp.status);
  const viewer = await requireViewer(locale, `/${locale}/dashboard${query.size ? `?${query}` : ""}`);
  return (
    <div className="wrap page">
      <div className="dash-shell">
        <DashNav locale={locale} tab={tab} />
        <div className="stack" style={{ gap: 28, minWidth: 0 }}>
          {viewer.profile.banned && <p className="notice err"><Icon name="lock" size={18} />{d.dash.restricted}</p>}
          {tab === "campaigns" && <CampaignsTab locale={locale} viewerId={viewer.id} />}
          {tab === "donations" && <DonationsTab locale={locale} viewerId={viewer.id} />}
          {tab === "messages" && <MessagesTab locale={locale} />}
          {tab === "saved" && <Saved locale={locale} viewerId={viewer.id} />}
          {tab === "profile" && <Profile locale={locale} viewer={viewer} />}
          {tab === "settings" && <Settings locale={locale} viewer={viewer} />}
        </div>
      </div>
    </div>
  );
}

async function MessagesTab({ locale }: { locale: Locale }) {
  const m = followUp[locale].msg;
  const [campaigns, people] = await Promise.all([getThreads(), getProfileThreads()]);
  const items = [
    ...campaigns.map((x) => ({ key: `${x.campaign_id}-${x.supporter_id}`, href: `/${locale}/dashboard/messages/${x.campaign_id}${x.as_organizer ? `?with=${x.supporter_id}` : ""}`, name: x.other_name ?? (x.as_organizer ? m.supporter : m.organizer), title: x.title, last_at: x.last_at, last_body: x.last_body, unread: x.unread })),
    ...people.map((x) => ({ key: x.other_id, href: `/${locale}/dashboard/messages/people/${x.other_id}`, name: x.other_name, title: "", last_at: x.last_at, last_body: x.last_body, unread: x.unread })),
  ].sort((a, b) => b.last_at.localeCompare(a.last_at));
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  return (
    <>
      <header className="stack tight"><h1>{m.title}</h1><p className="muted measure">{profileCopy(locale).inboxIntro}</p></header>
      {!items.length ? <div className="empty"><span className="icon-box"><Icon name="mail" size={24} /></span><p>{m.none}</p></div> : (
        <ul className="list thread-list">
          {items.map((x) => (
            <li key={x.key}>
              <Link href={x.href} prefetch={false} className="stack tight" style={{ flex: "1 1 280px", textDecoration: "none", color: "inherit" }}>
                <strong>{x.name}{x.unread > 0 && <span className="count" style={{ marginLeft: 8 }}>{x.unread}</span>}</strong>
                <span className="small muted">{x.title && `${x.title} · `}{fmt.format(new Date(x.last_at))}</span>
                <span className="small clamp-2">{x.last_body}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
async function Saved({ locale, viewerId }: { locale: Locale; viewerId: string }) {
  const d = t(locale);
  const [items, cats] = await Promise.all([myBookmarks(viewerId), getCategories(true)]);
  return (
    <>
      <h1>{d.x.nav.saved}</h1>
      {!items.length ? <div className="empty"><span className="icon-box"><Icon name="bookmark" size={24} /></span><p>{d.dash.noSaved}</p><Link className="btn" href={`/${locale}/explore`}>{d.x.nav.explore}</Link></div>
        : <div className="grid-cards">{items.map((c) => <FundraiserCard key={c.id} c={c} locale={locale} cats={cats} />)}</div>}
    </>
  );
}
async function Profile({ locale, viewer }: { locale: Locale; viewer: Awaited<ReturnType<typeof requireViewer>> }) {
  const d = t(locale), x = d.dash, p = viewer.profile, pf = followUp[locale].pf, ac = accountCopy(locale);
  const soc = (p.socials ?? {}) as Record<string, string>;
  const toggle = (name: string, label: string, hint: string, on: boolean) => (
    <label className="settings-toggle"><span>{label}<small className="muted">{hint}</small></span><input type="checkbox" className="switch" name={name} defaultChecked={on} /></label>
  );
  return (
    <>
      <header className="row spread end"><h1>{d.x.nav.profile}</h1>
        {p.public_profile && <Link className="btn small" href={`/${locale}/u/${p.username ?? viewer.id}`}><Icon name="eye" size={16} />{pf.preview}</Link>}
      </header>
      <div className="manage-grid">
        <ActionForm action={saveProfile} locale={locale} className="panel profile-form">
          <label className="field"><span>{pf.name}</span><input className="input" name="display_name" required maxLength={80} defaultValue={p.display_name} /></label>
          <UsernameField locale={locale} defaultValue={p.username} />
          <AvatarInput locale={locale} initial={p.avatar_path} name={p.display_name} />
          <BioField locale={locale} label={x.bio} defaultValue={p.bio} />
          <ProfileLocation locale={locale} country={p.country_code ?? null} department={p.department} city={p.city} />
          <div className="stack">
            <h2>{d.x.nav.socials}</h2>
            <div className="social-fields">
              {SOCIALS.map((n) => (
                <label key={n.key} className="social-field"><span className="si"><Icon name={n.icon} size={20} /></span>
                  <span className="visually-hidden">{n.label}</span>
                  <span className="at">{n.key === "tiktok" || n.key === "youtube" ? "@" : "/"}</span>
                  <input className="input" name={`social_${n.key}`} maxLength={200} placeholder={n.hint} defaultValue={soc[n.key] ?? ""} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                </label>
              ))}
              <label className="social-field"><span className="si"><Icon name="link" size={20} /></span>
                <span className="visually-hidden">{d.x.nav.otherLink}</span>
                <input className="input" name="social_other" maxLength={200} placeholder={d.x.nav.otherLink} defaultValue={soc.other ?? ""} inputMode="url" autoCapitalize="none" spellCheck={false} />
              </label>
            </div>
          </div>
          <div className="stack" style={{ marginTop: 6 }}>
            <h2>{ac.privacy}</h2>
            <input type="hidden" name="profile_visibility" value="1" />
            {toggle("public_profile", ac.profilePublic, pf.privacyHint.public, p.public_profile)}
          </div>
          <div><Submit>{d.common.save}</Submit></div>
        </ActionForm>
      </div>
    </>
  );
}

async function Settings({ locale, viewer }: { locale: Locale; viewer: Awaited<ReturnType<typeof requireViewer>> }) {
  const sb = await db();
  if (!sb) return <h1>{t(locale).x.nav.settings}</h1>;
  const [deletionResult, authResult] = await Promise.all([
    sb.from("account_deletion_requests").select("status").eq("user_id", viewer.id).maybeSingle(),
    sb.auth.getUser(),
  ]);
  return <AccountSettings
    locale={locale}
    profile={viewer.profile}
    email={viewer.email}
    verified={Boolean(authResult.data.user?.email_confirmed_at)}
    deletionRequested={Boolean(deletionResult.data)}
  />;
}
