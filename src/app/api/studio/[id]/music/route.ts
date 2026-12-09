import { NextResponse } from "next/server";
import { charge } from "@/lib/pricing";
import { fal } from "@/lib/server/admin";
import { budgetLeft, castSeriesId, editLock, keep, loadDraft, patchDraft, seriesBible, withCost } from "@/lib/server/studio";
import { MUSIC_MODEL, MUSIC_PRICE } from "@/lib/models";

export const maxDuration = 60;

// Stap 3: filmmuziek voor de hele film.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/music">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  // Serietune: dezelfde muziek als eerdere afleveringen, gratis.
  if (body.reuse === true) {
    const bible = await seriesBible(castSeriesId(d), d.id);
    if (!bible.music_url) return NextResponse.json({ error: "This series has no theme yet." }, { status: 400 });
    const row = await patchDraft(id, (row) => ({ studio: { ...row.studio, music_url: bible.music_url, music_prompt: bible.music_prompt ?? row.studio.music_prompt } }));
    return NextResponse.json({ studio: row?.studio });
  }
  const musicPrompt = String(body.music_prompt ?? d.studio.music_prompt ?? "").trim().slice(0, 500);
  if (musicPrompt.length < 5) return NextResponse.json({ error: "Describe the music." }, { status: 400 });
  const price = charge(d.user_id, MUSIC_PRICE);
  if ((await budgetLeft(d.user_id)) < price) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  const total = Math.max(10, Math.min(190, d.scenes.reduce((t, s) => t + (s.seconds || 5), 0) + 2));
  try {
    const res = await fal().subscribe(MUSIC_MODEL, {
      input: { prompt: `${musicPrompt}. Cinematic film score, instrumental, no vocals.`, seconds_total: total } as never,
    });
    const url = (res.data as { audio?: { url?: string } }).audio?.url;
    if (!url) throw new Error("geen audio");
    const kept = await keep(url, `${d.user_id}/${id}/music-${Date.now()}.wav`, "audio/wav");
    const row = await patchDraft(id, (row) => {
      const c = withCost(row, price);
      return { ...c, studio: { ...c.studio, music_prompt: musicPrompt, music_url: kept } };
    });
    return NextResponse.json({ studio: row?.studio });
  } catch (e) {
    console.error("music", e);
    return NextResponse.json({ error: "Making music failed." }, { status: 502 });
  }
}
