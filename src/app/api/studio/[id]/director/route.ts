import { NextResponse } from "next/server";
import { fal } from "@/lib/server/admin";
import { budgetLeft, castSeriesId, loadDraft, saveDraft, seriesCast } from "@/lib/server/studio";
import { DIRECTOR_MODELS, DIRECTOR_PRICE, ENGINES, STYLES, styleOf } from "@/lib/models";

export const maxDuration = 120;

// Regie-assistent: stelt eerst vragen, schrijft daarna personages + scène-voor-scène prompts.
// Draait via fal.ai (OpenRouter → Claude), dus geen extra sleutel nodig.

const RULES = `You are an award-winning film director and screenwriter helping a beginner make a short AI-generated film or episode.
The film is made scene by scene: for each scene the app first generates a still image (one frozen moment) and then animates that still into a short video clip with sound.

House rules for great AI video:
- Every scene = ONE clear action or beat. Never cram several actions into one clip.
- image_prompt: describes the frozen opening moment like a photo: who is where, pose, expression, wardrobe, setting, lighting, camera angle and lens (e.g. "low angle close-up, 35mm"). Self-contained. Mention characters by their exact name.
- prompt (animation): what moves in that clip: the one action, the camera move, any dialogue written as NAME says: "line" (max ~12 words of dialogue per scene, natural, no exposition), and "Sound:" with ambient sound effects. No music (music is added later).
- Never static: in every animation prompt include subtle micro-movements for the characters (breathing, blinking, looking around and shifting gaze, small weight shifts, hand gestures) and a gentle camera move (handheld drift, slow push-in, slow pan).
- In every image_prompt include tactile texture details (skin, fabric, materials, weather, dust, light).
- Add deliberate imperfections for realism: asymmetry, blemishes, messy hair, creased or dirty clothing, uneven lighting, irregular timing of movements. Avoid the smooth, perfect AI look.
- Characters: max 4. Each gets a concrete physical look (age, build, face, hair, distinctive detail, wardrobe) and a voice description. Refer to them by name everywhere.
- Story: strong hook in scene 1, rising tension, a visual payoff, and end on a cliffhanger or punchline.
- Write all prompts in English, whatever language the user writes in. Questions and logline go in the user's language.
- No real celebrities, no copyrighted characters or brands, nothing sexual or gory.`;

function json(text: string) {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("no json");
  return JSON.parse(text.slice(a, b + 1));
}

async function ask(system: string, prompt: string) {
  let last: unknown;
  for (const model of DIRECTOR_MODELS) {
    try {
      const r = await fal().subscribe("openrouter/router", {
        input: { model, system_prompt: system, prompt, temperature: 0.8, max_tokens: 6000 } as never,
      });
      const out = (r.data as { output?: string; error?: string }).output;
      if (out) return json(out);
      last = (r.data as { error?: string }).error;
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("director failed");
}

export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/director">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const body = await req.json().catch(() => ({}));
  const idea = String(body.idea ?? "").trim().slice(0, 2000);
  if (idea.length < 10) return NextResponse.json({ error: "Describe your idea in a few sentences." }, { status: 400 });
  if ((await budgetLeft(d.user_id)) < DIRECTOR_PRICE) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  const style = styleOf(body.style ?? d.studio.style);
  const engine = STYLES[style].engine;
  const cast = await seriesCast(castSeriesId(d));
  const castText = cast.length
    ? `Existing fixed characters in this series (reuse them, same names): ${cast.map((c) => `${c.name}: ${c.look}${c.voice ? `; voice: ${c.voice}` : ""}`).join(" | ")}`
    : "No fixed characters yet.";
  const ch = d.challenge;
  const challengeText = ch
    ? ` This film is an entry for the Deepreel Episode Challenge: episode ${ch.episode} of the series "${ch.series_title}"${ch.series_description ? ` (${ch.series_description})` : ""}. The episode brief everyone must follow: """${ch.brief}""". Stay true to the series, its characters and the brief, but make it surprising.`
    : "";
  const ctxText = `Visual style: ${STYLES[style].label}. ${castText}${d.series_id ? " This is an episode of a series." : ""}${challengeText}`;

  try {
    if (body.step === "questions") {
      const out = await ask(
        RULES,
        `${ctxText}\n\nThe user's idea:\n"""${idea}"""\n\nBefore writing, ask 3 to 5 short questions that would most improve the film (e.g. genre and tone, who the main character is and what they want, the setting, how it should end, length). Skip anything the idea already answers. For each question give 2-4 short example answers the user can tap.\nReturn ONLY JSON: {"questions":[{"q":"...","options":["...","..."]}]}`,
      );
      const questions = (out.questions ?? []).slice(0, 5).map((x: { q: unknown; options?: unknown[] }) => ({
        q: String(x.q).slice(0, 200),
        options: (x.options ?? []).slice(0, 4).map((o) => String(o).slice(0, 80)),
      }));
      await saveDraft(id, { cost_usd: Number((d.cost_usd + DIRECTOR_PRICE / 2).toFixed(2)) });
      return NextResponse.json({ questions });
    }

    const answers = (Array.isArray(body.answers) ? body.answers : [])
      .slice(0, 6)
      .map((a: { q?: unknown; a?: unknown }) => `Q: ${String(a.q ?? "").slice(0, 200)}\nA: ${String(a.a ?? "").slice(0, 300)}`)
      .join("\n");
    const scenesN = Math.min(8, Math.max(2, Number(body.scenes) || 5));
    const out = await ask(
      RULES,
      `${ctxText}\n\nThe user's idea:\n"""${idea}"""\n\nTheir answers:\n${answers || "(none)"}\n\nWrite the film in exactly ${scenesN} scenes. Allowed clip lengths in seconds: ${ENGINES[engine].durations.join(", ")}.\nReturn ONLY JSON:\n{"title":"...","logline":"one sentence in the user's language","characters":[{"name":"...","look":"...","voice":"..."}],"scenes":[{"image_prompt":"...","prompt":"...","seconds":6}],"music_prompt":"instrumental score description for the whole film"}`,
    );
    const durations = ENGINES[engine].durations;
    const plan = {
      title: String(out.title ?? "").slice(0, 80),
      logline: String(out.logline ?? "").slice(0, 300),
      characters: (out.characters ?? []).slice(0, 4).map((c: Record<string, unknown>) => ({
        name: String(c.name ?? "").slice(0, 40),
        look: String(c.look ?? "").slice(0, 600),
        voice: String(c.voice ?? "").slice(0, 300),
      })),
      scenes: (out.scenes ?? []).slice(0, 8).map((s: Record<string, unknown>) => ({
        image_prompt: String(s.image_prompt ?? "").slice(0, 1500),
        prompt: String(s.prompt ?? "").slice(0, 1500),
        seconds: durations.includes(Number(s.seconds)) ? Number(s.seconds) : durations[Math.floor(durations.length / 2)],
      })),
      music_prompt: String(out.music_prompt ?? "").slice(0, 500),
    };
    await saveDraft(id, { cost_usd: Number((d.cost_usd + DIRECTOR_PRICE).toFixed(2)) });
    return NextResponse.json({ plan });
  } catch (e) {
    console.error("director", e);
    return NextResponse.json({ error: "The director assistant couldn't answer. Try again." }, { status: 502 });
  }
}
