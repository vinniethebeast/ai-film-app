import { NextResponse } from "next/server";
import { fal } from "@/lib/server/admin";
import { budgetLeft, loadDraft, saveDraft, seriesCast } from "@/lib/server/studio";
import { castIn, STYLE, voiceLine } from "@/lib/server/cast";
import { ENGINES, engineOf, fitDuration, STYLES, styleOf } from "@/lib/models";

// Stap 2: de gekozen still laten bewegen (met geluid en dialoog).
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/animate">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const body = await req.json().catch(() => ({}));
  const i = d.scenes.findIndex((s) => s.id === body.scene_id);
  if (i < 0) return NextResponse.json({ error: "Scène niet gevonden." }, { status: 404 });
  const sc = d.scenes[i];
  const still = typeof body.still === "string" && sc.stills.includes(body.still) ? body.still : sc.still;
  if (!still) return NextResponse.json({ error: "Kies eerst een beeld." }, { status: 400 });
  const prompt = String(body.prompt ?? sc.prompt ?? "").trim().slice(0, 1500);
  if (prompt.length < 5) return NextResponse.json({ error: "Beschrijf wat er beweegt of gezegd wordt." }, { status: 400 });
  const engine = engineOf(body.engine ?? sc.engine);
  const E = ENGINES[engine];
  const seconds = fitDuration(engine, Number(body.seconds) || sc.seconds || 6);
  if (sc.status === "bezig") return NextResponse.json({ error: "Deze scène wordt al gemaakt." }, { status: 409 });

  const cost = seconds * E.perSec;
  if ((await budgetLeft(d.user_id)) < cost) return NextResponse.json({ error: "Je dagbudget is op." }, { status: 429 });

  const { mentioned } = castIn(prompt, await seriesCast(d.series_id));
  const look = STYLES[styleOf(d.studio.style)];
  const NEGATIVE = look.negative;
  const full = [prompt, voiceLine(mentioned), look.motion, STYLE].filter(Boolean).join("\n\n");
  try {
    const input =
      engine === "veo"
        ? { image_url: still, prompt: full, duration: `${seconds}s`, resolution: "1080p", generate_audio: true, aspect_ratio: "16:9", negative_prompt: NEGATIVE }
        : { start_image_url: still, prompt: full, duration: String(seconds), generate_audio: true, aspect_ratio: "16:9", negative_prompt: NEGATIVE };
    const job = await fal().queue.submit(E.endpoint, { input: input as never });
    d.scenes[i] = { ...sc, prompt, seconds, engine, still, status: "bezig", request_id: job.request_id, endpoint: E.endpoint, url: undefined };
    await saveDraft(id, { scenes: d.scenes, cost_usd: Number((d.cost_usd + cost).toFixed(2)) });
    return NextResponse.json({ scene: d.scenes[i] });
  } catch (e) {
    console.error("animate", e);
    return NextResponse.json({ error: "Animeren kon niet starten. Probeer het later opnieuw." }, { status: 502 });
  }
}
