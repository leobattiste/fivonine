import { getExternalCampaign, getCurator } from '@/lib/external-data';
import { localized } from '@/lib/external-campaigns';
import { ExternalCampaignPage } from '@/components/ExternalCampaign';
import { formText } from "@/lib/dict/form";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { followUp } from "@/lib/dict/follow-up";
import CampaignComments from "@/components/CampaignComments";
import { getCampaignComments, emptyComments } from "@/lib/comments";
import { commentCopy } from "@/lib/comment-copy";
import MessageForm from "@/components/MessageForm";
import SafeImg from "@/components/SafeImg";
import Icon from "@/components/Icon";
import ActionForm, { Submit } from "@/components/ActionForm";
import { Avatar, Cover, ReviewChecks, StatusPill, causeName, ownerName, place } from "@/components/Campaign";
import { SentForm, SupportMethods } from "@/components/Support";
import { SectionTabs, ShareBar, ViewBeacon } from "@/components/Bits";
import { addVouch, toggleBookmark, toggleRemind } from "@/app/actions";
import { getViewer } from "@/lib/auth";
import { getCampaign, getCategories, getChange, getSupportTally, getViewerState, ownerSince } from "@/lib/data";
import { SITE_URL, VOUCH_ROLES } from "@/lib/constants";
import { fmtDate, fmtMoney, mediaUrl } from "@/lib/format";
import { isLocale, t } from "@/lib/i18n";
import { storyHtml, storyText } from "@/lib/story";
import { createFlow } from "@/lib/dict/create-flow";

