"use client";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import ActionForm from "./ActionForm";
import Icon from "./Icon";
import { setRole } from "@/app/admin-actions";
import { adminRoleCopy } from "@/lib/admin-role-copy";
import type { Locale } from "@/lib/i18n";
function RoleButton({ locale, name, grant, disabled }: { locale: Locale; name: string; grant: boolean; disabled: boolean }) {
  const c = adminRoleCopy(locale), { pending } = useFormStatus();
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const timer = setTimeout(() => setArmed(false), 5000); return () => clearTimeout(timer); }, [armed]);
  return <button className="btn small quiet admin-role-button" disabled={pending || disabled} aria-busy={pending} onClick={(e) => { if (!armed) { e.preventDefault(); setArmed(true); } }}>
    <Icon name="shield" size={16} />{armed ? grant ? c.confirmGrant(name) : c.confirmRevoke(name) : grant ? c.grant : c.revoke}
  </button>;
}
export default function AdminRoleControl({ locale, id, name, role, banned }: { locale: Locale; id: string; name: string; role: "user" | "admin"; banned: boolean }) {
  return <ActionForm action={setRole} locale={locale} className="admin-role-control">
    <input type="hidden" name="user_id" value={id} /><input type="hidden" name="role" value={role === "admin" ? "user" : "admin"} />
    <RoleButton key={role} locale={locale} name={name} grant={role !== "admin"} disabled={banned && role !== "admin"} />
    {banned && role !== "admin" && <p className="xs muted">{adminRoleCopy(locale).restricted}</p>}
  </ActionForm>;
}
