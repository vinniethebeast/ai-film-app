import { NextResponse } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { ipHash, logEvent } from "@/lib/server/legal";
import { REPORT_REASONS } from "@/lib/legal";

// Melden (notice-and-action, DSA art. 16). Iedereen mag melden, ook zonder account.
// Bij kinderen of intiem beeld gaat de film direct offline tot de beheerder heeft gekeken.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const videoId = String(body.video_id ?? "");
  const reason = REPORT_REASONS.find((r) => r.id === body.reason);
  const details = String(body.details ?? "").trim().slice(0, 150);
  const email = String(body.email ?? "").trim().slice(0, 45);
  if (!reason) return NextResponse.json({ error: "Pick a reason." }, { status: 400 });
  if (!/^[0-9a-f-]{36}$/.test(videoId)) return NextResponse.json({ error: "Film not found." }, { status: 404 });

  const db = admin();
  const { data: v } = await db.from("videos").select("id,hidden_at").eq("id", videoId).maybeSingle();
  if (!v) return NextResponse.json({ error: "Film not found." }, { status: 404 });

  const user = await userFromRequest(req).catch(() => null);
  const anon = ipHash(req);
  // Max 5 meldingen per apparaat per uur tegen spam.
  const { count } = await db.from("events").select("id", { count: "exact", head: true })
    .eq("type", "report").eq("anon_id", anon).gte("created_at", new Date(Date.now() - 3600e3).toISOString());
  if ((count ?? 0) >= 5) return NextResponse.json({ error: "Too many reports. Try again later or email us." }, { status: 429 });

  await logEvent({ type: "report", user_id: user?.id ?? null, target: `vid:${videoId}`, ref: reason.id, anon_id: anon, path: [details, email && `contact: ${email}`].filter(Boolean).join(" · ") });

  let hidden = false;
  if (reason.auto && !v.hidden_at) {
    const { error } = await db.from("videos").update({ hidden_at: new Date().toISOString() }).eq("id", videoId);
    hidden = !error;
  }
  return NextResponse.json({ ok: true, hidden });
}
