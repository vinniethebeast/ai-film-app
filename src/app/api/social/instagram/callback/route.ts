import { NextResponse, connection, type NextRequest } from "next/server";
import { checkState, connect } from "@/lib/server/instagram";
import { SITE_URL } from "@/lib/site";

// Instagram stuurt hier terug na het koppelen.
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const back = (msg: string) => NextResponse.redirect(`${SITE_URL}/groei?social=${encodeURIComponent(msg)}`);
  if (!checkState(q.get("state"))) return back("Link expired, try again.");
  const code = q.get("code");
  if (!code) return back(q.get("error_description") || "Instagram didn’t connect.");
  try {
    const name = await connect(code.replace(/#_$/, ""));
    return back(`Instagram connected${name ? ` (@${name})` : ""} ✓`);
  } catch (e) {
    return back(e instanceof Error ? e.message : "Instagram didn’t connect.");
  }
}
