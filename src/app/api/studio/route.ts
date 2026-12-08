import { NextResponse } from "next/server";
import { canCreate } from "@/lib/creators";
import { admin, isBanned, missingKeys, userFromRequest } from "@/lib/server/admin";
import { sceneId } from "@/lib/server/studio";
import { themes } from "@/lib/data";

// Nieuw studio-project (concept). Kost niets.
export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "The generator isn't set up yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!canCreate(user.id)) return NextResponse.json({ error: "The studio opens soon." }, { status: 403 });
  if (await isBanned(user.id)) return NextResponse.json({ error: "Your account is blocked." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim().slice(0, 80);
  if (!title) return NextResponse.json({ error: "Give your film a title." }, { status: 400 });
  const theme = themes.includes(body.theme) ? body.theme : themes[0];
  const db = admin();

  let seriesFields: Record<string, unknown> = {};
  if (body.challenge_id) {
    // Inzending voor de Episode Challenge: geen eigen serie, cast en briefing komen van de challenge.
    const { data: ch } = await db.from("challenges").select("id,starts_at,submit_until").eq("id", body.challenge_id).maybeSingle();
    const now = new Date().toISOString();
    if (!ch) return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
    if (now < ch.starts_at || now >= ch.submit_until) return NextResponse.json({ error: "Submissions for this challenge are closed." }, { status: 400 });
    seriesFields = { challenge_id: ch.id };
  } else if (body.series_id) {
    const { data: serie } = await db.from("series").select("id").eq("id", body.series_id).eq("user_id", user.id).maybeSingle();
    if (!serie) return NextResponse.json({ error: "That series isn't yours." }, { status: 400 });
    const season = Math.min(99, Math.max(1, Number(body.season) || 1));
    const { data: last } = await db.from("videos").select("episode").eq("series_id", serie.id).eq("season", season)
      .order("episode", { ascending: false }).limit(1).maybeSingle();
    seriesFields = { series_id: serie.id, season, episode: (last?.episode ?? 0) + 1 };
  }

  const { data, error } = await db.from("videos").insert({
    user_id: user.id, title, theme, description: String(body.description ?? "").slice(0, 500),
    prompt: "Studio", model: "Studio (Nano Banana Pro + Veo 3.1 / Kling 3 Pro)", quality: "studio", status: "concept",
    scenes: [{ id: sceneId(), image_prompt: "", prompt: "", seconds: 6, engine: "veo", stills: [], status: "leeg" }],
    studio: { look: "film" }, ...seriesFields,
  }).select("id").single();
  if (error) return NextResponse.json({ error: `Saving failed (${error.message}).` }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
