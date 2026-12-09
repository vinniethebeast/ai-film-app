import { NextResponse } from "next/server";
import { admin, isBanned, userFromRequest } from "@/lib/server/admin";
import { guard } from "@/lib/server/moderate";
import { acceptedTerms } from "@/lib/legal";
import { GENRES } from "@/lib/genres";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_SECONDS, UPLOADS_PER_DAY } from "@/lib/server/uploads";

const EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

// Stap 1 van een upload: gegevens controleren, film aanmaken (concept) en een upload-link geven.
// De browser zet het bestand zelf in de opslag (Vercel laat geen grote bestanden door).
export async function POST(req: Request) {
  if (!process.env.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "Not set up yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!acceptedTerms(user)) return NextResponse.json({ error: "Accept the terms first.", terms: true }, { status: 403 });
  if (await isBanned(user.id)) return NextResponse.json({ error: "Your account is blocked." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const title = String(b.title ?? "").trim().slice(0, 80);
  const description = String(b.description ?? "").trim().slice(0, 500);
  const tool = String(b.tool ?? "").trim().slice(0, 40);
  const theme = GENRES.some((g) => g === b.theme) ? String(b.theme) : "Experimental";
  const seconds = Math.round(Number(b.seconds) || 0);
  const ext = EXT[String(b.type)];
  if (!title) return NextResponse.json({ error: "Give your video a title." }, { status: 400 });
  if (!tool) return NextResponse.json({ error: "Which AI tool did you use?" }, { status: 400 });
  if (!ext) return NextResponse.json({ error: "Use an MP4, WebM or MOV video." }, { status: 400 });
  if (Number(b.size) > UPLOAD_MAX_BYTES) return NextResponse.json({ error: "Video too big (max 50 MB). Export at 1080p or shorter." }, { status: 400 });
  if (seconds < 3 || seconds > UPLOAD_MAX_SECONDS) return NextResponse.json({ error: "Videos can be 3 seconds to 15 minutes." }, { status: 400 });
  if (b.confirm !== true) return NextResponse.json({ error: "Confirm the checkbox first." }, { status: 400 });

  const db = admin();
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await db.from("videos").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("studio->>source", "upload").gte("created_at", since);
  if ((count ?? 0) >= UPLOADS_PER_DAY) return NextResponse.json({ error: `Max ${UPLOADS_PER_DAY} uploads a day. Come back tomorrow.` }, { status: 429 });

  const blocked = await guard(user.id, `${title}\n${description}`, "upload");
  if (blocked) return blocked;

  const { data: row, error } = await db.from("videos").insert({
    user_id: user.id, title, theme, description: description || null, prompt: "Uploaded", model: `upload:${tool}`, status: "concept",
    studio: { source: "upload", tool, seconds, ext },
  }).select("id").single();
  if (error || !row) return NextResponse.json({ error: "Could not start the upload. Try again." }, { status: 500 });
  const path = `${user.id}/uploads/${row.id}.${ext}`;
  const signed = await db.storage.from("videos").createSignedUploadUrl(path);
  if (signed.error) {
    await db.from("videos").delete().eq("id", row.id);
    return NextResponse.json({ error: "Could not start the upload. Try again." }, { status: 500 });
  }
  return NextResponse.json({ id: row.id, path, token: signed.data.token });
}
