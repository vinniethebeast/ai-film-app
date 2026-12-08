import { NextResponse } from "next/server";
import { admin, fal, missingKeys } from "@/lib/server/admin";
import { MODELS, type Quality } from "@/lib/models";

export const maxDuration = 60;

type Scene = { prompt: string; seconds: number; status: string; request_id?: string; url?: string; endpoint?: string };

// Controleert per scène de status bij fal.ai en zet klare scènes in de opslag (max. 1 per keer).
export async function GET(_req: Request, ctx: RouteContext<"/api/generate/[id]">) {
  const { id } = await ctx.params;
  if (missingKeys().length) return NextResponse.json({ status: "mislukt" });
  const db = admin();
  const { data: v } = await db.from("videos").select("id,user_id,status,quality,scenes,video_url,fal_request_id").eq("id", id).single();
  if (!v) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  if (v.status !== "bezig") return NextResponse.json({ status: v.status, video_url: v.video_url });

  const endpoint = MODELS[(v.quality as Quality) ?? "snel"].endpoint;
  const client = fal();
  const scenes: Scene[] = Array.isArray(v.scenes) && v.scenes.length
    ? v.scenes
    : v.fal_request_id ? [{ prompt: "", seconds: 8, status: "bezig", request_id: v.fal_request_id }] : [];

  let changed = false;
  let uploaded = false;
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    if (sc.status !== "bezig" || !sc.request_id) continue;
    try {
      const ep = sc.endpoint ?? endpoint;
      const st = await client.queue.status(ep, { requestId: sc.request_id });
      if (st.status !== "COMPLETED" || uploaded) continue;
      const result = await client.queue.result(ep, { requestId: sc.request_id });
      const falUrl = (result.data as { video?: { url?: string } }).video?.url;
      if (!falUrl) throw new Error("geen video");
      const file = await fetch(falUrl).then((r) => r.arrayBuffer());
      const path = `${v.user_id}/${id}-${i}.mp4`;
      const up = await db.storage.from("videos").upload(path, file, { contentType: "video/mp4", upsert: true });
      scenes[i] = { ...sc, status: "klaar", url: up.error ? falUrl : db.storage.from("videos").getPublicUrl(path).data.publicUrl };
      uploaded = true;
      changed = true;
    } catch (e) {
      console.error("scene", i, e);
      scenes[i] = { ...sc, status: "mislukt" };
      changed = true;
    }
  }

  const pending = scenes.some((s) => s.status === "bezig");
  const done = scenes.filter((s) => s.status === "klaar");
  const update: Record<string, unknown> = { scenes };
  if (!pending) {
    update.status = done.length ? "klaar" : "mislukt";
    update.video_url = done[0]?.url ?? null;
    update.fal_request_id = null;
  }
  if (changed || !pending) await db.from("videos").update(update).eq("id", id);

  return NextResponse.json({
    status: pending ? "bezig" : update.status,
    klaar: done.length,
    totaal: scenes.length,
  });
}
