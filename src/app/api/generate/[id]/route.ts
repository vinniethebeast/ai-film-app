import { NextResponse } from "next/server";
import { admin, fal, missingKeys, MODEL_ID } from "@/lib/server/admin";

export const maxDuration = 60;

// Controleert de status bij fal.ai en zet de video in de opslag zodra hij klaar is.
export async function GET(_req: Request, ctx: RouteContext<"/api/generate/[id]">) {
  const { id } = await ctx.params;
  if (missingKeys().length) return NextResponse.json({ status: "mislukt" });
  const db = admin();
  const { data: v } = await db.from("videos").select("id,user_id,status,fal_request_id,video_url").eq("id", id).single();
  if (!v) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  if (v.status !== "bezig" || !v.fal_request_id) return NextResponse.json({ status: v.status, video_url: v.video_url });

  const client = fal();
  let state: string;
  try {
    const s = await client.queue.status(MODEL_ID, { requestId: v.fal_request_id });
    state = s.status;
  } catch {
    await db.from("videos").update({ status: "mislukt" }).eq("id", id);
    return NextResponse.json({ status: "mislukt" });
  }
  if (state !== "COMPLETED") return NextResponse.json({ status: "bezig", queue: state });

  // Claim de afronding zodat het maar één keer gebeurt
  const { data: claimed } = await db.from("videos").update({ fal_request_id: null }).eq("id", id).eq("fal_request_id", v.fal_request_id).select("id");
  if (!claimed?.length) return NextResponse.json({ status: "bezig" });

  try {
    const result = await client.queue.result(MODEL_ID, { requestId: v.fal_request_id });
    const falUrl = (result.data as { video?: { url?: string } }).video?.url;
    if (!falUrl) throw new Error("geen video");
    const file = await fetch(falUrl).then((r) => r.arrayBuffer());
    const path = `${v.user_id}/${id}.mp4`;
    const up = await db.storage.from("videos").upload(path, file, { contentType: "video/mp4", upsert: true });
    const url = up.error ? falUrl : db.storage.from("videos").getPublicUrl(path).data.publicUrl;
    await db.from("videos").update({ status: "klaar", video_url: url }).eq("id", id);
    return NextResponse.json({ status: "klaar", video_url: url });
  } catch {
    await db.from("videos").update({ status: "mislukt" }).eq("id", id);
    return NextResponse.json({ status: "mislukt" });
  }
}
