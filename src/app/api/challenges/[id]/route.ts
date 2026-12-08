import { NextResponse } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { challengeEntries, getChallenge, setWinner } from "@/lib/server/challenge";
import { ADMIN_ID } from "@/lib/creators";
import { phaseOf } from "@/lib/challenge";

// Beheerder: veto (inzending uitsluiten), winnaar kiezen, briefing aanpassen of een lege challenge verwijderen.
export async function POST(req: Request, ctx: RouteContext<"/api/challenges/[id]">) {
  const user = await userFromRequest(req);
  if (user?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { id } = await ctx.params;
  const c = await getChallenge(id);
  if (!c) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const db = admin();
  const videoId = String(b.video_id ?? "");

  switch (b.action) {
    case "veto":
    case "unveto": {
      const set = new Set(c.vetoed ?? []);
      if (b.action === "veto") set.add(videoId);
      else set.delete(videoId);
      if (b.action === "veto" && c.winner_video_id === videoId) return NextResponse.json({ error: "Pick another winner first." }, { status: 400 });
      await db.from("challenges").update({ vetoed: [...set] }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    case "pick": {
      if ((c.vetoed ?? []).includes(videoId)) return NextResponse.json({ error: "This entry is vetoed." }, { status: 400 });
      const phase = phaseOf(c, Date.now());
      if (phase === "upcoming" || phase === "submit") return NextResponse.json({ error: "You can pick the winner once voting has started." }, { status: 400 });
      const r = await setWinner(c, videoId, "admin");
      if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
      // Jouw keuze is definitief: de challenge sluit direct.
      if (!c.closed_at) await db.from("challenges").update({ closed_at: new Date().toISOString() }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    case "brief": {
      const brief = String(b.brief ?? "").trim().slice(0, 1500);
      if (brief.length < 10) return NextResponse.json({ error: "Write a brief of at least 10 characters." }, { status: 400 });
      await db.from("challenges").update({ brief }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    case "delete": {
      if ((await challengeEntries(c)).length) return NextResponse.json({ error: "This challenge already has entries." }, { status: 400 });
      await db.from("challenges").delete().eq("id", id);
      return NextResponse.json({ ok: true });
    }
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
