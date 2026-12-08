import { NextResponse } from "next/server";
import { canCreate } from "@/lib/creators";
import { admin, fal, missingKeys, userFromRequest, DAILY_BUDGET_USD } from "@/lib/server/admin";
import { themes } from "@/lib/data";
import { MODELS, MAX_SCENES, KLING_REFERENCE, costUsd, euro, falInput, type Quality } from "@/lib/models";

type SceneIn = { prompt?: unknown; seconds?: unknown };
type Character = { name: string; look: string; voice: string | null; image_url: string | null; voice_only?: boolean };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const nameRe = (n: string, flags = "i") => new RegExp(`\\b${esc(n)}\\b`, flags);
const QUOTES = /("[^"]*"|“[^”]*”)/;

// Past fn alleen toe op tekst buiten aanhalingstekens (dialoog blijft ongemoeid).
const outsideQuotes = (text: string, fn: (t: string) => string) =>
  text.split(QUOTES).map((part, i) => (i % 2 ? part : fn(part))).join("");

const STYLE = "Natural cinematic acting and camera movement; characters stay in the scene and never pose for or stare into the camera.";

// Voegt vaste personages toe aan een scène.
// - Alleen wie echt in beeld is (naam buiten de dialoog, niet "alleen stem") krijgt een referentiebeeld.
// - Stemmen worden kort als regel toegevoegd voor iedereen die genoemd wordt.
function withCast(quality: Quality, prompt: string, seconds: number, cast: Character[]) {
  let outside = "";
  outsideQuotes(prompt, (t) => ((outside += ` ${t}`), t));
  const mentioned = cast.filter((c) => nameRe(c.name).test(prompt));
  const onScreen = mentioned.filter((c) => !c.voice_only && nameRe(c.name).test(outside));
  const base = falInput(quality, prompt, seconds) as Record<string, unknown>;
  if (!mentioned.length) return { endpoint: MODELS[quality].endpoint, input: { ...base, prompt: `${prompt}\n\n${STYLE}` } };

  const withImg = quality === "bioscoop" ? onScreen.filter((c) => c.image_url).slice(0, 4) : [];
  let text = prompt;
  withImg.forEach((c, n) => {
    let first = true;
    text = outsideQuotes(text, (t) =>
      t.replace(nameRe(c.name, "gi"), (m) => {
        if (!first) return m;
        first = false;
        return `${m} (@Element${n + 1})`;
      }),
    );
  });
  const looks = onScreen.filter((c) => !withImg.includes(c)).map((c) => `${c.name}: ${c.look}`);
  const voices = mentioned.filter((c) => c.voice).map((c) => `${c.name}: ${c.voice}`);
  const full = [
    text,
    looks.length ? `Characters: ${looks.join(". ")}.` : "",
    voices.length ? `Voices: ${voices.join("; ")}.` : "",
    STYLE,
  ].filter(Boolean).join("\n\n");

  if (!withImg.length) return { endpoint: MODELS[quality].endpoint, input: { ...base, prompt: full } };
  return {
    endpoint: KLING_REFERENCE,
    input: {
      ...base,
      prompt: full,
      elements: withImg.map((c) => ({ frontal_image_url: c.image_url, reference_image_urls: [c.image_url] })),
    },
  };
}

export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "Generator is nog niet ingesteld." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log eerst in." }, { status: 401 });

  if (!canCreate(user.id)) return NextResponse.json({ error: "Films maken is binnenkort beschikbaar." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim().slice(0, 80);
  const description = String(body.description ?? "").trim().slice(0, 500);
  const theme = themes.includes(body.theme) ? body.theme : themes[0];
  const quality: Quality = body.quality === "bioscoop" ? "bioscoop" : "snel";
  const m = MODELS[quality];

  // Scènes: nieuwe vorm (lijst) of oude vorm (één prompt)
  const raw: SceneIn[] = Array.isArray(body.scenes) ? body.scenes : [{ prompt: body.prompt }];
  const scenes = raw.slice(0, MAX_SCENES).map((sc) => ({
    prompt: String(sc.prompt ?? "").trim().slice(0, 1500),
    seconds: m.durations.includes(Number(sc.seconds)) ? Number(sc.seconds) : m.durations[m.durations.length - 1],
  })).filter((sc) => sc.prompt.length >= 10);
  if (!title || scenes.length === 0) return NextResponse.json({ error: "Vul een titel en minimaal één scène (min. 10 tekens) in." }, { status: 400 });

  const cost = costUsd(quality, scenes.map((s) => s.seconds));
  const db = admin();

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: recent } = await db.from("videos").select("cost_usd").eq("user_id", user.id).neq("status", "mislukt").gte("created_at", since);
  const spent = (recent ?? []).reduce((t, r) => t + Number(r.cost_usd || 0), 0);
  if (spent + cost > DAILY_BUDGET_USD)
    return NextResponse.json({
      error: `Daglimiet bereikt: je kunt per 24 uur voor ${euro(DAILY_BUDGET_USD)} maken (nog ${euro(Math.max(0, DAILY_BUDGET_USD - spent))} over). Kies minder of kortere scènes.`,
    }, { status: 429 });

  let seriesFields: { series_id: string; season: number; episode: number } | Record<string, never> = {};
  if (body.series_id) {
    const { data: serie } = await db.from("series").select("id").eq("id", body.series_id).eq("user_id", user.id).maybeSingle();
    if (!serie) return NextResponse.json({ error: "Die serie hoort niet bij jou." }, { status: 400 });
    const season = Math.min(99, Math.max(1, Number(body.season) || 1));
    const { data: last } = await db.from("videos").select("episode").eq("series_id", serie.id).eq("season", season)
      .order("episode", { ascending: false }).limit(1).maybeSingle();
    seriesFields = { series_id: serie.id, season, episode: (last?.episode ?? 0) + 1 };
  }
  let cast: Character[] = [];
  if ("series_id" in seriesFields) {
    const { data: ch } = await db.from("characters").select("*").eq("series_id", seriesFields.series_id);
    cast = (ch ?? []) as Character[];
  }

  // Eerst opslaan, dan pas betalen bij fal.ai.
  const { data, error } = await db.from("videos").insert({
    user_id: user.id, title, theme, description, quality, cost_usd: Number(cost.toFixed(2)),
    // volledige scène-prompts staan in "scenes"; dit veld is een samenvatting (max. 1500 tekens)
    prompt: scenes.map((s) => s.prompt).join("\n\n").slice(0, 1500), model: m.model,
    scenes: scenes.map((s) => ({ ...s, status: "wacht" })), ...seriesFields,
  }).select("id").single();
  if (error) {
    console.error("videos insert", error);
    return NextResponse.json({ error: `Opslaan mislukt (${error.message}).` }, { status: 500 });
  }

  const client = fal();
  const submitted = await Promise.all(scenes.map(async (s) => {
    try {
      const { endpoint, input } = withCast(quality, s.prompt, s.seconds, cast);
      const job = await client.queue.submit(endpoint, { input: input as never });
      return { ...s, status: "bezig", request_id: job.request_id, endpoint };
    } catch (e) {
      console.error("fal submit", e);
      return { ...s, status: "mislukt" };
    }
  }));
  const anyOk = submitted.some((s) => s.status === "bezig");
  await db.from("videos").update({ scenes: submitted, ...(anyOk ? {} : { status: "mislukt" }) }).eq("id", data.id);
  if (!anyOk) return NextResponse.json({ error: "De AI-generator gaf een fout. Probeer het later opnieuw." }, { status: 502 });
  return NextResponse.json({ id: data.id, cost: euro(cost) });
}
