import { loadDraft, patchDraft } from "@/lib/server/studio";
import { admin } from "@/lib/server/admin";
import { notifyNewVideo } from "@/lib/server/push";
import { NextResponse, after } from "next/server";

// Stap 5: publiceren. Alleen scènes met een klare video gaan mee, in de gekozen volgorde.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/publish">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const ready = d.scenes.filter((s) => s.status === "klaar" && s.url);
  if (!ready.length) return NextResponse.json({ error: "No scene has been animated yet." }, { status: 400 });
  if (d.scenes.some((s) => s.status === "bezig")) return NextResponse.json({ error: "Wait until all scenes are done." }, { status: 409 });
  if (d.challenge) {
    // Episode Challenge: alleen tijdens de inzendperiode en één inzending per maker.
    if (Date.now() >= Date.parse(d.challenge.submit_until)) return NextResponse.json({ error: "Submissions for this challenge are closed." }, { status: 400 });
    const { count } = await admin().from("videos").select("id", { count: "exact", head: true })
      .eq("challenge_id", d.challenge.id).eq("user_id", d.user_id).eq("status", "klaar").neq("id", d.id);
    if (count) return NextResponse.json({ error: "You already submitted an episode for this challenge." }, { status: 400 });
  }
  // Nog niet geanimeerde scènes blijven bewaard (verborgen) zodat je ze later kunt afmaken.
  await patchDraft(id, (row) => {
    const done = row.scenes.filter((s) => s.status === "klaar" && s.url);
    return {
      status: "klaar",
      video_url: done[0]?.url ?? ready[0].url,
      prompt: done.map((s) => s.prompt).join("\n\n").slice(0, 1500) || "Studio",
      scenes: row.scenes.filter((s) => s.status === "klaar" || s.image_prompt.trim() || s.prompt.trim() || s.stills.length),
    };
  });
  // Eerste keer gepubliceerd: meldingen naar volgers van de serie en de maker (na het antwoord).
  if (d.status !== "klaar" && !d.challenge) {
    after(() => notifyNewVideo({ id: d.id, title: d.title, user_id: d.user_id, series_id: d.series_id, episode: d.episode }).catch(() => 0));
  }
  return NextResponse.json({ ok: true });
}
