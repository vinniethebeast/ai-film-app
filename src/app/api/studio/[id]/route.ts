import { NextResponse } from "next/server";
import { fal, DAILY_BUDGET_USD } from "@/lib/server/admin";
import { budgetLeft, castSeriesId, editLock, keep, loadDraft, patchDraft, sceneId, seriesBible, syncPublished, type StudioMeta, type StudioScene } from "@/lib/server/studio";
import { engineOf, fitDuration, formatOf, styleOf, VOICES } from "@/lib/models";
import { MAX_STUDIO_SCENES } from "@/lib/episodes";
import { themes } from "@/lib/data";

export const maxDuration = 60;

// Ophalen + lopende animaties bijwerken (max. 3 uploads per keer).
export async function GET(req: Request, ctx: RouteContext<"/api/studio/[id]">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  let d = r.draft;
  let uploads = 0;
  for (const sc of d.scenes) {
    if (sc.status !== "bezig" || !sc.request_id || !sc.endpoint || uploads >= 3) continue;
    let done: Partial<StudioScene> | null = null;
    try {
      const st = await fal().queue.status(sc.endpoint, { requestId: sc.request_id });
      if (st.status !== "COMPLETED") continue;
      const res = await fal().queue.result(sc.endpoint, { requestId: sc.request_id });
      const url = (res.data as { video?: { url?: string } }).video?.url;
      if (!url) throw new Error("geen video");
      done = { status: "klaar", url: await keep(url, `${d.user_id}/${id}-${sc.id}-${sc.request_id.slice(0, 8)}.mp4`, "video/mp4") };
      uploads++;
    } catch (e) {
      console.error("studio poll", e);
      done = { status: "mislukt" };
    }
    // Alleen deze scène bijwerken, en alleen als er intussen niet opnieuw is geanimeerd.
    const row = await patchDraft(id, (row) => {
      const scenes = row.scenes.map((s) => (s.id === sc.id && s.request_id === sc.request_id ? { ...s, ...done } : s));
      return { scenes, ...syncPublished(row.status, scenes) };
    });
    if (row) d = { ...d, scenes: row.scenes };
  }
  // Seriebijbel: een nieuwe aflevering erft de vaste look en stemmen van de serie.
  const bible = await seriesBible(castSeriesId(d), d.id);
  const inheritLook = !d.studio.look_line && bible.look_line;
  const missingVoices = Object.keys(bible.voices ?? {}).some((k) => !d.studio.voices?.[k]);
  if ((inheritLook || missingVoices) && d.status !== "bezig") {
    const row = await patchDraft(id, (row) => ({
      studio: { ...row.studio, look_line: row.studio.look_line || bible.look_line, voices: { ...(bible.voices ?? {}), ...(row.studio.voices ?? {}) } },
    }));
    if (row) d = { ...d, studio: row.studio };
  }
  const left = await budgetLeft(d.user_id);
  return NextResponse.json({ ...d, bible, budget: { limit: DAILY_BUDGET_USD, left: Math.max(0, Number(left.toFixed(2))) } });
}

