import { NextResponse, after, connection } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";
import { notifyNewVideo } from "@/lib/server/push";

// Beheerder: uploads van nieuwe makers bekijken en goedkeuren of afwijzen.
export async function GET(req: Request) {
  await connection();
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { data } = await admin().from("videos").select("id,title,description,theme,model,video_url,created_at,studio,profiles(handle,name)")
    .eq("studio->>source", "upload").eq("studio->>review", "pending").order("created_at", { ascending: true }).limit(50);
  return NextResponse.json({ uploads: data ?? [] });
}

export async function POST(req: Request) {
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const db = admin();
  const { data: v } = await db.from("videos").select("id,title,user_id,studio").eq("id", String(b.id)).maybeSingle();
  if (!v) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const ok = b.ok === true;
  await db.from("videos").update({ hidden_at: ok ? null : new Date().toISOString(), studio: { ...v.studio, review: ok ? "ok" : "rejected" } }).eq("id", v.id);
  if (ok) after(() => notifyNewVideo({ id: v.id, title: v.title, user_id: v.user_id, series_id: null, episode: null }).catch(() => 0));
  return NextResponse.json({ ok: true });
}
