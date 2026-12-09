import { NextResponse } from "next/server";
import { charge } from "@/lib/pricing";
import { guard } from "@/lib/server/moderate";
import { fal } from "@/lib/server/admin";
import { budgetLeft, editLock, keep, loadDraft, patchDraft, withCost } from "@/lib/server/studio";
import { LIPSYNC_MODEL, LIPSYNC_PER_SEC, TTS_MODEL, TTS_PRICE_PER_CHAR, voiceOf } from "@/lib/models";
import { dialogueOf } from "@/lib/dialogue";

export const maxDuration = 60;

const EMOTIONS = ["happy", "sad", "angry", "fearful", "disgusted", "surprised", "neutral"];

// Vaste stem per personage: de dialoogregel van een scène inspreken met de stem van dat personage.
// mode "lipsync": stem + gekozen beeld → pratend gezicht (H3 Max Lip Sync). Voor close-ups.
// mode "voiceover": alleen de stem; de browser legt hem onder een gratis Slow zoom. Voor stemmen buiten beeld.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/voice">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const sc = d.scenes.find((s) => s.id === body.scene_id);
  if (!sc) return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  if (sc.status === "bezig") return NextResponse.json({ error: "This scene is already being made." }, { status: 409 });
  const mode = body.mode === "voiceover" ? "voiceover" : "lipsync";
  if (mode === "lipsync" && !sc.still) return NextResponse.json({ error: "Pick an image first." }, { status: 400 });
  const dl = dialogueOf(String(body.prompt ?? sc.prompt ?? ""));
  if (!dl) return NextResponse.json({ error: 'Write the line in step 2 like: Mara says: "Who is this?"' }, { status: 400 });

  const bad = await guard(d.user_id, `${dl.name} says: "${dl.line}"`, "voice");
  if (bad) return bad;
  const voice = voiceOf(d.studio.voices?.[dl.name]);
  const emotion = EMOTIONS.includes(body.emotion) ? body.emotion : undefined;
  // Lipsync vraagt minstens 5 sec audio: korte zinnen krijgen stilte erachter.
  const est = Math.max(0, 5.3 - dl.line.split(/\s+/).length * 0.38);
  const text = mode === "lipsync" && est > 0 ? `${dl.line} <#${est.toFixed(2)}#>` : dl.line;
  const ttsCost = Math.max(0.01, text.length * TTS_PRICE_PER_CHAR);
  const estSecs = mode === "lipsync" ? Math.max(5, Math.ceil(dl.line.split(/\s+/).length * 0.4 + est)) : 0;
  const cost = charge(d.user_id, ttsCost + estSecs * LIPSYNC_PER_SEC);
  if ((await budgetLeft(d.user_id)) < cost) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  try {
    const tts = async (t: string) => {
      const res = await fal().subscribe(TTS_MODEL, {
        input: { prompt: t, voice_setting: { voice_id: voice, speed: 0.95, ...(emotion ? { emotion } : {}) }, output_format: "url", language_boost: "auto" } as never,
      });
      const data = res.data as { audio?: { url?: string }; duration_ms?: number };
      if (!data.audio?.url) throw new Error("geen audio");
      return { url: data.audio.url, secs: (data.duration_ms ?? 0) / 1000 };
    };
    let a = await tts(text);
    if (mode === "lipsync" && a.secs > 0 && a.secs < 5) a = await tts(`${text} <#${(5.2 - a.secs).toFixed(2)}#>`);
    const audio = await keep(a.url, `${d.user_id}/${id}/${sc.id}-voice-${Date.now()}.mp3`, "audio/mpeg");
    const secs = Math.max(mode === "lipsync" ? 5 : 1, Math.ceil(a.secs || 5));

    if (mode === "voiceover") {
      const row = await patchDraft(id, (row) => ({
        scenes: row.scenes.map((s) => (s.id === sc.id ? { ...s, audio_url: audio } : s)),
        ...withCost(row, charge(d.user_id, ttsCost)),
      }));
      return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sc.id), audio_url: audio, seconds: secs });
    }

    const job = await fal().queue.submit(LIPSYNC_MODEL, { input: { image_url: sc.still, audio_url: audio, resolution: "768P" } as never });
    const row = await patchDraft(id, (row) => ({
      scenes: row.scenes.map((s) => (s.id === sc.id
        ? { ...s, audio_url: audio, seconds: secs, status: "bezig" as const, request_id: job.request_id, endpoint: LIPSYNC_MODEL, url: undefined }
        : s)),
      ...withCost(row, charge(d.user_id, ttsCost + secs * LIPSYNC_PER_SEC)),
    }));
    return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sc.id) });
  } catch (e) {
    console.error("voice", e);
    return NextResponse.json({ error: "Making the voice failed. Try again." }, { status: 502 });
  }
}
