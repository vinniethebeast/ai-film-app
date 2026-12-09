import { NextResponse } from "next/server";
import { charge } from "@/lib/pricing";
import { guard } from "@/lib/server/moderate";
import { fal } from "@/lib/server/admin";
import { budgetLeft, editLock, loadDraft, patchDraft, draftCast, realFaces, withCost } from "@/lib/server/studio";
import { castIn, STYLE, voiceLine } from "@/lib/server/cast";
import { animateInput, ENGINES, engineOf, fitDuration, MOTION_GUIDE, STYLES, styleOf } from "@/lib/models";

// Stap 2: de gekozen still laten bewegen (met geluid en dialoog).
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/animate">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const i = d.scenes.findIndex((s) => s.id === body.scene_id);
  if (i < 0) return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  const sc = d.scenes[i];
  const still = typeof body.still === "string" && sc.stills.includes(body.still) ? body.still : sc.still;
  if (!still) return NextResponse.json({ error: "Pick an image first." }, { status: 400 });
  const prompt = String(body.prompt ?? sc.prompt ?? "").trim().slice(0, 1500);
  if (prompt.length < 5) return NextResponse.json({ error: "Describe what moves or is said." }, { status: 400 });
  const engine = engineOf(body.engine ?? sc.engine);
  const E = ENGINES[engine];
  const seconds = fitDuration(engine, Number(body.seconds) || sc.seconds || 6);
  if (sc.status === "bezig") return NextResponse.json({ error: "This scene is already being made." }, { status: 409 });

  const cost = charge(d.user_id, seconds * E.perSec);
  if ((await budgetLeft(d.user_id)) < cost) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  const cast = await draftCast(d);
  const bad = await guard(d.user_id, prompt, "animate", realFaces(cast));
  if (bad) return bad;
  const { mentioned } = castIn(prompt, cast);
  const look = STYLES[styleOf(d.studio.style)];
  // Deze modellen hebben geen negatieve prompt; de belangrijkste "niet doen" staat in MOTION_GUIDE.
  const full = [prompt, voiceLine(mentioned), look.motion, STYLE, MOTION_GUIDE].filter(Boolean).join("\n\n");
  try {
    const input = animateInput(engine, still, full, seconds);
    const job = await fal().queue.submit(E.endpoint, { input: input as never });
    const row = await patchDraft(id, (row) => ({
      scenes: row.scenes.map((s) => (s.id === sc.id ? { ...s, prompt, seconds, engine, still, status: "bezig" as const, request_id: job.request_id, endpoint: E.endpoint, url: undefined } : s)),
      ...withCost(row, cost),
    }));
    return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sc.id) });
  } catch (e) {
    console.error("animate", e);
    return NextResponse.json({ error: "Animation couldn't start. Try again later." }, { status: 502 });
  }
}
