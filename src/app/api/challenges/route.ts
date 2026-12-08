import { NextResponse, connection, type NextRequest } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { challengeView, currentChallenge, getChallenge } from "@/lib/server/challenge";
import { ADMIN_ID } from "@/lib/creators";
import { challengeDates, type Challenge } from "@/lib/challenge";

// Openbaar: de huidige (of gevraagde) challenge met inzendingen en stand, plus eerdere winnaars.
export async function GET(req: NextRequest) {
  await connection();
  const id = req.nextUrl.searchParams.get("id");
  try {
    const c = id ? await getChallenge(id) : await currentChallenge();
    const view = c ? await challengeView(c) : null;
    const { data: closed } = await admin()
      .from("challenges")
      .select("id,month,series_id,winner_video_id,series(title),videos!challenges_winner_video_id_fkey(title,profiles(name,handle))")
      .not("closed_at", "is", null)
      .order("month", { ascending: false })
      .limit(12);
    const past = (closed ?? []).map((x) => {
      const w = x.videos as unknown as { title: string; profiles: { name: string | null; handle: string | null } | null } | null;
      return {
        id: x.id as string,
        month: x.month as string,
        series_title: (x.series as unknown as { title: string } | null)?.title ?? "Series",
        winner_video_id: x.winner_video_id as string | null,
        winner_title: w?.title ?? null,
        winner_maker: w?.profiles?.name || w?.profiles?.handle || null,
      };
    });
    const { data: upcoming } = await admin().from("challenges").select("id,month,series_id,brief,starts_at")
      .gt("starts_at", new Date().toISOString()).order("starts_at");
    return NextResponse.json({ view, past, upcoming: upcoming ?? [] });
  } catch (e) {
    console.error("challenges", e);
    return NextResponse.json({ view: null, past: [], upcoming: [] });
  }
}

const monthOf = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

// Beheerder: nieuwe challenge voor deze of volgende maand.
export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (user?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const month = String(b.month ?? "");
  if (month !== monthOf(now) && month !== monthOf(next)) return NextResponse.json({ error: "Pick this month or next month." }, { status: 400 });
  const dates = challengeDates(month, now.getTime());
  if (!dates) return NextResponse.json({ error: "Too late for this month: pick next month." }, { status: 400 });
  const brief = String(b.brief ?? "").trim().slice(0, 1500);
  if (brief.length < 10) return NextResponse.json({ error: "Write a brief of at least 10 characters." }, { status: 400 });

  const db = admin();
  let seriesId = String(b.series_id ?? "");
  if (!seriesId) {
    const title = String(b.new_series?.title ?? "").trim().slice(0, 80);
    if (!title) return NextResponse.json({ error: "Pick a series or give the new series a title." }, { status: 400 });
    const { data, error } = await db.from("series")
      .insert({ user_id: ADMIN_ID, title, description: String(b.new_series?.description ?? "").slice(0, 500) })
      .select("id").single();
    if (error) return NextResponse.json({ error: `Creating series failed (${error.message}).` }, { status: 500 });
    seriesId = data.id;
  } else {
    const { data } = await db.from("series").select("id").eq("id", seriesId).eq("user_id", ADMIN_ID).maybeSingle();
    if (!data) return NextResponse.json({ error: "Series not found." }, { status: 404 });
  }

  const season = Math.min(99, Math.max(1, Number(b.season) || 1));
  let episode = Number(b.episode) || 0;
  if (!episode) {
    const [{ data: last }, { data: prev }] = await Promise.all([
      db.from("videos").select("episode").eq("series_id", seriesId).eq("season", season).order("episode", { ascending: false }).limit(1).maybeSingle(),
      db.from("challenges").select("episode").eq("series_id", seriesId).eq("season", season).order("episode", { ascending: false }).limit(1).maybeSingle(),
    ]);
    episode = Math.max(last?.episode ?? 0, prev?.episode ?? 0) + 1;
  }
  episode = Math.min(999, Math.max(1, episode));

  const { data, error } = await db.from("challenges")
    .insert({ month, series_id: seriesId, brief, season, episode, ...dates })
    .select("*").single();
  if (error) {
    const msg = error.code === "23505" ? "There's already a challenge for that month." : `Saving failed (${error.message}). Did you run 14_challenges.sql?`;
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return NextResponse.json({ challenge: data as Challenge });
}
