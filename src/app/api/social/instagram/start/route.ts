import { NextResponse } from "next/server";
import { userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";
import { authorizeUrl, igConfigured } from "@/lib/server/instagram";

// Beheerder: link om @seedreel.ai te koppelen.
export async function POST(req: Request) {
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  if (!igConfigured()) return NextResponse.json({ error: "Add IG_APP_ID and IG_APP_SECRET in Vercel first." }, { status: 503 });
  return NextResponse.json({ url: authorizeUrl() });
}
