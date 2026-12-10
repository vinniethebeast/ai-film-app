import { NextResponse } from "next/server";
import { charge } from "@/lib/pricing";
import { guard, imagesSexual, issueStrike, saveEvidence } from "@/lib/server/moderate";
import { fal } from "@/lib/server/admin";
import { budgetLeft, editLock, keep, loadDraft, patchDraft, draftCast, isPhotoFace, realFaces, withCost } from "@/lib/server/studio";
import { castIn, nameRe } from "@/lib/server/cast";
import { formatOf, STILL_MODEL_EDIT, STILL_MODEL_T2I, STILL_PRICE, STYLES, styleOf } from "@/lib/models";

export const maxDuration = 120;

// Stap 1: 1-4 stills voor een scène, met de portretten van je personages als referentie.
export async function POST(req: Request, ctx: RouteContext<"/api/studio/[id]/still">) {
  const { id } = await ctx.params;
  const r = await loadDraft(req, id);
  if ("error" in r) return r.error;
  const d = r.draft;
  const locked = editLock(d);
  if (locked) return locked;
  const body = await req.json().catch(() => ({}));
  const i = d.scenes.findIndex((s) => s.id === body.scene_id);
  if (i < 0) return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  const imagePrompt = String(body.image_prompt ?? d.scenes[i].image_prompt ?? "").trim().slice(0, 1500);
  if (imagePrompt.length < 10) return NextResponse.json({ error: "Describe the image (min. 10 characters)." }, { status: 400 });

  const n = Math.min(4, Math.max(1, Math.round(Number(body.n)) || 1)); // 1-4 varianten (zoals Midjourney), maker kiest de beste
  const cost = charge(d.user_id, n * STILL_PRICE);
  if ((await budgetLeft(d.user_id)) < cost) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  const cast = await draftCast(d);
  const bad = await guard(d.user_id, imagePrompt, "image", realFaces(cast));
  if (bad) return bad;
  const style = styleOf(d.studio.style);
  const { onScreen } = castIn(imagePrompt, cast);
  const refs = onScreen.filter((c) => c.image_url).slice(0, 4);
  const who = refs.map((c, k) => `image ${k + 1} is ${c.name}`).join(", ");
  // Vaste objecten/locaties (bv. steeds hetzelfde schip): genoemd in de beschrijving → hun beeld gaat mee als referentie.
  const props = (d.studio.props ?? []).filter((p) => nameRe(p.name).test(imagePrompt)).slice(0, Math.max(0, 4 - refs.length));
  const what = props.map((p, k) => `image ${refs.length + k + 1} is ${p.name}`).join(", ");
  const urls = [...refs.map((c) => c.image_url!), ...props.map((p) => p.image_url)];
  const prompt = [
    refs.length
      ? style === "realistic" || style === "noir"
        ? `Use the exact same people from the reference images (${who}), same face, hair and clothing.`
        : `The characters are the people from the reference images (${who}): keep their recognisable features, hair and clothing, but draw them fully in the art style below.`
      : "",
    props.length
      ? `Keep the exact same design, shape, proportions, materials and colours of ${props.map((p) => p.name).join(" and ")} as in the reference images (${what}); only the camera angle, distance, framing and lighting change.`
      : "",
    imagePrompt,
    d.studio.look_line && !imagePrompt.includes(d.studio.look_line) ? d.studio.look_line : "",
    STYLES[style].still,
  ].filter(Boolean).join(" ");

  try {
    const aspect_ratio = formatOf(d.studio.format);
    const res = urls.length
      ? await fal().subscribe(STILL_MODEL_EDIT, { input: { prompt, image_urls: urls, num_images: n, aspect_ratio, resolution: "2K", output_format: "jpeg" } as never })
      : await fal().subscribe(STILL_MODEL_T2I, { input: { prompt, num_images: n, aspect_ratio, resolution: "2K", output_format: "jpeg" } as never });
    const imgs = ((res.data as { images?: { url: string }[] }).images ?? []).map((x) => x.url);
    if (!imgs.length) throw new Error("geen beelden");
    // Echt gezicht (geüploade foto) in beeld: het beeld zelf ook controleren. Seksueel = harde grens, direct blokkeren.
    const photoRefs = refs.filter((c) => isPhotoFace(c.image_url));
    // Een vast object komt uit een eerder beeld van dit project; als daar een echt gezicht in kan staan, ook controleren.
    const verdict = photoRefs.length || (props.length && realFaces(cast).length) ? await imagesSexual(imgs) : false;
    if (verdict === null) return NextResponse.json({ error: "We couldn’t check this image. Try again." }, { status: 502 });
    if (verdict) {
      await saveEvidence(d.user_id, { source: "image-output", prompt, film: id, faces: photoRefs.map((c) => ({ name: c.name, photo: c.image_url })) }, imgs);
      await issueStrike(d.user_id, `sexual image with a real face: ${imagePrompt.slice(0, 140)}`, "image-output", true);
      return NextResponse.json({ error: "Account blocked: a real person’s face can never be used in a sexual or nude image (terms, section 4). Think this is a mistake? Email us." }, { status: 403 });
    }
    const kept = await Promise.all(imgs.map((u, k) => keep(u, `${d.user_id}/${id}/${d.scenes[i].id}-${Date.now()}-${k}.jpg`, "image/jpeg")));
    const sid = d.scenes[i].id;
    const row = await patchDraft(id, (row) => ({
      scenes: row.scenes.map((s) => (s.id === sid ? { ...s, image_prompt: imagePrompt, stills: [...kept, ...s.stills].slice(0, 12), still: s.still ?? kept[0] } : s)),
      ...withCost(row, cost),
    }));
    return NextResponse.json({ scene: row?.scenes.find((s) => s.id === sid) });
  } catch (e) {
    console.error("still", e);
    return NextResponse.json({ error: "Making images failed. Try a different description." }, { status: 502 });
  }
}
