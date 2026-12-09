import { NextResponse } from "next/server";
import { admin } from "@/lib/server/admin";
import { editLock, loadDraft, patchDraft } from "@/lib/server/studio";

// Gratis scène: een still met langzame zoom, gemaakt in de browser. Hier alleen opslaan.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/still-motion">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const sid = String(form?.get("scene_id") ?? "");
  const seconds = Math.min(10, Math.max(3, Number(form?.get("seconds")) || 5));
  const sc = d.scenes.find((s) => s.id === sid);
  if (!sc) return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  if (!sc.still) return NextResponse.json({ error: "Pick an image first." }, { status: 400 });
  if (sc.status === "bezig") return NextResponse.json({ error: "This scene is already being made." }, { status: 409 });
  if (!(file instanceof Blob) || !file.type.startsWith("video/") || file.size > 4_000_000)
    return NextResponse.json({ error: "Making the zoom failed. Try again." }, { status: 400 });

  const ext = file.type.includes("mp4") ? "mp4" : "webm";
  const path = `${d.user_id}/${id}/${sid}-zoom-${Date.now()}.${ext}`;
  const db = admin();
  const up = await db.storage.from("videos").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
  if (up.error) return NextResponse.json({ error: "Saving failed. Try again." }, { status: 502 });
  const url = db.storage.from("videos").getPublicUrl(path).data.publicUrl;
  const row = await patchDraft(id, (row) => ({
    scenes: row.scenes.map((s) => (s.id === sid ? { ...s, seconds, status: "klaar" as const, url, request_id: undefined, endpoint: "still-motion" } : s)),
  }));
  return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sid) });
}
