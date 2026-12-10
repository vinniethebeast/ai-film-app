import { NextResponse } from "next/server";
import { fal } from "@/lib/server/admin";
import { budgetLeft, castSeriesId, editLock, loadDraft, patchDraft, seriesBible, draftCast, realFaces, withCost } from "@/lib/server/studio";
import { CHAT_PRICE, DIRECTOR_MODELS, ENGINES, formatOf, STYLES, styleOf, VOICES } from "@/lib/models";
import { directorPrice, EPISODE_MIN_SECONDS, TEASERS_ON } from "@/lib/episodes";
import { charge } from "@/lib/pricing";
import { guard } from "@/lib/server/moderate";
import { directorRules } from "@/lib/server/director-rules";

// Een hele aflevering (±40 scènes) schrijven duurt een paar minuten.
export const maxDuration = 300;

// Regie-assistent: stelt eerst vragen, schrijft daarna personages + scène-voor-scène prompts.
// Draait via fal.ai (OpenRouter → Claude), dus geen extra sleutel nodig. Huisregels: src/lib/server/director-rules.ts (aanpasbaar in /groei).
// Daarnaast een chat: de maker praat met de regisseur over idee, scènes en prompts; die kan scènes direct aanpassen.

const BEATS = "Beat map for a short (60-90 s, the length that works on TikTok/Reels/Shorts): 0-3 s cold open, by ~10 s the viewer knows who wants what, ~40-50 s the reversal, last shot the cliffhanger.";

function json(text: string) {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("no json");
  return JSON.parse(text.slice(a, b + 1));
}

