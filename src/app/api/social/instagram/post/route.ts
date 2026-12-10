import { NextResponse, connection, type NextRequest } from "next/server";
import { userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";
import { createReel, publishIfReady } from "@/lib/server/instagram";
import { logEvent } from "@/lib/server/legal";

// Beheerder: Reel klaarzetten (POST) en daarna publiceren zodra Instagram klaar is (GET ?id=).
export async function POST(req: Request) {
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (typeof b.url !== "string" || !b.url.includes("/storage/v1/object/public/videos/social/")) return NextResponse.json({ error: "Bad video." }, { status: 400 });
  try {
    return NextResponse.json({ id: await createReel(b.url, String(b.caption ?? "")) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Instagram error." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  await connection();
  const user = await userFromRequest(req);
  if (user?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Bad id." }, { status: 400 });
  try {
    const r = await publishIfReady(id);
    if (r.state === "published") await logEvent({ type: "ig_posted", user_id: user.id, target: r.mediaId, platform: "instagram" });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Instagram error." }, { status: 502 });
  }
}
