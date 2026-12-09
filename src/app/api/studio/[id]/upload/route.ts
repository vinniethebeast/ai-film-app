import { NextResponse } from "next/server";
import { imagesSexual, issueStrike } from "@/lib/server/moderate";
import { admin } from "@/lib/server/admin";
import { editLock, loadDraft, patchDraft } from "@/lib/server/studio";

// Eigen beeld of clip in een scène zetten (bv. gemaakt met de gratis generaties in de fal-playground). Kost niets.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/upload">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const sid = String(form?.get("scene_id") ?? "");
  const sc = d.scenes.find((s) => s.id === sid);
  if (!sc) return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  if (sc.status === "bezig") return NextResponse.json({ error: "This scene is already being made." }, { status: 409 });
  if (!(file instanceof Blob)) return NextResponse.json({ error: "Pick a file." }, { status: 400 });
  const isImg = /^image\/(jpeg|png|webp)$/.test(file.type);
  const isVid = /^video\/(mp4|webm|quicktime)$/.test(file.type);
  if (!isImg && !isVid) return NextResponse.json({ error: "Use a JPG/PNG/WebP image or an MP4 video." }, { status: 400 });
  if (file.size > 4_000_000) return NextResponse.json({ error: "File too big (max 4 MB)." }, { status: 400 });

  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" }[file.type];
  const path = `${d.user_id}/${id}/${sid}-up-${Date.now()}.${ext}`;
  const db = admin();
  const up = await db.storage.from("videos").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
  if (up.error) return NextResponse.json({ error: "Saving failed. Try again." }, { status: 502 });
  const url = db.storage.from("videos").getPublicUrl(path).data.publicUrl;
  // Eigen beelden ook controleren op naakt/seksueel beeld (telt als strike).
  const verdict = isImg ? await imagesSexual([url]) : false;
  if (verdict === null) {
    await db.storage.from("videos").remove([path]);
    return NextResponse.json({ error: "We couldn’t check this image. Try again." }, { status: 502 });
  }
  if (verdict) {
    await db.storage.from("videos").remove([path]);
    const level = await issueStrike(d.user_id, "uploaded a sexual or nude image", "upload");
    return NextResponse.json({ error: level === "warning" ? "Warning (1 of 3): nude or sexual images aren’t allowed." : level === "official" ? "Official warning (2 of 3): nude or sexual images aren’t allowed. Next time your account is blocked." : "Account blocked: this breaks our terms." }, { status: 403 });
  }
  const seconds = Math.min(30, Math.max(1, Math.round(Number(form?.get("seconds")) || sc.seconds || 5)));
  const row = await patchDraft(id, (row) => ({
    scenes: row.scenes.map((s) =>
      s.id !== sid ? s
      : isImg ? { ...s, stills: [url, ...s.stills].slice(0, 8), still: url }
      : { ...s, seconds, status: "klaar" as const, url, request_id: undefined, endpoint: "upload" },
    ),
  }));
  return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sid) });
}
