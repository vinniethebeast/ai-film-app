import { NextResponse, connection } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";
import { igConfigured } from "@/lib/server/instagram";

// Beheerder: welke accounts zijn gekoppeld (zonder sleutels).
export async function GET(req: Request) {
  await connection();
  if ((await userFromRequest(req))?.id !== ADMIN_ID) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { data, error } = await admin().from("social_accounts").select("platform,username,expires_at");
  return NextResponse.json({ instagram: { configured: igConfigured(), account: (data ?? []).find((x) => x.platform === "instagram") ?? null }, sql: !error });
}
