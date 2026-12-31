// Gedeelde prijs-definities (client + server).
export type AwardKind = "day" | "week" | "month" | "series_month";
export type Award = { id: string; kind: AwardKind; period: string; video_id: string | null; series_id: string | null; user_id: string; created_at: string };

export const AWARD_LABEL: Record<AwardKind | "hall", { label: string; icon: string }> = {
  day: { label: "Film of the Day", icon: "🏆" },
  week: { label: "Film of the Week", icon: "🥇" },
  month: { label: "Film of the Month", icon: "👑" },
  series_month: { label: "Series of the Month", icon: "📺" },
  hall: { label: "Hall of Fame", icon: "⭐" },
};

const pad = (n: number) => String(n).padStart(2, "0");
// Hoofdprijs op site en socials. Nu "week" (nog weinig films); Film of the Day weer aan: NEXT_PUBLIC_MAIN_AWARD=day in Vercel.
export const MAIN_AWARD: "day" | "week" = process.env.NEXT_PUBLIC_MAIN_AWARD === "day" ? "day" : "week";
export const MAIN_LABEL = MAIN_AWARD === "day" ? "Film of the Day" : "Film of the Week";

export const dayKey = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const monthKey = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
export function weekKey(d: Date) {
  // ISO-week
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${pad(w)}`;
}
// Leesbare periode: "2026-W53" → "Week 53, 2026", "2026-12" → "December 2026", "2026-12-31" → "Dec 31, 2026".
export function prettyPeriod(p: string) {
  const w = /^(\d{4})-W(\d{2})$/.exec(p);
  if (w) return `Week ${Number(w[2])}, ${w[1]}`;
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(p);
  if (!m) return p;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1)));
  return d.toLocaleDateString("en-US", m[3] ? { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" } : { month: "long", year: "numeric", timeZone: "UTC" });
}
export const periodLabel = (a: Pick<Award, "kind" | "period">) => `${AWARD_LABEL[a.kind].label} · ${prettyPeriod(a.period)}`;
