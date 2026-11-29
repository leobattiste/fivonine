"use client";
import { useState } from "react";
import { countryOptions } from "@/lib/countries";
import { DEPARTMENTS, US_STATES } from "@/lib/constants";
import { formText } from "@/lib/dict/form";
import { followUp } from "@/lib/dict/follow-up";
import type { Locale } from "@/lib/i18n";

/** Country first, then department (Haiti), state (United States) or just a city. */
export default function ProfileLocation({ locale, country, department, city }: { locale: Locale; country: string | null; department: string | null; city: string | null }) {
  const F = formText[locale], ui = F.ui, c = F.c;
  const [code, setCode] = useState(country ?? (department && department !== "Diaspora" ? "HT" : ""));
  const options = countryOptions(locale);
  return (
    <>
      <label className="field"><span>{ui.country}</span>
        <select className="input" name="country_code" value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">{c.choose}</option>
          {options.map(({ code: v, name }) => <option key={v} value={v}>{name}</option>)}
        </select>
      </label>
      {code === "HT" && (
        <div className="cols-2">
          <label className="field"><span>{c.department}</span>
            <select className="input" name="department" defaultValue={department && department !== "Diaspora" ? department : ""}>
              <option value="">{c.choose}</option>
              {DEPARTMENTS.filter((v) => v !== "Diaspora").map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span>{c.commune}</span><input className="input" name="city" maxLength={80} defaultValue={city ?? ""} autoComplete="address-level2" /></label>
        </div>
      )}
      {code === "US" && (
        <div className="cols-2">
          <label className="field"><span>{followUp[locale].pf.state}</span>
            <select className="input" name="department" defaultValue={department && (US_STATES as readonly string[]).includes(department) ? department : ""}>
              <option value="">{c.choose}</option>
              {US_STATES.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span>{ui.city}</span><input className="input" name="city" maxLength={80} defaultValue={city ?? ""} autoComplete="address-level2" /></label>
        </div>
      )}
      {code && code !== "HT" && code !== "US" && (
        <label className="field"><span>{ui.city}</span><input className="input" name="city" maxLength={80} defaultValue={city ?? ""} autoComplete="address-level2" /></label>
      )}
    </>
  );
}
