/** Filter by original publication date. */
export function periodCutoff(period: string | undefined, now = new Date()): string | undefined {
  const days = period === "24h" ? 1 : period === "7d" ? 7 : period === "30d" ? 30 : 0;
  if (days) return new Date(now.getTime() - days * 86400000).toISOString();
  if (period !== "12m") return undefined;
  const cutoff = new Date(now);
  const day = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const last = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0)).getUTCDate();
  cutoff.setUTCDate(Math.min(day, last));
  return cutoff.toISOString();
}
