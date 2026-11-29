import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import DashNav from "@/components/DashNav";
import { Confirm } from "@/components/ActionForm";
import { Cover, StatusPill } from "@/components/Campaign";
import FundraiserFilter, { type FilterItem, type Group } from "@/components/FundraiserFilter";
import { deleteCampaign } from "@/app/actions";
import { requireViewer } from "@/lib/auth";
import { getCampaignStats, myCampaigns, myChanges, reviewNotes, unreadCount, withMethods } from "@/lib/data";
import { draftStep, DRAFT_STEPS } from "@/lib/draft-progress";
import { followUp } from "@/lib/dict/follow-up";
import { formText } from "@/lib/dict/form";
import { fmtDate, fmtMoney } from "@/lib/format";
import { isLocale, t } from "@/lib/i18n";
import type { Campaign, CampaignChange } from "@/lib/types";

export const metadata: Metadata = { robots: { index: false } };

function groupOf(c: Campaign, ch?: CampaignChange): Group {
  if (c.status === "needs_changes" || ch?.status === "needs_changes") return "needs";
  if (c.status === "draft") return "draft";
  if (c.status === "pending") return "pending";
  if (c.status === "live") return "live";
  if (c.status === "completed" || c.status === "closed") return "ended";
  return "other";
}

export default async function Fundraisers({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await requireViewer(locale, `/${locale}/dashboard/fundraisers`);
  const sp = await searchParams;
  const d = t(locale), x = d.x.dash, fl = followUp[locale].fl, L = (p: string) => `/${locale}${p}`;
  const [items, changes, unread] = await Promise.all([myCampaigns(viewer.id), myChanges(viewer.id), unreadCount(viewer.id)]);
  const open = items.filter((c) => c.status === "draft" || c.status === "needs_changes");
  const live = items.filter((c) => c.status === "live");
  const [notes, hasMethods, stats] = await Promise.all([
    reviewNotes(items.map((c) => c.id)),
    withMethods(open.map((c) => c.id)),
    Promise.all(live.map(async (c) => [c.id, await getCampaignStats(c.id).catch(() => null)] as const)),
  ]);
  const statOf = new Map(stats);
  const changeOf = new Map(changes.map((c) => [c.campaign_id, c]));
  const untitled = formText[locale].intro.untitled;
  const today = new Date(new Date().toDateString()).getTime();

  const card = (c: Campaign): FilterItem => {
    const ch = changeOf.get(c.id), g = groupOf(c, ch);
    const manage = L(`/dashboard/campaigns/${c.id}`), edit = L(`/dashboard/campaigns/${c.id}/edit`), pub = L(`/campaigns/${c.slug}`);
    const fix = g === "draft" || g === "needs";
    const primary = fix ? edit : c.status === "live" ? `${manage}#update` : g === "ended" ? pub : manage;
    const label = ch?.status === "needs_changes" ? x.action.needs_changes : x.action[c.status];
    const note = ch?.status === "needs_changes" ? ch.review_note : ["needs_changes", "rejected", "suspended"].includes(c.status) ? notes[c.id] : null;
    const st = statOf.get(c.id);
    const step = fix ? draftStep(c, hasMethods.has(c.id)) : null;
    const days = c.status === "live" && c.deadline ? Math.round((new Date(c.deadline).getTime() - today) / 86400000) : null;
    const goal = c.goal_amount ? fl.goal(fmtMoney(Number(c.goal_amount), c.goal_currency, locale)) : null;
    const helped = c.progress?.supporters ?? 0;
    const facts = [
      goal,
      (c.status === "live" || g === "ended") && helped > 0 ? fl.supporters(helped) : null,
      st ? fl.visits(st.views) : null,
      days !== null && days >= 0 ? (days === 0 ? fl.endsToday : fl.left(days)) : null,
    ].filter(Boolean) as string[];
    const title = c.title || untitled;
    return {
      id: c.id, group: g, title, at: c.created_at,
      card: (
        <article className={`f-row ${note ? "has-feedback attn" : ""}`}>
          <Cover c={c} className="thumbnail" sizes="150px" />
          <div className="stack tight" style={{ minWidth: 0 }}>
            <div className="row tight">
              <StatusPill status={c.status} locale={locale} />
              {ch && <span className="tag line">{ch.status === "pending" ? x.changesPending : x.changesNeeded}</span>}
              {step && <span className="tag line">{d.x.form.stepOf(step, DRAFT_STEPS)}</span>}
            </div>
            <h3><Link href={fix ? edit : manage}>{title}</Link></h3>
            {facts.length > 0 && <ul className="fl-facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
            <p className="explain">{ch?.status === "pending" ? x.changesPendingBody : x.explain[c.status]}</p>
            <p className="xs muted">{x.updatedOn} {fmtDate(c.updated_at, locale)}</p>
          </div>
          {note && <div className="feedback"><strong>{x.feedback}</strong>{note}</div>}
          <div className="row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
            <Link className={`btn small ${fix || c.status === "rejected" || c.status === "suspended" ? "primary" : ""}`} href={primary}>{fix && step ? followUp[locale].menu.cont : label}</Link>
            <details className="more-menu">
              <summary className="btn small quiet icon-only" aria-label={`${fl.more}: ${title}`}><Icon name="more" size={18} /></summary>
              <div className="more-pop" role="menu">
                <Link role="menuitem" href={fix ? edit : manage}><Icon name="edit" size={18} />{fix ? fl.edit : d.dash.manage}</Link>
                {c.status === "live" && <Link role="menuitem" href={`${manage}#share`}><Icon name="share" size={18} />{fl.share}</Link>}
                {["live", "completed"].includes(c.status) && <Link role="menuitem" href={`${manage}#update`}><Icon name="megaphone" size={18} />{fl.update}</Link>}
                {["live", "completed", "closed"].includes(c.status) && <Link role="menuitem" href={pub}><Icon name="eye" size={18} />{fl.view}</Link>}
                {["draft", "rejected", "needs_changes"].includes(c.status) && (
                  <form action={deleteCampaign}>
                    <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={c.id} />
                    <Confirm label={fl.del} confirm={fl.delConfirm} className="more-del" />
                  </form>
                )}
              </div>
            </details>
          </div>
        </article>
      ),
    };
  };

  return (
    <div className="wrap page">
      <div className="dash-shell">
        <DashNav locale={locale} tab="campaigns" unread={unread} />
        <div className="stack" style={{ gap: 24, minWidth: 0 }}>
          <header className="row spread end">
            <div className="stack tight"><h1>{d.x.nav.fundraisers}</h1><p className="muted measure">{fl.intro}</p></div>
            {items.length > 0 && <Link className="btn primary" href={L("/create")}><Icon name="plus" size={18} />{d.x.nav.share}</Link>}
          </header>
          {!items.length ? (
            <div className="empty">
              <span className="icon-box"><Icon name="hand" size={26} /></span>
              <h2>{x.none}</h2><p>{x.noneBody}</p>
              <div className="row"><Link className="btn primary" href={L("/create")}><Icon name="plus" size={18} />{d.x.nav.share}</Link><Link className="btn quiet" href={L("/resources")}>{d.x.home.organizerLink}</Link></div>
            </div>
          ) : (
            <FundraiserFilter items={items.map(card)} copy={{ f: fl.f, search: fl.search, sort: fl.sort, newest: fl.newest, oldest: fl.oldest, none: fl.none, clear: fl.clear }} initial={sp.status} />
          )}
        </div>
      </div>
    </div>
  );
}
