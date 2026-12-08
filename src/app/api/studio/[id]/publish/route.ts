import { NextResponse } from "next/server";
import { loadDraft, saveDraft } from "@/lib/server/studio";

// Stap 5: publiceren. Alleen scènes met een klare video gaan mee, in de gekozen volgorde.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/publish">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const ready = d.scenes.filter((s) => s.status === "klaar" && s.url);
  if (!ready.length) return NextResponse.json({ error: "Er is nog geen enkele scène geanimeerd." }, { status: 400 });
  if (d.scenes.some((s) => s.status === "bezig")) return NextResponse.json({ error: "Wacht tot alle scènes klaar zijn." }, { status: 409 });
  await saveDraft(id, {
    status: "klaar",
    video_url: ready[0].url,
    prompt: ready.map((s) => s.prompt).join("\n\n").slice(0, 1500) || "Studio",
    scenes: ready,
  });
  return NextResponse.json({ ok: true });
}
