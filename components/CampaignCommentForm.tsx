"use client";
import { useState } from "react";
import ActionForm, { Submit } from "./ActionForm";
import { postCampaignComment } from "@/app/actions";
import { commentCopy } from "@/lib/comment-copy";
import type { Locale } from "@/lib/i18n";
export default function CampaignCommentForm({ locale, campaignId, page }: { locale: Locale; campaignId: string; page: number }) {
  const c = commentCopy(locale), [body, setBody] = useState("");
  return <ActionForm action={postCampaignComment} locale={locale} className="stack tight comment-form" onSuccess={() => setBody("")}>
    <input type="hidden" name="campaign_id" value={campaignId} /><input type="hidden" name="comments_page" value={page} />
    <label className="field"><span className="sr">{c.placeholder}</span><textarea className="input" name="body" rows={3} maxLength={2000} placeholder={c.placeholder} value={body} onChange={(e) => setBody(e.target.value)} required /></label>
    <p className="xs muted">{c.publicNote}</p><div><Submit>{c.post}</Submit></div>
  </ActionForm>;
}
