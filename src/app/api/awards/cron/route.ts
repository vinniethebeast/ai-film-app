import { NextResponse } from "next/server";
import { autoAward } from "@/lib/server/awards";

// Dagelijks (Vercel Cron, 00:05 UTC): prijzen toekennen voor afgesloten periodes zonder winnaar.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const done = await autoAward();
  return NextResponse.json({ done });
}