type P = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const data = await getCampaign(slug);
  if (!data) { const external=await getExternalCampaign(slug); return external ? {title:localized(external.title,locale),description:localized(external.summary,locale),alternates:{canonical:`/${locale}/campaigns/${slug}`}} : {}; }
  const c = data.campaign;
  return { title: c.title, description: storyText(c.story).slice(0, 160), alternates: { canonical: `/${locale}/campaigns/${c.slug}` }, robots: c.status === "live" || c.status === "completed" ? undefined : { index: false } };
}
export default async function FundraiserPage({ params, searchParams }: P & { searchParams: Promise<{ commentsPage?: string }> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const data = await getCampaign(slug);
  if (!data) { const external=await getExternalCampaign(slug); if (!external) notFound(); const curator=await getCurator(external.curator_slug); if(!curator)notFound(); return <ExternalCampaignPage campaign={external} curator={curator} locale={locale}/>; }
  const { campaign: c, methods, updates, contributions, vouches, team } = data;
  const d = t(locale), x = d.x.detail;
  const isPublic = c.status === "live" || c.status === "completed";
  const sp = await searchParams;
  const requestedPage = sp.commentsPage && /^\d{1,6}$/.test(sp.commentsPage) ? Math.max(1, Number(sp.commentsPage)) : 1;
  const [viewer, cats, since, comments] = await Promise.all([getViewer(), getCategories(true), c.owner ? ownerSince(c.owner.id) : null, isPublic ? getCampaignComments(c.id, requestedPage) : emptyComments]);
  const state = viewer ? await getViewerState(c.id, viewer.id) : { bookmarked: false, remind: false, vouched: false };
  const mine = viewer?.id === c.owner_id;
  const change = mine || viewer?.profile.role === "admin" ? await getChange(c.id) : null;
  const path = `/${locale}/campaigns/${c.slug}`, url = `${SITE_URL}${path}`;
  const where = place(c, locale), who = ownerName(c);
  const voice = mediaUrl(c.voice_path);
  const tally = isPublic ? await getSupportTally(c.id) : { reported: 0, confirmed: 0 };
  const relation = c.beneficiary_relation ? d.relations[c.beneficiary_relation as keyof typeof d.relations] : "";
  const hidden = (k: string, v: string) => <input type="hidden" name={k} value={v} />;

  return (
    <div className="wrap page" style={{ gap: 24 }}>
      {mine && <div className="row" style={{ justifyContent: "flex-end" }}>
        <Link className="btn small" href={`/${locale}/dashboard/campaigns/${c.id}`}><Icon name="settings" size={16} />{x.manage}</Link>
      </div>}
      {!isPublic && <p className="notice"><Icon name="lock" size={18} /><span><StatusPill status={c.status} locale={locale} /> {x.preview}</span></p>}
      {change && <p className="notice"><Icon name="clock" size={18} />{x.pendingChanges}</p>}


      <div className="f-grid">
        <div className="f-main f-a" style={{ minWidth: 0 }}>
      <header className="f-head">
        <h1>{c.title}</h1>
        <p className="f-meta">
          {where && <span><Icon name="pin" size={16} />{where}</span>}
          {c.published_at && <span><Icon name="calendar" size={16} />{d.campaign.posted} {fmtDate(c.published_at, locale)}</span>}
          {c.deadline && <span><Icon name="clock" size={16} />{d.campaign.deadline} {fmtDate(c.deadline, locale)}</span>}
        </p>
        <div className="row tight">
          {c.status === "completed" && <span className="tag solid">{d.campaign.completed}</span>}
          {c.emergency && <span className="tag solid">{d.campaign.emergency}</span>}
          {c.urgent && c.status === "live" && <span className="tag solid">{d.campaign.urgent}</span>}
          {c.cause && <Link className="chip" href={`/${locale}/explore?category=${c.cause}`}>{causeName(cats, c.cause, locale)}</Link>}
        </div>
      </header>
      <Cover c={c} className="f-cover" priority sizes="100vw" />
          <SectionTabs items={[["story", x.tabs.story], ["organizer", x.tabs.organizer], ["support", x.support], ["updates", x.tabs.updates, updates.length], ["supporters", followUp[locale].wall.title, contributions.length], ...(isPublic ? [["comments", commentCopy(locale).title, comments.total] as [string, string, number]] : [])]} />

          <section id="story" className="f-section" aria-label={x.tabs.story}>
            {voice && <div className="voice"><Icon name="mic" size={20} /><span className="small">{d.campaign.listen}</span><audio controls preload="none" src={voice} /></div>}
            <div className="story" lang={c.language} dangerouslySetInnerHTML={{ __html: storyHtml(c.story) }} />
            {Array.isArray(c.budget) && c.budget.length > 0 && (
              <section className="budget-public" aria-labelledby="budget-h">
                <h3 id="budget-h">{createFlow[locale].preview.budget}</h3>
                <ul className="budget-list">{c.budget.map((l, i) => <li key={i}><span>{l.label}</span><strong>{fmtMoney(Number(l.amount), c.goal_currency, locale)}</strong></li>)}</ul>
              </section>
            )}
            {c.video_url && <p><a className="btn small" href={c.video_url} target="_blank" rel="noopener noreferrer nofollow"><Icon name="external" size={16} />{d.campaign.video}<span className="sr"> ({d.x.common.newTab})</span></a></p>}
            {c.gallery.length > 0 && (
              <section className="stack"><h2>{formText[locale].ui.galleryTitle}</h2>
              <div className="gallery photo-mosaic" aria-label={formText[locale].ui.galleryTitle}>
                {c.gallery.map((g) => <div key={g} className="frame">{/\.(mp4|webm|mov)$/i.test(g) ? <video src={mediaUrl(g) ?? ""} controls playsInline preload="metadata" /> : <SafeImg src={mediaUrl(g) ?? ""} alt="" loading="lazy" />}</div>)}
              </div></section>
            )}
          </section>

          <section id="organizer" className="f-section" aria-labelledby="org-h">
            <h2 id="org-h">{x.tabs.organizer}</h2>
            {c.owner && (
              <div className="org-card">
                <div className="who">
                  <Avatar name={who} path={c.owner.avatar_path} size={56} />
                  <div><strong>{who}</strong>{since && <p className="small muted">{x.memberSince} {fmtDate(since, locale)}</p>}</div>

        </div>
                {team.length > 0 && <p className="small"><Icon name="group" size={16} /> {x.team}: {team.map((m) => m.profile?.display_name).filter(Boolean).join(", ")}</p>}
                <Link className="arrow-link small" href={`/${locale}/u/${c.owner.username ?? c.owner.id}`}>{x.profile}<Icon name="arrow" size={16} /></Link>
                {c.status === "live" && !mine && (viewer ? (
                  <details className="contact-org"><summary className="btn small"><Icon name="mail" size={16} />{followUp[locale].msg.contact}</summary><p className="small muted">{followUp[locale].msg.contactHint}</p><MessageForm locale={locale} id={c.id} /></details>
                ) : (
                  <Link className="btn small" href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/campaigns/${c.slug}`)}`}><Icon name="mail" size={16} />{followUp[locale].msg.signIn}</Link>
                ))}
              </div>
            )}
            <div className="stack tight">
              <h3>{x.checks}</h3>
              <ul className="checklist">
                <li><Icon name="check" size={18} /><span>{x.checkReviewed}</span></li>
                {c.tier !== "none" && <li><Icon name="badge" size={18} /><span><strong>{d.tiers[c.tier]}.</strong> {d.tierHelp[c.tier]}</span></li>}
              </ul>
              <Link className="arrow-link small" href={`/${locale}/verification#${c.tier}`}>{followUp[locale].ver.link}<Icon name="arrow" size={16} /></Link>
            </div>
            {vouches.length > 0 && (
              <div className="stack tight">
                <h3>{x.vouches}</h3>
                <ul className="vouch-list">
                  {vouches.map((v) => (
                    <li key={v.id}><p className="small"><strong>{v.voucher?.display_name ?? d.common.member}</strong> <span className="muted">{d.vouchRoles[v.role as keyof typeof d.vouchRoles]}{v.organization ? `, ${v.organization}` : ""}</span></p><p>{v.statement}</p></li>
                  ))}
                </ul>
              </div>
            )}
            {c.status === "live" && !mine && !state.vouched && (
              <details className="disclose">
                <summary>{d.campaign.vouchCta}</summary>
                {viewer ? (
                  <ActionForm action={addVouch} locale={locale} className="stack" reset>
                    {hidden("campaign_id", c.id)}
                    <p className="small muted">{d.campaign.vouchHelp}</p>
                    <label className="field"><span>{d.campaign.vouchRole}</span><select className="input" name="role" required>{VOUCH_ROLES.map((r) => <option key={r} value={r}>{d.vouchRoles[r]}</option>)}</select></label>
                    <label className="field"><span>{d.campaign.vouchOrg} <span className="opt">({d.common.optional})</span></span><input className="input" name="organization" maxLength={120} /></label>
                    <label className="field"><span>{d.campaign.vouchStatement}</span><textarea className="input" name="statement" rows={3} minLength={10} maxLength={600} required /></label>
                    <Submit>{d.campaign.vouchSend}</Submit>
                  </ActionForm>
                ) : <p><Link className="link" href={`/${locale}/login?next=${encodeURIComponent(path)}`}>{d.common.signInFirst}</Link></p>}
              </details>
            )}
            {!mine && <Link className="arrow-link small" href={`/${locale}/report?campaign=${c.slug}`}><Icon name="flag" size={16} />{x.report}</Link>}
          </section>

        </div>
        <section id="support" className="support f-section" aria-labelledby="support-h">
          <h2 id="support-h">{x.support}</h2>
          {c.goal_amount && (
            <div className="goal"><span className="small muted">{x.goal}</span><strong>{fmtMoney(Number(c.goal_amount), c.goal_currency, locale)}</strong><span className="xs muted">{x.goalNote}</span></div>
          )}
          <ReviewChecks tier={c.tier} locale={locale} withHelp />
          {c.status === "completed" ? <p className="notice"><Icon name="done" size={18} />{x.supportClosed}</p> : <p className="small">{x.supportIntro}</p>}
          {tally.reported > 0 && <p className="small support-tally"><Icon name="done" size={16} />{followUp[locale].tally(tally.reported, tally.confirmed)}</p>}
          {methods.length > 0 && c.status !== "completed" && <SupportMethods methods={methods} locale={locale} />}
          <p className="warn-line"><Icon name="shield" size={16} />{d.support.warning}</p>
          {c.status === "live" && <SentForm c={c} methods={methods} locale={locale} viewerName={viewer?.profile.display_name ?? ""} signedIn={Boolean(viewer)} />}
          <ShareBar url={url} title={c.title} locale={locale} cid={c.id} />
          <div className="support-tools">
            <form action={toggleBookmark}>
              {hidden("locale", locale)}{hidden("campaign_id", c.id)}{hidden("back", path)}{hidden("on", state.bookmarked ? "0" : "1")}
              <button className="btn small quiet" aria-pressed={state.bookmarked}><Icon name="bookmark" size={16} />{state.bookmarked ? d.campaign.saved : d.campaign.save}</button>
            </form>
            {state.bookmarked && (
              <form action={toggleRemind}>
                {hidden("locale", locale)}{hidden("campaign_id", c.id)}{hidden("on", state.remind ? "0" : "1")}
                <button className="btn small quiet" aria-pressed={state.remind}><Icon name="bell" size={16} />{d.campaign.remind}</button>
              </form>
            )}
            <Link className="btn small quiet" href={`${path}/flyer`}><Icon name="qr" size={16} />{d.campaign.flyer}</Link>
          </div>
        </section>
        <div className="f-main f-b" style={{ minWidth: 0 }}>
          <section id="updates" className="f-section" aria-labelledby="updates-h">
            <h2 id="updates-h">{x.tabs.updates}</h2>
            {updates.length ? (
              <ol className="timeline">
                {updates.map((u) => (
                  <li key={u.id}>
                    <time dateTime={u.created_at}>{fmtDate(u.created_at, locale)}{u.author?.display_name ? `, ${u.author.display_name}` : ""}</time>{u.final && <span className="tag solid">{followUp[locale].final.tag}</span>}
                    {u.body.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
                    {u.proof.length > 0 && (
                      <div className="gallery" aria-label={d.campaign.proof}>
                        {u.proof.map((g) => <div key={g} className="frame"><SafeImg src={mediaUrl(g) ?? ""} alt={d.campaign.proof} loading="lazy" /></div>)}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            ) : <p className="muted">{x.noUpdates}</p>}
          </section>
          <section id="supporters" className="f-section" aria-labelledby="wall-h">
            <h2 id="wall-h">{followUp[locale].wall.title}{contributions.length > 0 && <span className="muted"> · {contributions.length}</span>}</h2>
            {contributions.length === 0 ? <p className="muted">{followUp[locale].wall.empty}</p> : (() => {
              const row = (k: (typeof contributions)[number]) => {
                const name = k.anonymous || !k.display_name ? followUp[locale].wall.anon : k.display_name;
                return (
                  <li key={k.id}>
                    <span className="av" aria-hidden="true">{k.anonymous || !k.display_name ? <Icon name="heart" size={16} /> : name.slice(0, 1).toUpperCase()}</span>
                    <div><strong>{name}</strong> <span className="small muted">· {fmtDate(k.created_at, locale)}</span>{k.message && <p>{k.message}</p>}</div>
                  </li>
                );
              };
              return (
                <>
                  <ul className="wall">{contributions.slice(0, 6).map(row)}</ul>
                  {contributions.length > 6 && <details className="wall-more"><summary className="btn small">{followUp[locale].wall.all(contributions.length)}</summary><ul className="wall">{contributions.slice(6).map(row)}</ul></details>}
                </>
              );
            })()}
          </section>
          {isPublic && <CampaignComments locale={locale} campaignId={c.id} slug={c.slug} data={comments} viewer={viewer ? { banned: viewer.profile.banned } : null} />}
        </div>

      </div>
      {!mine && ["live", "completed"].includes(c.status) && <ViewBeacon cid={c.id} />}
    </div>
  );
}