// Teksten opslaan: titel, scènes (volgorde, prompts, lengte), muziek-prompt, filmlook. Kost niets.
// Bij een gepubliceerde film zijn wijzigingen (scène weg, erbij, andere volgorde) meteen live.
export async function PATCH(req: Request, ctx: RouteContext<"/api/studio/[id]">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const locked = editLock(r.draft);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 80);
  if (typeof body.description === "string") patch.description = body.description.slice(0, 500);
  if (themes.includes(body.theme)) patch.theme = body.theme;

  let refused = "";
  try {
    await patchDraft(id, (row) => {
      const out: Record<string, unknown> = { ...patch };
      if (Array.isArray(body.scenes)) {
        // Alleen tekstvelden en volgorde overnemen; gegenereerde beelden/video's komen uit de database.
        // Ook recent verwijderde scènes, zodat "Undo" beelden en clip terugzet.
        const trash = row.studio.trash ?? [];
        const old = new Map([...trash, ...row.scenes].map((s) => [s.id, s]));
        // Nieuwe scène: het id van de browser houden (anders klopt "Make image" pas na herladen), mits geldig en uniek.
        const seen = new Set<string>();
        const scenes: StudioScene[] = body.scenes.slice(0, MAX_STUDIO_SCENES).map((s: Partial<StudioScene>) => {
          const fresh = typeof s.id === "string" && /^[a-z0-9]{6,12}$/.test(s.id) && !seen.has(s.id) ? s.id : sceneId();
          const prev: StudioScene = (s.id && !seen.has(s.id) && old.get(s.id)) || { id: fresh, image_prompt: "", prompt: "", seconds: 6, engine: "h3", stills: [], status: "leeg" };
          seen.add(prev.id);
          // Een gemaakte clip houdt zijn eigen lengte en model.
          const made = prev.status === "klaar" || prev.status === "bezig";
          return {
            ...prev,
            image_prompt: String(s.image_prompt ?? "").slice(0, 1500),
            prompt: String(s.prompt ?? "").slice(0, 1500),
            engine: made ? prev.engine : engineOf(s.engine),
            seconds: made ? prev.seconds : fitDuration(engineOf(s.engine), Number(s.seconds) || 6),
            still: s.still && prev.stills?.includes(s.still) ? s.still : prev.still,
          };
        });
        if (row.status === "klaar" && !scenes.some((s) => s.status === "klaar" && s.url)) {
          refused = "A published film needs at least one finished scene.";
          return {};
        }
        out.scenes = scenes;
        Object.assign(out, syncPublished(row.status, scenes));
        const kept = new Set(scenes.map((s) => s.id));
        const gone = [...trash, ...row.scenes].filter((s) => !kept.has(s.id) && (s.url || s.stills?.length));
        const nextTrash = [...new Map(gone.map((s) => [s.id, s])).values()].slice(-3);
        if (nextTrash.length || trash.length) out.studio = { ...row.studio, trash: nextTrash.length ? nextTrash : undefined };
      }
      if (body.studio && typeof body.studio === "object") {
        out.studio = {
          ...((out.studio as StudioMeta | undefined) ?? row.studio),
          music_prompt: String(body.studio.music_prompt ?? row.studio.music_prompt ?? "").slice(0, 500),
          look: body.studio.look === "schoon" ? "schoon" : "film",
          style: styleOf(body.studio.style ?? row.studio.style),
          format: formatOf(body.studio.format ?? row.studio.format),
          look_line: String(body.studio.look_line ?? row.studio.look_line ?? "").slice(0, 300) || undefined,
          voices: cleanVoices(body.studio.voices ?? row.studio.voices),
          storyboard_ok: typeof body.studio.storyboard_ok === "boolean" ? body.studio.storyboard_ok : row.studio.storyboard_ok,
          props: cleanProps(body.studio.props, row),
        };
      }
      return out;
    });
  } catch (e) {
    console.error("studio patch", e);
    return NextResponse.json({ error: "Saving failed. Try again." }, { status: 500 });
  }
  if (refused) return NextResponse.json({ error: refused }, { status: 400 });
  return NextResponse.json({ ok: true });
}

// Vaste objecten/locaties: alleen beelden die al in dit project staan (geen vreemde of echte foto's van buiten).
function cleanProps(v: unknown, row: { scenes: StudioScene[]; studio: StudioMeta }): StudioMeta["props"] {
  if (!Array.isArray(v)) return row.studio.props;
  const ok = new Set([...row.scenes.flatMap((s) => s.stills ?? []), ...(row.studio.props ?? []).map((p) => p.image_url)]);
  const out = v.slice(0, 4)
    .map((p: { name?: unknown; image_url?: unknown }) => ({ name: String(p?.name ?? "").trim().slice(0, 40), image_url: String(p?.image_url ?? "") }))
    .filter((p) => p.name.length >= 2 && ok.has(p.image_url));
  return out.length ? out : undefined;
}

function cleanVoices(v: unknown): Record<string, string> | undefined {
  if (!v || typeof v !== "object") return undefined;
  const ok = new Set(VOICES.map((x) => x.id));
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 8)) {
    if (typeof val === "string" && ok.has(val)) out[String(k).slice(0, 40)] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

// Concept weggooien: niet echt verwijderen (kosten blijven meetellen voor dagbudget en tegoed), alleen archiveren.
export async function DELETE(req: Request, ctx: RouteContext<"/api/studio/[id]">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  if (r.draft.status !== "concept") return NextResponse.json({ error: "Only drafts can be removed here." }, { status: 400 });
  await patchDraft(id, (row) => ({ studio: { ...row.studio, archived: true } }));
  return NextResponse.json({ ok: true });
}
