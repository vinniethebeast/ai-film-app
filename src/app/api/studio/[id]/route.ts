import { NextResponse } from "next/server";
import { fal } from "@/lib/server/admin";
import { keep, loadDraft, saveDraft, sceneId, type StudioScene } from "@/lib/server/studio";
import { engineOf, fitDuration, styleOf } from "@/lib/models";

export const maxDuration = 60;

// Ophalen + lopende animaties bijwerken (max. 1 upload per keer).
export async function GET(req: Request, ctx: RouteContext<"/api/studio/[id]">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  let changed = false;
  let uploaded = false;
  for (let i = 0; i < d.scenes.length; i++) {
    const sc = d.scenes[i];
    if (sc.status !== "bezig" || !sc.request_id || !sc.endpoint || uploaded) continue;
    try {
      const st = await fal().queue.status(sc.endpoint, { requestId: sc.request_id });
      if (st.status !== "COMPLETED") continue;
      const res = await fal().queue.result(sc.endpoint, { requestId: sc.request_id });
      const url = (res.data as { video?: { url?: string } }).video?.url;
      if (!url) throw new Error("geen video");
      d.scenes[i] = { ...sc, status: "klaar", url: await keep(url, `${d.user_id}/${id}-${sc.id}.mp4`, "video/mp4") };
      uploaded = true;
      changed = true;
    } catch (e) {
      console.error("studio poll", e);
      d.scenes[i] = { ...sc, status: "mislukt" };
      changed = true;
    }
  }
  if (changed) await saveDraft(id, { scenes: d.scenes });
  return NextResponse.json(d);
}

// Teksten opslaan: titel, scènes (volgorde, prompts, lengte), muziek-prompt, filmlook. Kost niets.
export async function PATCH(req: Request, ctx: RouteContext<"/api/studio/[id]">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 80);
  if (typeof body.description === "string") patch.description = body.description.slice(0, 500);
  if (Array.isArray(body.scenes)) {
    // Alleen tekstvelden en volgorde overnemen; gegenereerde beelden/video's komen uit de database.
    const old = new Map(d.scenes.map((s) => [s.id, s]));
    patch.scenes = body.scenes.slice(0, 12).map((s: Partial<StudioScene>) => {
      const prev: StudioScene = (s.id && old.get(s.id)) || { id: sceneId(), image_prompt: "", prompt: "", seconds: 6, engine: "veo", stills: [], status: "leeg" };
      return {
        ...prev,
        image_prompt: String(s.image_prompt ?? "").slice(0, 1500),
        prompt: String(s.prompt ?? "").slice(0, 1500),
        engine: engineOf(s.engine),
        seconds: fitDuration(engineOf(s.engine), Number(s.seconds) || 6),
        still: s.still && prev.stills?.includes(s.still) ? s.still : prev.still,
      };
    });
  }
  if (body.studio && typeof body.studio === "object") {
    patch.studio = {
      ...d.studio,
      music_prompt: String(body.studio.music_prompt ?? d.studio.music_prompt ?? "").slice(0, 500),
      look: body.studio.look === "schoon" ? "schoon" : "film",
      style: styleOf(body.studio.style ?? d.studio.style),
    };
  }
  await saveDraft(id, patch);
  return NextResponse.json({ ok: true });
}
