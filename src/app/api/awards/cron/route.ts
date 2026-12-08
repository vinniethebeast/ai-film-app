import { NextResponse, connection } from "next/server";
import { autoAward } from "@/lib/server/awards";
import { closeChallenges } from "@/lib/server/challenge";

// Dagelijks (Vercel Cron, 00:05 UTC): eerst afgelopen Episode Challenges sluiten (winnaar = Series of the Month),
// daarna prijzen toekennen voor afgesloten periodes zonder winnaar.
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const challenges = await closeChallenges().catch((e) => [`challenge error: ${e}`]);
  const awards = await autoAward();
  return NextResponse.json({ done: [...challenges, ...awards] });
}
