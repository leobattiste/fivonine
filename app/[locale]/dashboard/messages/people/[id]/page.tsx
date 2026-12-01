import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import ActionForm, { Submit } from "@/components/ActionForm";
import ProfileMessageForm from "@/components/ProfileMessageForm";
import { blockProfileMessages } from "@/app/actions";
import { requireViewer } from "@/lib/auth";
import { getProfileConversation } from "@/lib/profile-data";
import { profileCopy } from "@/lib/profile-copy";
import { followUp } from "@/lib/dict/follow-up";
import { isLocale } from "@/lib/i18n";
export const metadata: Metadata = { robots: { index: false } };
export default async function ProfileConversation({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) notFound();
  const viewer = await requireViewer(locale, `/${locale}/dashboard/messages/people/${id}`);
  if (viewer.id === id) redirect(`/${locale}/dashboard?tab=messages`);
  const data = await getProfileConversation(id);
  if (!data) notFound();
  const c = profileCopy(locale), m = followUp[locale].msg;
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return <div className="wrap page"><div className="stack" style={{ maxWidth: 860, marginInline: "auto", gap: 24 }}>
    <Link className="crumb" href={`/${locale}/dashboard?tab=messages`}><Icon name="left" size={18} />{m.back}</Link>
    <header className="stack tight"><h1>{data.peer.name}</h1><p className="muted">{c.conversationIntro}</p>
      {data.peer.public_profile && <Link href={`/${locale}/u/${data.peer.username ?? id}`}>{followUp[locale].menu.profile}</Link>}
    </header>
    {!data.messages.length ? <p className="muted">{c.empty}</p> : <ol className="thread" aria-label={m.title}>
      {data.messages.map((x) => <li key={x.id} data-mine={x.mine ? "true" : undefined}>
        <p>{x.body}</p><time className="xs muted" dateTime={x.created_at}>{x.mine ? m.you : data.peer.name} · {fmt.format(new Date(x.created_at))}</time>
      </li>)}
    </ol>}
    {data.blocked ? <p className="notice"><Icon name="info" size={18} />{data.own_block ? c.ownBlock : m.blocked}</p>
      : <section className="panel" aria-label={m.send}><ProfileMessageForm locale={locale} id={id} /></section>}
    <div className="row">
      <ActionForm action={blockProfileMessages} locale={locale}>
        <input type="hidden" name="profile_id" value={id} /><input type="hidden" name="on" value={data.own_block ? "0" : "1"} />
        <Submit className="btn small ghost"><Icon name={data.own_block ? "check" : "close"} size={16} />{data.own_block ? m.unblock : m.block}</Submit>
      </ActionForm>
      <Link className="btn small ghost" href={`/${locale}/report?profile=${id}`}><Icon name="flag" size={16} />{c.report}</Link>
    </div>
  </div></div>;
}
