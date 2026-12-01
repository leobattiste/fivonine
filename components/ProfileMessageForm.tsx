"use client";
import ActionForm, { Submit } from "./ActionForm";
import { sendProfileMessage } from "@/app/actions";
import { followUp } from "@/lib/dict/follow-up";
import type { Locale } from "@/lib/i18n";
export default function ProfileMessageForm({ locale, id }: { locale: Locale; id: string }) {
  const m = followUp[locale].msg;
  return <ActionForm action={sendProfileMessage} locale={locale} className="stack tight" reset>
    <input type="hidden" name="profile_id" value={id} />
    <label className="field"><span className="sr">{m.placeholder}</span><textarea className="input" name="body" rows={3} maxLength={1500} placeholder={m.placeholder} required /></label>
    <p className="xs muted">{m.privacy}</p><div><Submit>{m.send}</Submit></div>
  </ActionForm>;
}
