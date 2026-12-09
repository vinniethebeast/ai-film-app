import { NextResponse } from "next/server";
import { admin } from "@/lib/server/admin";

// Publiek: de laatst geposte social-delen, zodat de link-in-bio "verder kijken" kan tonen.
// Bron: events van type "posted" (target = videoId:deel:eindseconde), gelogd vanuit Groei.
export async function GET() {
  if (!process.env.SUPABASE_SECRET_KEY) return NextResponse.json({ clips: [] });
  const db = admin();
  const { data } = await db.from("events").select("target,created_at").eq("type", "posted")
    .order("created_at", { ascending: false }).limit(60);
  const seen = new Set<string>();
  const latest: { id: string; part: number; t: number }[] = [];
  for (const e of data ?? []) {
    const [id, part, t] = String(e.target ?? "").split(":");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    latest.push({ id, part: Number(part) || 1, t: Number(t) || 0 });
    if (latest.length >= 5) break;
  }
  if (!latest.length) return NextResponse.json({ clips: [] });
  const { data: vids } = await db.from("videos").select("id,title,status,hidden_at,scenes").in("id", latest.map((x) => x.id));
  const clips = latest.flatMap((x) => {
    const v = (vids ?? []).find((y) => y.id === x.id) as { id: string; title: string; status: string; hidden_at?: string | null; scenes?: { still?: string; status?: string }[] } | undefined;
    if (!v || v.status !== "klaar" || v.hidden_at) return [];
    const still = (v.scenes ?? []).find((s) => s.status === "klaar" && s.still)?.still ?? null;
    return [{ id: v.id, title: v.title, part: x.part, t: x.t, still }];
  });
  return NextResponse.json({ clips }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
