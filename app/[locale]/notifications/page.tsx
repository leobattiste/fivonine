import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { profileCopy } from "@/lib/profile-copy";
import Icon from "@/components/Icon";
import { markNotificationsRead } from "@/app/actions";
import { requireViewer } from "@/lib/auth";
import { myNotifications } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { isLocale, t } from "@/lib/i18n";
export const metadata: Metadata = { robots: { index: false } };
export default async function Notifications({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await requireViewer(locale, `/${locale}/notifications`);
  const viewerId = viewer.id;
  const d = t(locale), items = await myNotifications(viewerId);
  const text = d.notif as Record<string, (title: string) => string>;
  return (
    <div className="wrap page" style={{ maxWidth: 860, marginInline: "auto" }}>
      <div className="stack" style={{ gap: 24 }}>
      <header className="row spread"><h1>{d.x.nav.notifications}</h1>
        {items.some((n) => !n.read_at) && <form action={markNotificationsRead}><input type="hidden" name="locale" value={locale} /><button className="btn small"><Icon name="done" size={16} />{d.dash.markRead}</button></form>}
      </header>
      {!items.length ? <div className="empty"><span className="icon-box"><Icon name="bell" size={24} /></span><p>{d.dash.noNotifications}</p></div> : (
        <ul className="list">
          {items.map((n) => {
            const toManage = ["campaign_needs_changes", "campaign_rejected", "campaign_suspended", "campaign_live", "new_contribution", "vouch_approved", "changes_needed", "changes_approved"].includes(n.kind);
            const href = n.kind === "profile_message" && n.payload.profile_id ? `/${locale}/dashboard/messages/people/${n.payload.profile_id}` : n.kind === "message" && n.campaign_id ? `/${locale}/dashboard/messages/${n.campaign_id}${n.payload.with ? `?with=${n.payload.with}` : ""}` : n.kind === "appeal_accepted" || n.kind === "appeal_declined" ? `/${locale}/dashboard?tab=settings#appeals` : n.kind.startsWith("admin_") ? `/${locale}/admin` : n.campaign_id && toManage ? `/${locale}/dashboard/campaigns/${n.campaign_id}` : n.payload.slug ? `/${locale}/campaigns/${n.payload.slug}` : `/${locale}/dashboard`;
            return (
              <li key={n.id} className={n.read_at ? "" : "unread"}>
                <div className="stack tight" style={{ flex: "1 1 300px" }}>
                  <Link href={href} prefetch={false}>{n.kind === "profile_message" ? profileCopy(locale).notification(n.payload.title ?? "") : text[n.kind]?.(n.payload.title ?? "") ?? n.kind}</Link>
                  {n.payload.note && <p className="small muted" style={{ fontWeight: 400 }}>{n.payload.note}</p>}
                </div>
                <time className="xs muted" dateTime={n.created_at}>{fmtDate(n.created_at, locale)}</time>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
