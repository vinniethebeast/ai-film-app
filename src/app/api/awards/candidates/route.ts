import { NextResponse, after } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { candidates, recentDayWinners, seriesCandidates, windowFor } from "@/lib/server/awards";
import { ADMIN_ID } from "@/lib/creators";
import { AWARD_LABEL, MAIN_AWARD, dayKey } from "@/lib/awards";
import { notifyWinner } from "@/lib/server/push";

// Beheerder: top 3 per prijs, om met één klik de winnaar te kiezen.
export async function GET(req: Request) {
  const user = await userFromRequest(req);
  if (user?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const now = new Date();
  const recent = await recentDayWinners();
  const day = (await candidates(new Date(now.getTime() - 864e5).toISOString(), now.toISOString(), 1)).slice(0, 3)
    .map((c) => ({ ...c, wonThisWeek: recent.has(c.user_id) }));
  const w = windowFor("week", now);
  const m = windowFor("month", now);
  const week = (await candidates(w.since.toISOString(), w.until.toISOString(), 1)).slice(0, 3);
  const month = (await candidates(m.since.toISOString(), m.until.toISOString(), 1)).slice(0, 3);
  const series = await seriesCandidates(m.since, m.until);
  const ids = series.slice(0, 3).map((s) => s.series_id);
  const { data: titles } = ids.length ? await admin().from("series").select("id,title").in("id", ids) : { data: [] };
  const seriesTop = series.slice(0, 3).map((s) => ({ ...s, title: titles?.find((t) => t.id === s.series_id)?.title ?? "Series" }));
  const { data: current } = await admin().from("awards").select("*")
    .in("period", [dayKey(now), w.period, m.period]);
  return NextResponse.json({
    periods: { day: dayKey(now), week: w.period, month: m.period, series_month: m.period },
    day, week, month, series_month: seriesTop, current: current ?? [],
  });
}

// Beheerder kiest winnaar (vervangt een eerdere keuze voor dezelfde periode).
export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (user?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const kind = ["day", "week", "month", "series_month"].includes(b.kind) ? b.kind : null;
  if (!kind) return NextResponse.json({ error: "Unknown award." }, { status: 400 });
  const now = new Date();
  const period = kind === "day" ? dayKey(now) : windowFor(kind === "series_month" ? "month" : kind, now).period;
  const db = admin();
  let owner: string | undefined;
  if (kind === "series_month") {
    const { data } = await db.from("series").select("user_id").eq("id", b.series_id).maybeSingle();
    owner = data?.user_id;
  } else {
    const { data } = await db.from("videos").select("user_id").eq("id", b.video_id).eq("status", "klaar").maybeSingle();
    owner = data?.user_id;
  }
  if (!owner) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { data: before } = await db.from("awards").select("id").eq("kind", kind).eq("period", period).maybeSingle();
  const { error } = await db.from("awards").upsert(
    { kind, period, video_id: kind === "series_month" ? null : b.video_id, series_id: kind === "series_month" ? b.series_id : null, user_id: owner, picked_by: "admin", created_at: now.toISOString() },
    { onConflict: "kind,period" },
  );
  if (error) return NextResponse.json({ error: "Saving failed. Did you run 13_awards.sql?" }, { status: 500 });
  // Eerste keuze voor deze periode van de hoofdprijs: iedereen met meldingen aan krijgt het bericht.
  if (!before && kind === MAIN_AWARD && b.video_id) after(() => notifyWinner(b.video_id, AWARD_LABEL[MAIN_AWARD].label).catch(() => 0));
  return NextResponse.json({ ok: true, period });
}
