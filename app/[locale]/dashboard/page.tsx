import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import ActionForm, { Submit } from "@/components/ActionForm";
import DashNav from "@/components/DashNav";
import AccountSettings from "@/components/AccountSettings";
import { accountCopy } from "@/lib/account-copy";
import { FundraiserCard } from "@/components/Campaign";
import { AvatarInput } from "@/components/Uploads";
import { saveProfile } from "@/app/actions";
import { db } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth";
import { followUp } from "@/lib/dict/follow-up";
import { getCategories, getThreads, myBookmarks } from "@/lib/data";
import { DEPARTMENTS } from "@/lib/constants";
import { isLocale, t, type Locale } from "@/lib/i18n";
export const metadata: Metadata = { robots: { index: false } };
const TABS = ["profile", "saved", "messages", "settings"] as const;

export default async function Dashboard({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await requireViewer(locale, `/${locale}/dashboard`);
  const d = t(locale), sp = await searchParams;
  if (sp.tab === "campaigns") redirect(`/${locale}/fundraisers`);
  if (sp.tab === "support") redirect(`/${locale}/impact`);
  if (sp.tab === "notifications") redirect(`/${locale}/notifications`);
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as (typeof TABS)[number]) : "profile";
  return (
    <div className="wrap page">
      <div className="dash-shell">
        <DashNav locale={locale} tab={tab} />
        <div className="stack" style={{ gap: 28, minWidth: 0 }}>
          {viewer.profile.banned && <p className="notice err"><Icon name="lock" size={18} />{d.dash.restricted}</p>}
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
  const m = followUp[locale].msg, items = await getThreads();
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  return (
    <>
      <header className="stack tight"><h1>{m.title}</h1><p className="muted measure">{m.intro}</p></header>
      {!items.length ? <div className="empty"><span className="icon-box"><Icon name="mail" size={24} /></span><p>{m.none}</p></div> : (
        <ul className="list thread-list">
          {items.map((x) => (
            <li key={`${x.campaign_id}-${x.supporter_id}`}>
              <Link href={`/${locale}/dashboard/messages/${x.campaign_id}${x.as_organizer ? `?with=${x.supporter_id}` : ""}`} className="stack tight" style={{ flex: "1 1 280px", textDecoration: "none", color: "inherit" }}>
                <strong>{x.other_name ?? (x.as_organizer ? m.supporter : m.organizer)}{x.unread > 0 && <span className="count" style={{ marginLeft: 8 }}>{x.unread}</span>}</strong>
                <span className="small muted">{x.title} · {fmt.format(new Date(x.last_at))}</span>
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
  const d = t(locale), x = d.dash, p = viewer.profile;
  return (
    <>
      <header className="row spread end"><h1>{d.x.nav.profile}</h1>
        {p.public_profile && <Link className="arrow-link small" href={`/${locale}/u/${viewer.id}`}>{x.publicProfile}<Icon name="arrow" size={16} /></Link>}
      </header>
      <div className="manage-grid">
        <ActionForm action={saveProfile} locale={locale} className="panel">
          <label className="field"><span>{x.displayName}</span><input className="input" name="display_name" required maxLength={80} defaultValue={p.display_name} /></label>
          <AvatarInput locale={locale} initial={p.avatar_path} />
          <label className="field"><span>{x.bio}</span><textarea className="input" name="bio" rows={3} maxLength={600} defaultValue={p.bio} /></label>
          <div className="cols-2">
            <label className="field"><span>{d.create.department}</span><select className="input" name="department" defaultValue={p.department ?? ""}><option value="">{d.create.choose}</option>{DEPARTMENTS.map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="field"><span>{x.city}</span><input className="input" name="city" maxLength={80} defaultValue={p.city ?? ""} /></label>
          </div>
          <label className="field"><span>{x.accountType}</span><select className="input" name="kind" defaultValue={p.kind}><option value="individual">{x.individual}</option><option value="organization">{x.organization}</option></select></label>
          <div className="cols-2">
            <label className="field"><span>{x.orgName}</span><input className="input" name="org_name" maxLength={120} defaultValue={p.org_name ?? ""} /></label>
            <label className="field"><span>{x.orgType}</span><input className="input" name="org_type" maxLength={60} placeholder={x.orgTypeHint} defaultValue={p.org_type ?? ""} /></label>
          </div>
          {p.kind === "organization" && <p className="small muted">{p.org_verified ? x.orgVerified : x.orgPending}</p>}
          <div className="stack" style={{ marginTop: 6 }}>
            <h2>{accountCopy(locale).privacy}</h2>
            <input type="hidden" name="profile_visibility" value="1" />
            <label className="settings-toggle"><span>{accountCopy(locale).profilePublic}</span><input type="checkbox" name="public_profile" defaultChecked={p.public_profile} /></label>
            <label className="settings-toggle"><span>{accountCopy(locale).bioPublic}</span><input type="checkbox" name="show_bio" defaultChecked={p.show_bio} /></label>
            <label className="settings-toggle"><span>{accountCopy(locale).locationPublic}</span><input type="checkbox" name="show_location" defaultChecked={p.show_location} /></label>
            <p className="small muted">{accountCopy(locale).privacyHint}</p>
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
