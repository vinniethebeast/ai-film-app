import { NextResponse } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";

// Beheerder: upload-link voor een gemaakte 9:16 clip, zodat Instagram hem kan ophalen.
export async function POST(req: Request) {
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (b.type !== "video/mp4") return NextResponse.json({ error: "Instagram needs MP4. Make the video in Chrome or Safari." }, { status: 400 });
  const path = `social/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.mp4`;
  const db = admin();
  const s = await db.storage.from("videos").createSignedUploadUrl(path);
  if (s.error) return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  return NextResponse.json({ path, token: s.data.token, url: db.storage.from("videos").getPublicUrl(path).data.publicUrl });
}
