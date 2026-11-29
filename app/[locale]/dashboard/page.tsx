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
import BioField from "@/components/BioField";
import ProfileLocation from "@/components/ProfileLocation";
import { SOCIALS } from "@/lib/socials";
import { saveProfile } from "@/app/actions";
import { db } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth";
import { followUp } from "@/lib/dict/follow-up";
import { getCategories, getThreads, myBookmarks } from "@/lib/data";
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
  const d = t(locale), x = d.dash, p = viewer.profile, pf = followUp[locale].pf, ac = accountCopy(locale);
  const soc = (p.socials ?? {}) as Record<string, string>;
  const toggle = (name: string, label: string, hint: string, on: boolean) => (
    <label className="settings-toggle"><span>{label}<small className="muted">{hint}</small></span><input type="checkbox" className="switch" name={name} defaultChecked={on} /></label>
  );
  return (
    <>
      <header className="row spread end"><h1>{d.x.nav.profile}</h1>
        {p.public_profile && <Link className="btn small" href={`/${locale}/u/${viewer.id}`}><Icon name="eye" size={16} />{pf.preview}</Link>}
      </header>
      <div className="manage-grid">
        <ActionForm action={saveProfile} locale={locale} className="panel">
          <label className="field"><span>{x.displayName}</span><input className="input" name="display_name" required maxLength={80} defaultValue={p.display_name} /></label>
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
            {toggle("show_bio", ac.bioPublic, pf.privacyHint.bio, p.show_bio)}
            {toggle("show_location", ac.locationPublic, pf.privacyHint.loc, p.show_location)}
            <p className="small muted">{ac.privacyHint}</p>
          </div>
          <div className="stack tight account-info">
            <span className="small muted">{pf.email}</span>
            <strong>{viewer.email}</strong>
            <span className="small muted">{pf.emailHint} <Link href={`/${locale}/dashboard?tab=settings`}>{pf.emailLink}</Link></span>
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
