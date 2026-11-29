"use client";
import { useEffect, useRef, useState } from "react";
import { browserDb } from "@/lib/supabase/client";
import { followUp } from "@/lib/dict/follow-up";
import type { Locale } from "@/lib/i18n";

const OK = /^[a-z0-9_]{3,30}$/;
export default function UsernameField({ locale, defaultValue }: { locale: Locale; defaultValue: string }) {
  const pf = followUp[locale].pf;
  const [v, setV] = useState(defaultValue);
  const [state, setState] = useState<"idle" | "checking" | "free" | "taken" | "bad">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(timer.current);
    if (v === defaultValue) { setState("idle"); return; }
    if (!OK.test(v)) { setState("bad"); return; }
    setState("checking");
    timer.current = setTimeout(async () => {
      try {
        const sb = browserDb();
        if (!sb) { setState("idle"); return; }
        const { data, error } = await sb.rpc("username_available", { u: v });
        setState(error ? "idle" : data ? "free" : "taken");
      } catch { setState("idle"); }
    }, 400);
    return () => clearTimeout(timer.current);
  }, [v, defaultValue]);
  const msg = state === "free" ? pf.userFree : state === "taken" ? pf.userTaken : state === "bad" ? pf.userBad : state === "checking" ? pf.checking : pf.userHint;
  return (
    <label className="field"><span>{pf.username}</span>
      <span className="username-input"><span className="at" aria-hidden="true">@</span>
        <input className="input" name="username" value={v} maxLength={30} required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
          onChange={(e) => setV(e.target.value.replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_]/g, ""))} aria-describedby="username-msg" aria-invalid={state === "bad" || state === "taken"} />
      </span>
      <span id="username-msg" className={`xs ${state === "free" ? "ok" : state === "taken" || state === "bad" ? "err" : "muted"}`} aria-live="polite">{msg}</span>
    </label>
  );
}
