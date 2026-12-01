"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Icon from "./Icon";

export type Group = "live" | "pending" | "draft" | "needs" | "ended" | "other";
export type FilterItem = { id: string; group: Group; title: string; at: string; card: ReactNode };
type Copy = { f: Record<"all" | "live" | "pending" | "draft" | "needs" | "ended", string>; search: string; filter: string; sort: string; newest: string; oldest: string; none: string; clear: string };

const ORDER = ["all", "live", "pending", "draft", "needs", "ended"] as const;

export default function FundraiserFilter({ items, copy, initial, action, empty }: { items: FilterItem[]; copy: Copy; initial?: string; action: ReactNode; empty: ReactNode }) {
  const [group, setGroup] = useState<string>(ORDER.includes(initial as (typeof ORDER)[number]) ? initial! : "all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  useEffect(() => {
    const close = (e: Event) => {
      document.querySelectorAll<HTMLDetailsElement>("details.more-menu[open]").forEach((m) => {
        if (e.type === "keydown" ? (e as KeyboardEvent).key === "Escape" : !m.contains(e.target as Node)) m.open = false;
      });
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length };
    for (const i of items) c[i.group] = (c[i.group] ?? 0) + 1;
    return c;
  }, [items]);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items
      .filter((i) => group === "all" || i.group === group)
      .filter((i) => !term || i.title.toLowerCase().includes(term))
      .sort((a, b) => (sort === "newest" ? b.at.localeCompare(a.at) : a.at.localeCompare(b.at)));
  }, [items, group, q, sort]);
  const pick = (g: string) => {
    setGroup(g);
    const url = new URL(window.location.href);
    if (g === "all") url.searchParams.delete("status"); else url.searchParams.set("status", g);
    window.history.replaceState(null, "", url);
  };
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="fl-tools">
        <div className="fl-row">
          {items.length > 5 && (
            <label className="fl-search">
              <Icon name="search" size={18} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={copy.search} aria-label={copy.search} />
            </label>
          )}
          <div className="fl-controls">
            <label className="btn icon-only fl-select" title={copy.filter}>
              <Icon name="filter" size={22} />
              <select aria-label={copy.filter} value={group} onChange={(e) => pick(e.target.value)}>
                {ORDER.map((g) => <option key={g} value={g}>{copy.f[g]} ({counts[g] ?? 0})</option>)}
              </select>
            </label>
            <label className="btn icon-only fl-select" title={copy.sort}>
              <Icon name="sort" size={22} />
              <select aria-label={copy.sort} value={sort} onChange={(e) => setSort(e.target.value as "newest" | "oldest")}>
                <option value="newest">{copy.newest}</option>
                <option value="oldest">{copy.oldest}</option>
              </select>
            </label>
            {action}
          </div>
        </div>
      </div>
      {!items.length ? empty : shown.length ? (
        <ul className="f-rows" aria-live="polite">{shown.map((i) => <li key={i.id} className="f-li">{i.card}</li>)}</ul>
      ) : (
        <div className="empty">
          <span className="icon-box"><Icon name="search" size={24} /></span>
          <p>{copy.none}</p>
          <button type="button" className="btn" onClick={() => { pick("all"); setQ(""); }}>{copy.clear}</button>
        </div>
      )}
    </div>
  );
}
