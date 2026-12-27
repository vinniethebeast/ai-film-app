import { NextResponse } from "next/server";
import { termsGate } from "@/lib/server/legal";
import { admin, isBanned, missingKeys, userFromRequest } from "@/lib/server/admin";
import { mayCreate, normScene, sceneId } from "@/lib/server/studio";
import { themes } from "@/lib/data";

// Nieuw studio-project (concept). Kost niets.
export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "The generator isn't set up yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!(await mayCreate(user.id))) return NextResponse.json({ error: "The studio opens soon." }, { status: 403 });
  if (await isBanned(user.id)) return NextResponse.json({ error: "Your account is blocked." }, { status: 403 });
  const terms = termsGate(user);
  if (terms) return terms;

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
    // Een aflevering maken van een teaser: hetzelfde afleveringsnummer.
    const wanted = Math.floor(Number(body.episode));
    seriesFields = { series_id: serie.id, season, episode: wanted >= 1 && wanted <= 999 ? wanted : (last?.episode ?? 0) + 1 };
  }

  // Beginnen vanaf een bestaande film (bv. de teaser): klare scènes, stijl en muziek gaan mee. Kost niets.
  let start: Record<string, unknown> = {};
  if (body.from_video_id) {
    const { data: src } = await db.from("videos").select("*").eq("id", body.from_video_id).eq("user_id", user.id).maybeSingle();
    if (src) {
      const scenes = ((src.scenes ?? []) as Record<string, unknown>[]).map(normScene)
        .filter((s) => s.status === "klaar" && s.url).map((s) => ({ ...s, id: sceneId(), request_id: undefined, endpoint: undefined }));
      const st = (src.studio ?? {}) as Record<string, unknown>;
      if (scenes.length) start = { scenes, studio: { look: st.look ?? "film", style: st.style, music_prompt: st.music_prompt }, description: src.description };
    }
  }

  // Kopie van een eigen concept (andere versie proberen): alle scènes met hun beelden en clips gaan mee.
  // Kosten blijven bij het origineel (al betaald), de kopie begint op $0.
  if (body.copy_of) {
    const { data: src } = await db.from("videos").select("*").eq("id", body.copy_of).eq("user_id", user.id).maybeSingle();
    if (!src) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    const scenes = ((src.scenes ?? []) as Record<string, unknown>[]).map(normScene)
      .map((s) => ({ ...s, id: sceneId(), request_id: undefined, endpoint: undefined, status: s.status === "bezig" ? (s.url ? "klaar" : "leeg") : s.status }));
    const st = { ...((src.studio ?? {}) as Record<string, unknown>) };
    delete st.archived;
    delete st.rev;
    delete st.review;
    delete st.trash;
    start = { scenes, studio: st, description: src.description };
  }

  const { data, error } = await db.from("videos").insert({
    user_id: user.id, title, theme, description: String(body.description ?? "").slice(0, 500),
    prompt: "Studio", model: "Studio (Nano Banana Pro + Veo 3.1 / Kling 3 Pro)", quality: "studio", status: "concept",
    scenes: [{ id: sceneId(), image_prompt: "", prompt: "", seconds: 6, engine: "h3", stills: [], status: "leeg" }],
    studio: { look: "film" }, ...seriesFields, ...start,
  }).select("id").single();
  if (error) return NextResponse.json({ error: `Saving failed (${error.message}).` }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
