import Link from "next/link";
import ActionForm, { Confirm } from "./ActionForm";
import CampaignCommentForm from "./CampaignCommentForm";
import Icon from "./Icon";
import { deleteCampaignComment } from "@/app/actions";
import { commentCopy } from "@/lib/comment-copy";
import type { CommentPage } from "@/lib/comments";
import { fmtDate } from "@/lib/format";
import { t, type Locale } from "@/lib/i18n";
export default function CampaignComments({ locale, campaignId, slug, data, viewer }: { locale: Locale; campaignId: string; slug: string; data: CommentPage; viewer: { banned: boolean } | null }) {
  const c = commentCopy(locale), path = `/${locale}/campaigns/${slug}`;
  const pageHref = (page: number) => `${path}${page > 1 ? `?commentsPage=${page}` : ""}#comments`;
  return <section id="comments" className="f-section campaign-comments" aria-labelledby="comments-h">
    <h2 id="comments-h">{c.title}{data.total > 0 && <span className="muted"> · {data.total}</span>}</h2>
    {!viewer ? <Link className="btn" href={`/${locale}/login?next=${encodeURIComponent(`${path}#comments`)}`}><Icon name="mail" size={18} />{c.signIn}</Link>
      : viewer.banned ? <p className="notice err">{t(locale).dash.restricted}</p>
      : <CampaignCommentForm key={`${campaignId}:${data.page}`} locale={locale} campaignId={campaignId} page={data.page} />}
    {!data.items.length ? <p className="muted">{c.empty}</p> : <ol className="campaign-comment-list">
      {data.items.map((item) => <li key={item.id} id={`comment-${item.id}`} className="campaign-comment">
        <div className="row tight comment-meta">
          <strong>{item.author_id ? <Link href={`/${locale}/u/${item.username ?? item.author_id}`}>{item.name ?? c.member}</Link> : c.member}</strong>
          {item.organizer && <span className="tag line">{c.organizer}</span>}
          <time className="small muted" dateTime={item.created_at}>{fmtDate(item.created_at, locale)}</time>
        </div>
        <p className="comment-body">{item.body}</p>
        {item.can_delete && <ActionForm action={deleteCampaignComment} locale={locale}>
          <input type="hidden" name="comment_id" value={item.id} /><Confirm label={c.remove} confirm={c.confirm} className="btn small ghost danger" />
        </ActionForm>}
      </li>)}
    </ol>}
    {data.pages > 1 && <nav className="row comment-pages" aria-label={c.title}>
      {data.page > 1 && <Link className="btn small" href={pageHref(data.page - 1)}><Icon name="left" size={16} />{c.newer}</Link>}
      <span className="small muted">{c.page(data.page, data.pages)}</span>
      {data.page < data.pages && <Link className="btn small" href={pageHref(data.page + 1)}>{c.older}<Icon name="right" size={16} /></Link>}
    </nav>}
  </section>;
}
