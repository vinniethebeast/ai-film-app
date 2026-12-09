import { NextResponse } from "next/server";
import { fal } from "@/lib/server/admin";
import { budgetLeft, castSeriesId, editLock, loadDraft, patchDraft, seriesBible, seriesCast, withCost } from "@/lib/server/studio";
import { DIRECTOR_MODELS, ENGINES, formatOf, STYLES, styleOf, VOICES } from "@/lib/models";
import { directorPrice, EPISODE_MIN_SECONDS, TEASERS_ON } from "@/lib/episodes";

// Een hele aflevering (±40 scènes) schrijven duurt een paar minuten.
export const maxDuration = 300;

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
- Story (microdrama rules used by top vertical-drama studios): cold open in scene 1 = a face mid-reaction, a shocking line or a reveal already in motion. NEVER open on an establishing shot, a title, or someone walking into frame. Then: escalate, ONE reversal per ~60 seconds (played as a visual beat, e.g. a face changing as it reads or sees something, not as long talk), and end ONE beat before the resolution. Cliffhanger types: reveal (we see something the character doesn't), threat, revelation (end on the character's face reacting), decision (cut right before the choice). Never resolve it in the same film. Cut every scene that doesn't hook, escalate or hang.
- Emotion over spectacle: festival-winning AI films use tight shots that establish one character's point of view. Give the audience one person to care about and stay close to their face.
- Shot rhythm: vary shot sizes like a real edit (close-up, medium, insert/detail, over-the-shoulder, reaction). For a conversation use shot / reverse-shot: one speaker per scene, then the listener's reaction. Pacing: calm and deliberate. Images must not change too fast: hold most shots 6-10 s and let moments breathe. Tension comes from stillness, faces, sound and silence, not from fast cuts. Fewer, longer, better shots beat many short ones.
- Look lock: decide one fixed style line ("look_line": camera or film stock, lens character, colour grade, lighting mood, max 30 words). The app appends it to every image automatically, so don't repeat it in image_prompt. In every image_prompt where a character appears, repeat their key look (face, hair, wardrobe, distinctive detail) word for word from the character sheet.
- Dialogue: lip-sync is the weakest part of AI video, so put on-screen dialogue only in close-ups or medium close-ups facing the camera, ONE short line per scene (max ~12 words, subtext over exposition). Write it as NAME says: "line". The strongest scenes often have no words at all.
- Voice-over trick: a voice from off screen (narrator, a voice on a phone or speaker, an AI, a memory) needs no lip-sync and is cheap and eerie. Write it as NAME (V.O.): "line" and put it on a "Slow zoom." shot (the app records the fixed voice under the zoom).
- Sound design: in every animation prompt's "Sound:" give a layered bed (room tone or weather) plus one specific punctuation sound tied to the action (a lock clicking, a breath, a hum rising, glass cracking). Silence before a reveal is allowed and powerful.
- Write all prompts in English, whatever language the user writes in. Questions and logline go in the user's language.
- The animation model already sees the image: in prompt, describe MOTION, not looks. Don't repeat wardrobe or setting; say what changes, how fast, and one camera move (only one per shot).
- Shoot for what AI video does well: faces and emotion, close-ups and medium shots, slow deliberate actions, weather, light and atmosphere. Avoid what breaks: crowds, fast fights, complex hand work (typing, tying, playing instruments), readable text or signs, characters walking towards and past the camera, more than 2 people talking in one shot.
- Continuity: keep each character's wardrobe, hair and props identical between scenes unless the story changes them; repeat the location description word for word when a scene stays in the same place.
- Budget like a pro: about 1 in 3 scenes is a quiet shot with no dialogue and no big action (establishing shot, landscape, detail of an object, a character still and lost in thought). Start the prompt of those scenes with "Slow zoom." — they are made for free as a slow camera zoom on the image. Use full animation where people move or talk.
- Hook: the first 2 seconds of scene 1 must already be intriguing (movement, a face in trouble, a strange image), because social viewers swipe away fast. Never use a silent "Slow zoom." shot as scene 1 (with a voice-over line it can work: a face mid-reaction plus a shocking line).
- No real celebrities, no copyrighted characters or brands, nothing sexual or gory.`;

const BEATS = "Beat map for a short (60-90 s, the length that works on TikTok/Reels/Shorts): 0-3 s cold open, by ~10 s the viewer knows who wants what, ~40-50 s the reversal, last shot the cliffhanger.";

function json(text: string) {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("no json");
  return JSON.parse(text.slice(a, b + 1));
}

async function ask(system: string, prompt: string, maxTokens = 6000) {
  let last: unknown;
  for (const model of DIRECTOR_MODELS) {
    try {
      const r = await fal().subscribe("openrouter/router", {
        input: { model, system_prompt: system, prompt, temperature: 0.8, max_tokens: maxTokens } as never,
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
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const idea = String(body.idea ?? "").trim().slice(0, 2000);
  if (idea.length < 10) return NextResponse.json({ error: "Describe your idea in a few sentences." }, { status: 400 });
  const scenesN = Math.min(40, Math.max(2, Number(body.scenes) || 5));
  const price = body.step === "questions" ? directorPrice(5) / 2 : directorPrice(scenesN);
  if ((await budgetLeft(d.user_id)) < price) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });
  const kind = body.kind === "episode" || body.kind === "teaser" ? body.kind : "film";
  const kindText =
    kind === "episode"
      ? ` This is a FULL EPISODE: the scene lengths must add up to at least ${EPISODE_MIN_SECONDS} seconds (${Math.round(EPISODE_MIN_SECONDS / 60)} minutes). Structure it in three acts with several story beats and a small B-story, vary locations and shot sizes (wide establishing shots, medium shots, close-ups, reaction shots), let dialogue scenes play out over several shots, and end on a cliffhanger that makes viewers want the next episode. Build it as a chain of ~75-second parts (they are cut into social clips at scene boundaries): every part must end on its own mini-cliffhanger.`
      : kind === "teaser"
        ? TEASERS_ON
          ? " This is a TEASER of about one minute for an upcoming episode. Viewers vote on whether the full episode gets made, so sell it: the premise, the main conflict and the most striking images, never reveal the ending, end on a strong hook."
          : ` This is a SHORT EPISODE of about one minute: a complete mini-story. ${BEATS}`
        : ` ${BEATS}`;

  const style = styleOf(body.style ?? d.studio.style);
  const engine = STYLES[style].engine;
  const cast = await seriesCast(castSeriesId(d));
  const castText = cast.length
    ? `Existing fixed characters in this series (reuse them, same names): ${cast.map((c) => `${c.name}: ${c.look}${c.voice ? `; voice: ${c.voice}` : ""}`).join(" | ")}`
    : "No fixed characters yet.";
  const ch = d.challenge;
  const challengeText = ch
    ? ` This film is an entry for the Seedreel Episode Challenge: episode ${ch.episode} of the series "${ch.series_title}"${ch.series_description ? ` (${ch.series_description})` : ""}. The episode brief everyone must follow: """${ch.brief}""". Stay true to the series, its characters and the brief, but make it surprising.`
    : "";
  const bible = await seriesBible(castSeriesId(d), d.id);
  const lookLine = d.studio.look_line || bible.look_line;
  const voices = { ...(bible.voices ?? {}), ...(d.studio.voices ?? {}) };
  const bibleText = `${lookLine ? ` Fixed look of this series (keep it, return it unchanged as look_line): "${lookLine}".` : ""}${Object.keys(voices).length ? ` Fixed voices: ${Object.entries(voices).map(([n, v]) => `${n}=${v}`).join(", ")} (keep them).` : ""}`;
  const vertical = formatOf(d.studio.format) === "9:16";
  const ctxText = `${vertical ? "Format: VERTICAL 9:16 for phones: compose for a tall frame (subjects centred, close-ups and medium shots, headroom, no wide panoramas). " : ""}Visual style: ${STYLES[style].label}. ${castText}${d.series_id ? " This is part of a series." : ""}${challengeText}${kindText}${bibleText}`;

  try {
    if (body.step === "questions") {
      const out = await ask(
        RULES,
        `${ctxText}\n\nThe user's idea:\n"""${idea}"""\n\nBefore writing, ask 3 to 5 short questions that would most improve the film (e.g. genre and tone, who the main character is and what they want, the setting, how it should end, length). Skip anything the idea already answers${kind !== "film" ? " and don't ask about length (already chosen)" : ""}. For each question give 2-4 short example answers the user can tap.\nReturn ONLY JSON: {"questions":[{"q":"...","options":["...","..."]}]}`,
      );
      const questions = (out.questions ?? []).slice(0, 5).map((x: { q: unknown; options?: unknown[] }) => ({
        q: String(x.q).slice(0, 200),
        options: (x.options ?? []).slice(0, 4).map((o) => String(o).slice(0, 80)),
      }));
      await patchDraft(id, (row) => withCost(row, price));
      return NextResponse.json({ questions });
    }

    const answers = (Array.isArray(body.answers) ? body.answers : [])
      .slice(0, 6)
      .map((a: { q?: unknown; a?: unknown }) => `Q: ${String(a.q ?? "").slice(0, 200)}\nA: ${String(a.a ?? "").slice(0, 300)}`)
      .join("\n");
    const out = await ask(
      RULES,
      `${ctxText}\n\nThe user's idea:\n"""${idea}"""\n\nTheir answers:\n${answers || "(none)"}\n\nWrite the film in exactly ${scenesN} scenes. Allowed clip lengths in seconds: ${ENGINES[engine].durations.join(", ")}.\nReturn ONLY JSON:\n{"title":"...","logline":"one sentence in the user's language","look_line":"...","characters":[{"name":"...","look":"...","voice":"...","voice_id":"one of: ${VOICES.map((v) => `${v.id} (${v.label})`).join(", ")}"}],"scenes":[{"image_prompt":"...","prompt":"...","seconds":6}],"music_prompt":"instrumental score: genre, tempo, instruments and how it builds (quiet pulse under the open, rising tension, a hard cut to silence or a sting on the cliffhanger)"}`,
      Math.min(16000, 1500 + scenesN * 300),
    );
    const durations = ENGINES[engine].durations;
    const plan = {
      title: String(out.title ?? "").slice(0, 80),
      logline: String(out.logline ?? "").slice(0, 300),
      characters: (out.characters ?? []).slice(0, 4).map((c: Record<string, unknown>) => ({
        name: String(c.name ?? "").slice(0, 40),
        look: String(c.look ?? "").slice(0, 600),
        voice: String(c.voice ?? "").slice(0, 300),
        voice_id: VOICES.some((v) => v.id === c.voice_id) ? String(c.voice_id) : undefined,
      })),
      look_line: (lookLine || String(out.look_line ?? "")).slice(0, 300),
      scenes: (out.scenes ?? []).slice(0, scenesN).map((s: Record<string, unknown>) => ({
        image_prompt: String(s.image_prompt ?? "").slice(0, 1500),
        prompt: String(s.prompt ?? "").slice(0, 1500),
        seconds: durations.includes(Number(s.seconds)) ? Number(s.seconds) : durations[Math.floor(durations.length / 2)],
      })),
      music_prompt: String(out.music_prompt ?? "").slice(0, 500),
    };
    await patchDraft(id, (row) => withCost(row, price));
    return NextResponse.json({ plan });
  } catch (e) {
    console.error("director", e);
    return NextResponse.json({ error: "The director assistant couldn't answer. Try again." }, { status: 502 });
  }
}
