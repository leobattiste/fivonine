"use client";
import { useState } from "react";
import { followUp } from "@/lib/dict/follow-up";
import type { Locale } from "@/lib/i18n";
export default function BioField({ locale, label, defaultValue, max = 600, required, minLength }: { locale: Locale; label: string; defaultValue: string; max?: number; required?: boolean; minLength?: number }) {
  const [v, setV] = useState(defaultValue);
  const pf = followUp[locale].pf;
  return (
    <label className="field"><span>{label}</span>
      <textarea className="input" name="bio" rows={4} maxLength={max} required={required} minLength={minLength} value={v} onChange={(e) => setV(e.target.value)} placeholder={pf.bioPh} />
      <span className="xs muted" style={{ textAlign: "right" }} aria-live="off">{pf.count(v.length, max)}</span>
    </label>
  );
}