// Geeft het JSON-antwoord terug plus de echte kosten (fal/OpenRouter meldt usage.cost).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function ask(system: string, prompt: string, maxTokens = 6000, timeoutMs = 240_000): Promise<{ out: any; cost?: number }> {
  let last: unknown;
  // Totale tijd bewaken: hangt fal (wachtrij, tegoed op), dan na timeoutMs een nette fout i.p.v. eindeloos "Thinking…".
  const until = Date.now() + timeoutMs;
  for (const model of DIRECTOR_MODELS) {
    const left = until - Date.now();
    if (left < 5000) break;
    try {
      const r = await fal().subscribe("openrouter/router", {
        input: { model, system_prompt: system, prompt, temperature: 0.8, max_tokens: maxTokens } as never,
        abortSignal: AbortSignal.timeout(left),
      });
      const data = r.data as { output?: string; error?: string; usage?: { cost?: number } };
      if (data.output) return { out: json(data.output), cost: Number(data.usage?.cost) || undefined };
      last = data.error;
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("director failed");
}

const CHAT = `CHAT MODE. You are now chatting with the maker while they make their film. Be their friendly, expert director: short answers (max ~80 words), plain words, no jargon, in the user's language. Use the house rules above to steer them towards a better film: point out what will look bad in AI video and suggest a fix, give one concrete idea at a time, and ask at most one question back.
When the user asks for a change to the film (or agrees to your suggestion), make it yourself: return the edited scenes in "changes" (scene numbers start at 1; give the FULL new image_prompt and/or prompt, following every house rule) and new scenes in "add". Only change what was asked. If there are no scenes yet, help shape the idea and, once it is clear, put a short improved idea description (in the user's language, max 600 characters) in "idea".
Return ONLY JSON: {"reply":"...","changes":[{"scene":1,"image_prompt":"...","prompt":"...","seconds":6}],"add":[{"image_prompt":"...","prompt":"...","seconds":6}],"idea":"..."} (leave out fields you don't use).`;
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/director">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const idea = String(body.idea ?? "").trim().slice(0, 2000);
  if (body.step !== "chat" && idea.length < 10) return NextResponse.json({ error: "Describe your idea in a few sentences." }, { status: 400 });
  const scenesN = Math.min(40, Math.max(2, Number(body.scenes) || 5));
  const est = body.step === "chat" ? CHAT_PRICE : body.step === "questions" ? directorPrice(5) / 2 : directorPrice(scenesN);
  const price = charge(d.user_id, est);
  // Echte kosten als fal ze meldt (plus marge), anders de schatting.
  const bill = (cost?: number) => (cost ? charge(d.user_id, cost) : price);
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

  const userText = [idea, ...(Array.isArray(body.messages) ? body.messages.filter((m: { role?: string }) => m.role !== "assistant").slice(-1).map((m: { content?: unknown }) => String(m.content ?? "")) : []),
    ...(Array.isArray(body.answers) ? body.answers.map((a: { a?: unknown }) => String(a.a ?? "")) : [])].join("\n").slice(0, 4000);
  const style = styleOf(body.style ?? d.studio.style);
  const engine = STYLES[style].engine;
  const cast = await draftCast(d);
  const bad = await guard(d.user_id, userText, "director", realFaces(cast));
  if (bad) return bad;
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

  const rules = await directorRules();
  try {
    if (body.step === "chat") {
      const msgs = (Array.isArray(body.messages) ? body.messages : [])
        .slice(-12)
        .map((m: { role?: unknown; content?: unknown }) => `${m.role === "assistant" ? "DIRECTOR" : "USER"}: ${String(m.content ?? "").slice(0, 1500)}`)
        .join("\n\n");
      if (!msgs) return NextResponse.json({ error: "Type a message." }, { status: 400 });
      const planScenes = Array.isArray(body.plan?.scenes) ? (body.plan.scenes as { image_prompt?: unknown; prompt?: unknown; seconds?: unknown }[]) : null;
      const list = (planScenes ?? d.scenes).slice(0, 80)
        .map((s, i) => `${i + 1}. [${Number(s.seconds) || 6}s] IMAGE: ${String(s.image_prompt ?? "").slice(0, 600) || "(empty)"} | ACTION: ${String(s.prompt ?? "").slice(0, 600) || "(empty)"}`)
        .join("\n");
      const hasScenes = (planScenes ?? d.scenes).some((s) => String(s.image_prompt ?? "").trim() || String(s.prompt ?? "").trim());
      const { out, cost } = await ask(
        `${rules}\n\n${CHAT}`,
        `${ctxText}\n\nAllowed clip lengths in seconds: ${ENGINES[engine].durations.join(", ")}.\n${idea ? `The idea: """${idea}"""\n` : ""}Title: ${String(body.plan?.title ?? d.title ?? "").slice(0, 80)}\nCurrent scenes${planScenes ? " (a draft plan, nothing made yet)" : ""}:\n${hasScenes ? list : "(none yet)"}\n\nConversation:\n${msgs}\n\nAnswer the last USER message.`,
        5000,
        50_000,
      );
      const durations = ENGINES[engine].durations;
      const secs = (x: unknown) => (durations.includes(Number(x)) ? Number(x) : undefined);
      const n = (planScenes ?? d.scenes).length;
      const changes = (Array.isArray(out.changes) ? out.changes : [])
        .map((c: Record<string, unknown>) => ({
          scene: Math.round(Number(c.scene)),
          ...(c.image_prompt ? { image_prompt: String(c.image_prompt).slice(0, 1500) } : {}),
          ...(c.prompt ? { prompt: String(c.prompt).slice(0, 1500) } : {}),
          ...(secs(c.seconds) ? { seconds: secs(c.seconds) } : {}),
        }))
        .filter((c: { scene: number }) => c.scene >= 1 && c.scene <= n)
        .slice(0, 40);
      const add = (Array.isArray(out.add) ? out.add : []).slice(0, 20).map((c: Record<string, unknown>) => ({
        image_prompt: String(c.image_prompt ?? "").slice(0, 1500),
        prompt: String(c.prompt ?? "").slice(0, 1500),
        seconds: secs(c.seconds) ?? durations[Math.floor(durations.length / 2)],
      }));
      const charged = bill(cost);
      await patchDraft(id, (row) => withCost(row, charged));
      return NextResponse.json({
        reply: String(out.reply ?? "").slice(0, 2000),
        changes, add,
        idea: out.idea ? String(out.idea).slice(0, 2000) : undefined,
        cost: charged,
      });
    }

    if (body.step === "questions") {
      const { out, cost } = await ask(
        rules,
        `${ctxText}\n\nThe user's idea:\n"""${idea}"""\n\nBefore writing, ask 3 to 5 short questions that would most improve the film (e.g. genre and tone, who the main character is and what they want, the setting, how it should end, length). Skip anything the idea already answers${kind !== "film" ? " and don't ask about length (already chosen)" : ""}. For each question give 2-4 short example answers the user can tap.\nReturn ONLY JSON: {"questions":[{"q":"...","options":["...","..."]}]}`,
        6000,
        70_000,
      );
      const questions = (out.questions ?? []).slice(0, 5).map((x: { q: unknown; options?: unknown[] }) => ({
        q: String(x.q).slice(0, 200),
        options: (x.options ?? []).slice(0, 4).map((o) => String(o).slice(0, 80)),
      }));
      await patchDraft(id, (row) => withCost(row, bill(cost)));
      return NextResponse.json({ questions });
    }

    const answers = (Array.isArray(body.answers) ? body.answers : [])
      .slice(0, 6)
      .map((a: { q?: unknown; a?: unknown }) => `Q: ${String(a.q ?? "").slice(0, 200)}\nA: ${String(a.a ?? "").slice(0, 300)}`)
      .join("\n");
    const { out, cost } = await ask(
      rules,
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
    await patchDraft(id, (row) => withCost(row, bill(cost)));
    return NextResponse.json({ plan });
  } catch (e) {
    console.error("director", e);
    const msg = String((e as { message?: unknown })?.message ?? e ?? "");
    const slow = /abort|timeout/i.test(msg) || (e as { name?: string })?.name === "TimeoutError";
    const broke = /balance|locked|credit|402|403/i.test(msg);
    return NextResponse.json(
      { error: slow ? "The director took too long to answer. Try again in a moment." : broke ? "The director is offline right now (AI credit). We're on it, try again later." : "The director assistant couldn't answer. Try again." },
      { status: slow ? 504 : 502 },
    );
  }
}
