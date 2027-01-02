import { NextResponse, after } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { imagesSexual, issueStrike } from "@/lib/server/moderate";
import { notifyNewVideo } from "@/lib/server/push";
import { ADMIN_ID } from "@/lib/creators";
import { TRUSTED_AFTER, UPLOAD_MAX_BYTES, approvedUploads } from "@/lib/server/uploads";

// Stap 2: bestand staat in de opslag. Beeldcheck op 3 stills uit de video, dan online of naar de beheerder.
export async function POST(req: Request, ctx: RouteContext<"/api/upload/[id]">) {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const db = admin();
  const { data: v } = await db.from("videos").select("id,user_id,title,status,studio,series_id,episode").eq("id", id).maybeSingle();
  if (!v || v.user_id !== user.id || v.status !== "concept" || v.studio?.source !== "upload") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const st = v.studio as { tool: string; seconds: number; ext: string };
  const path = `${user.id}/uploads/${id}.${st.ext}`;
  const url = db.storage.from("videos").getPublicUrl(path).data.publicUrl;
  const head = await fetch(url, { method: "HEAD" }).catch(() => null);
  if (!head?.ok) return NextResponse.json({ error: "The video didn’t arrive. Try again." }, { status: 400 });
  // De browser gaf de grootte zelf op: hier echt controleren (de upload-link heeft geen limiet).
  const bytes = Number(head.headers.get("content-length") || 0);
  if (bytes > UPLOAD_MAX_BYTES * 1.02) {
    await db.storage.from("videos").remove([path]);
    await db.from("videos").delete().eq("id", id);
    return NextResponse.json({ error: "Video too big (max 50 MB). Export at 1080p or shorter." }, { status: 400 });
  }

  // Stills (JPEG data-URL's) uit de browser opslaan.
  const b = await req.json().catch(() => ({}));
  const shots = (Array.isArray(b.stills) ? b.stills : []).slice(0, 3).filter((s: unknown) => typeof s === "string" && s.startsWith("data:image/jpeg;base64,") && s.length < 600_000);
  if (!shots.length) return NextResponse.json({ error: "Could not read the video. Try another file." }, { status: 400 });
  const stills: string[] = [];
  for (let i = 0; i < shots.length; i++) {
    const p = `${user.id}/uploads/${id}-still${i}.jpg`;
    const up = await db.storage.from("videos").upload(p, Buffer.from(shots[i].split(",")[1], "base64"), { contentType: "image/jpeg", upsert: true });
    if (!up.error) stills.push(db.storage.from("videos").getPublicUrl(p).data.publicUrl);
  }
  if (!stills.length) return NextResponse.json({ error: "Saving failed. Try again." }, { status: 502 });

  const sexual = await imagesSexual(stills);
  if (sexual === null) return NextResponse.json({ error: "We couldn’t check this video. Try again in a minute." }, { status: 502 });
  if (sexual) {
    await db.storage.from("videos").remove([path, ...stills.map((_, i) => `${user.id}/uploads/${id}-still${i}.jpg`)]);
    await db.from("videos").delete().eq("id", id);
    const level = await issueStrike(user.id, "uploaded a sexual or nude video", "upload");
    return NextResponse.json({ error: level === "warning" ? "Warning (1 of 3): nude or sexual videos aren’t allowed." : level === "official" ? "Official warning (2 of 3): nude or sexual videos aren’t allowed. Next time your account is blocked." : "Account blocked: this breaks our terms." }, { status: 403 });
  }

  const trusted = user.id === ADMIN_ID || (await approvedUploads(user.id)) >= TRUSTED_AFTER;
  await db.from("videos").update({
    status: "klaar",
    video_url: url,
    hidden_at: trusted ? null : new Date().toISOString(),
    scenes: [{ id: "up1", prompt: "", seconds: st.seconds, status: "klaar", url, still: stills[0] }],
    studio: { ...v.studio, review: trusted ? "ok" : "pending", stills },
  }).eq("id", id);
  if (trusted) after(() => notifyNewVideo({ id, title: v.title, user_id: user.id, series_id: null, episode: null }).catch(() => 0));
  return NextResponse.json({ ok: true, published: trusted });
}

// Upload afgebroken (knop "Cancel upload" of mislukt): half bestand en concept opruimen, telt dan niet mee.
export async function DELETE(req: Request, ctx: RouteContext<"/api/upload/[id]">) {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const db = admin();
  const { data: v } = await db.from("videos").select("id,user_id,status,studio").eq("id", id).maybeSingle();
  if (!v || v.user_id !== user.id || v.status !== "concept" || v.studio?.source !== "upload") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const ext = String((v.studio as { ext?: string }).ext ?? "mp4");
  await db.storage.from("videos").remove([`${user.id}/uploads/${id}.${ext}`]).catch(() => {});
  await db.from("videos").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
