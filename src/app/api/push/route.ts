import { NextResponse } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";

// Melding aan/uit voor een serie (of alleen voor gevolgde makers als er geen serie is).
type Body = { sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; seriesId?: string | null; off?: boolean };
const uuid = (s?: string | null) => (s && /^[0-9a-f-]{36}$/i.test(s) ? s : null);

export async function POST(req: Request) {
  if (!process.env.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const endpoint = b.sub?.endpoint;
  if (!endpoint || !/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !b.sub?.keys?.p256dh || !b.sub.keys.auth)
    return NextResponse.json({ error: "Bad subscription." }, { status: 400 });
  const user = await userFromRequest(req).catch(() => null);
  const seriesId = uuid(b.seriesId);
  const db = admin();
  const { data: cur } = await db.from("push_subs").select("series_ids,user_id").eq("endpoint", endpoint).maybeSingle();
  let ids: string[] = cur?.series_ids ?? [];
  if (seriesId) ids = b.off ? ids.filter((x) => x !== seriesId) : Array.from(new Set([...ids, seriesId])).slice(-200);
  const { error } = await db.from("push_subs").upsert({
    endpoint,
    p256dh: b.sub.keys.p256dh.slice(0, 200),
    auth: b.sub.keys.auth.slice(0, 100),
    user_id: user?.id ?? cur?.user_id ?? null,
    series_ids: ids,
  });
  if (error) return NextResponse.json({ error: "Run supabase/16_push.sql first." }, { status: 500 });
  return NextResponse.json({ ok: true, series: ids });
}
