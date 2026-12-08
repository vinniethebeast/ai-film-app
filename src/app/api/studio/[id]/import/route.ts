import { NextResponse } from "next/server";
import { admin } from "@/lib/server/admin";
import { editLock, loadDraft, normScene, patchDraft, sceneId, syncPublished, type StudioScene } from "@/lib/server/studio";
import { MAX_STUDIO_SCENES } from "@/lib/episodes";

// Scènes (snippets) uit een andere eigen film toevoegen, bv. teasers samenvoegen tot een aflevering. Kost niets.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/import">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const from = String(body.from_video_id ?? "");
  if (!from || from === id) return NextResponse.json({ error: "Pick another film." }, { status: 400 });
  const { data: src } = await admin().from("videos").select("*").eq("id", from).eq("user_id", d.user_id).maybeSingle();
  if (!src) return NextResponse.json({ error: "Film not found." }, { status: 404 });

  const list: StudioScene[] = (Array.isArray(src.scenes) && src.scenes.length ? src.scenes : src.video_url ? [{ seconds: 8, status: "klaar", url: src.video_url, prompt: src.prompt }] : [])
    .map((s: Record<string, unknown>) => normScene(s));
  // scene_idx = welke klare scènes (op volgorde), leeg = allemaal.
  const pick = Array.isArray(body.scene_idx) && body.scene_idx.length ? new Set(body.scene_idx.map(Number)) : null;
  const add = list
    .filter((s) => s.status === "klaar" && s.url)
    .filter((_, i) => !pick || pick.has(i))
    .map((s) => ({ ...s, id: sceneId(), request_id: undefined, endpoint: undefined }));
  if (!add.length) return NextResponse.json({ error: "That film has no finished scenes to add." }, { status: 400 });

  const row = await patchDraft(id, (row) => {
    // Een nieuw, nog leeg project: de lege startscène vervangen.
    const blank = row.scenes.length === 1 && row.scenes[0].status === "leeg" && !row.scenes[0].image_prompt.trim() && !row.scenes[0].prompt.trim() && !row.scenes[0].stills.length;
    const scenes = [...(blank ? [] : row.scenes), ...add].slice(0, MAX_STUDIO_SCENES);
    return { scenes, ...syncPublished(row.status, scenes) };
  });
  return NextResponse.json({ added: add.length, scenes: row?.scenes ?? [] });
}
