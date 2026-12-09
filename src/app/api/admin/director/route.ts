import { NextResponse } from "next/server";
import { ADMIN_ID } from "@/lib/creators";
import { userFromRequest } from "@/lib/server/admin";
import { DEFAULT_DIRECTOR_RULES, directorRules, saveDirectorRules } from "@/lib/server/director-rules";

// Beheerder past de huisregels van de regie-assistent aan (in /groei).
async function isAdmin(req: Request) {
  const u = await userFromRequest(req);
  return u?.id === ADMIN_ID;
}

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const rules = await directorRules();
  return NextResponse.json({ rules, default: DEFAULT_DIRECTOR_RULES, custom: rules !== DEFAULT_DIRECTOR_RULES });
}

export async function PUT(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const rules = body.reset ? null : String(body.rules ?? "").trim().slice(0, 30000);
  if (rules !== null && rules.length < 50) return NextResponse.json({ error: "Too short." }, { status: 400 });
  const err = await saveDirectorRules(rules === DEFAULT_DIRECTOR_RULES ? null : rules);
  if (err) return NextResponse.json({ error: `Saving failed (${err}).` }, { status: 500 });
  return NextResponse.json({ ok: true });
}
