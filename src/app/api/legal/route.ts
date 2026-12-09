import { NextResponse } from "next/server";
import { userFromRequest } from "@/lib/server/admin";
import { ipHash, logEvent } from "@/lib/server/legal";
import { acceptedTerms, TERMS_VERSION } from "@/lib/legal";

// Legt vast dat een gebruiker akkoord gaf met de voorwaarden: wie, wanneer, welke versie, IP-hash.
export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!acceptedTerms(user)) return NextResponse.json({ error: "Not accepted." }, { status: 400 });
  await logEvent({ type: "terms_accept", user_id: user.id, target: `terms:${TERMS_VERSION}`, anon_id: ipHash(req), path: req.headers.get("user-agent") ?? undefined });
  return NextResponse.json({ ok: true });
}
