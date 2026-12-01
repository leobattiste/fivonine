"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { followProfile } from "@/app/actions";
import { profileCopy } from "@/lib/profile-copy";
import type { ActionResult } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import Icon from "./Icon";

function FollowSubmit({ following, locale }: { following: boolean; locale: Locale }) {
  const { pending } = useFormStatus(), c = profileCopy(locale);
  return <button className={`btn ${following ? "" : "primary"}`} aria-pressed={following} title={following ? c.unfollow : c.follow} disabled={pending} aria-busy={pending}><Icon name={following ? "check" : "plus"} size={18} />{following ? c.following : c.follow}</button>;
}
export default function ProfileActions({ locale, id, name, url, viewer, following: initial }: { locale: Locale; id: string; name: string; url: string; viewer: "owner" | "member" | "guest" | "restricted"; following: boolean }) {
  const c = profileCopy(locale), menu = useRef<HTMLDetailsElement>(null);
  const [state, followAction] = useActionState(async (previous: { following: boolean; result: ActionResult }, data: FormData) => {
    const result = await followProfile(null, data);
    return { following: result?.ok ? result.following ?? previous.following : previous.following, result };
  }, { following: initial, result: null });
  const { following, result } = state;
  const [shareStatus, setShareStatus] = useState("");
  const profilePath = `/${locale}/u/${url.split("/").pop()}`;
  const messagePath = `/${locale}/dashboard/messages/people/${id}`;
  const login = (next: string) => `/${locale}/login?next=${encodeURIComponent(next)}`;
  useEffect(() => {
    const close = (e: Event) => {
      if (e.type === "keydown" ? (e as KeyboardEvent).key === "Escape" : !menu.current?.contains(e.target as Node)) {
        if (menu.current?.open) { menu.current.open = false; if (e.type === "keydown") menu.current.querySelector("summary")?.focus(); }
      }
    };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);
  const share = async () => {
    if (menu.current) { menu.current.open = false; menu.current.querySelector("summary")?.focus(); }
    setShareStatus("");
    if (navigator.share) {
      try { await navigator.share({ title: name, url }); return; }
      catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    }
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else throw new Error("Clipboard unavailable");
      setShareStatus(c.copied);
    } catch {
      const input = document.createElement("textarea"); input.value = url; input.style.position = "fixed"; input.style.opacity = "0"; document.body.append(input); input.select();
      try { setShareStatus(document.execCommand("copy") ? c.copied : c.shareFailed); } catch { setShareStatus(c.shareFailed); } finally { input.remove(); }
    }
  };
  return <div className="stack tight profile-actions">
    <div className="row tight">
      {viewer === "member" && <form action={followAction}>
        <input type="hidden" name="locale" value={locale} /><input type="hidden" name="profile_id" value={id} /><input type="hidden" name="on" value={following ? "0" : "1"} />
        <FollowSubmit following={following} locale={locale} />
      </form>}
      {viewer === "guest" && <Link className="btn primary" href={login(profilePath)}><Icon name="plus" size={18} />{c.follow}</Link>}
      {(viewer === "member" || viewer === "guest") && <Link className="btn" href={viewer === "guest" ? login(messagePath) : messagePath} prefetch={false}><Icon name="mail" size={18} />{c.message}</Link>}
      <details ref={menu} className="more-menu profile-more">
        <summary className="btn icon-only" aria-label={c.more}><Icon name="more" size={22} /></summary>
        <div className="more-pop">
          {viewer !== "owner" && viewer !== "restricted" && <Link href={`/${locale}/report?profile=${id}`} onClick={() => { if (menu.current) menu.current.open = false; }}><Icon name="flag" size={18} />{c.report}</Link>}
          <button type="button" onClick={share}><Icon name="share" size={18} />{c.share}</button>
        </div>
      </details>
    </div>
    {result?.message && <p role="status" className={`small ${result.ok ? "muted" : "error"}`}>{result.message}</p>}
    {shareStatus && <p role="status" className="small muted">{shareStatus}</p>}
  </div>;
}
