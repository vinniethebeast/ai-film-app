import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { canCreate } from "@/lib/creators";
import { admin, fal, isBanned, missingKeys, userFromRequest } from "@/lib/server/admin";
import { budgetLeft, patchDraft, withCost, type StudioMeta } from "@/lib/server/studio";
import { PHOTO_CHECK_MODELS, PORTRAIT_MODEL, PORTRAIT_PRICE, STILL_MODEL_EDIT } from "@/lib/models";
import { charge } from "@/lib/pricing";
import { ipHash, logEvent, termsGate } from "@/lib/server/legal";
import { guard } from "@/lib/server/moderate";
import { TERMS_VERSION } from "@/lib/legal";

export const maxDuration = 120;

type Cast = NonNullable<StudioMeta["cast"]>;
const BAD = new Set(["minor", "public_figure", "explicit", "no_face", "multiple"]);

// Vaste personages: voor een serie (tabel characters) of voor één losse film (studio.cast van het project).
// Het portret wordt gemaakt uit een beschrijving, of uit een eigen foto (met toestemming en foto-check).
async function owner(userId: string, seriesId: unknown, draftId: unknown) {
  const db = admin();
  if (seriesId) {
    const { data } = await db.from("series").select("id").eq("id", seriesId).eq("user_id", userId).maybeSingle();
    if (!data) return null;
    const { count } = await db.from("characters").select("id", { count: "exact", head: true }).eq("series_id", data.id);
    return { series: data.id as string, draft: draftId ? String(draftId) : null, count: count ?? 0, cast: [] as Cast };
  }
  if (!draftId) return null;
  const { data } = await db.from("videos").select("id,studio").eq("id", draftId).eq("user_id", userId).maybeSingle();
  if (!data) return null;
  const cast = ((data.studio ?? {}) as StudioMeta).cast ?? [];
  return { series: null, draft: data.id as string, count: cast.length, cast };
}

// Foto-check: is er één echt gezicht, geen kind, geen bekend persoon, niets expliciets? Geeft ook een korte beschrijving.
async function checkPhoto(url: string) {
  for (const model of PHOTO_CHECK_MODELS) {
    try {
      const r = await fal().subscribe("openrouter/router/vision", {
        input: {
          model, image_urls: [url], temperature: 0, max_tokens: 400,
          system_prompt: "You check photos uploaded to make a fictional film character. Be strict about minors and public figures.",
          prompt: 'Look at this photo. Return ONLY JSON: {"verdict":"ok"|"minor"|"public_figure"|"explicit"|"no_face"|"multiple","look":"English description for a film casting sheet: apparent age range, gender presentation, build, face shape, skin tone, hair (colour, length, style), facial hair, eyes, distinctive features, clothing; max 60 words; no name"}. Use "minor" if the person could be under 18, "public_figure" if they look like a celebrity, politician or other famous person, "multiple" if more than one face is clearly visible, "no_face" if no clear human face (a drawing or a pet is fine: then "ok").',
        } as never,
      });
      const data = r.data as { output?: string; usage?: { cost?: number } };
      const t = data.output ?? "";
      const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) as { verdict?: string; look?: string };
      if (j.verdict) return { verdict: j.verdict, look: String(j.look ?? "").slice(0, 600), cost: Number(data.usage?.cost) || 0.005 };
    } catch (e) {
      console.error("photo check", model, e);
    }
  }
  return null;
}

const REASON: Record<string, string> = {
  minor: "This looks like someone under 18. Children can’t be used as characters.",
  public_figure: "This looks like a famous person. Use a photo of yourself or someone who agreed.",
  explicit: "This photo can’t be used.",
  no_face: "We can’t see a clear face. Use a sharp photo of one face, looking at the camera.",
  multiple: "There’s more than one person in the photo. Use a photo with just one face.",
};

export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "The generator isn't set up yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!canCreate(user.id)) return NextResponse.json({ error: "Making films opens soon." }, { status: 403 });
  if (await isBanned(user.id)) return NextResponse.json({ error: "Your account is blocked." }, { status: 403 });
  const terms = termsGate(user);
  if (terms) return terms;

  const isForm = (req.headers.get("content-type") ?? "").includes("multipart/form-data");
  const form = isForm ? await req.formData().catch(() => null) : null;
  const body: Record<string, unknown> = form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) : await req.json().catch(() => ({}));
  const photo = form?.get("photo");
  const hasPhoto = photo instanceof Blob && photo.size > 0;

  const name = String(body.name ?? "").trim().slice(0, 40);
  let look = String(body.look ?? "").trim().slice(0, 600);
  const voice = String(body.voice ?? "").trim().slice(0, 300);
  const voice_only = body.voice_only === true || body.voice_only === "1";
  if (!name) return NextResponse.json({ error: "Give your character a name." }, { status: 400 });
  if (!hasPhoto && look.length < 10) return NextResponse.json({ error: "Describe the look (min. 10 characters)." }, { status: 400 });
  if (hasPhoto && body.consent !== "1") return NextResponse.json({ error: "Tick the box to confirm you may use this face." }, { status: 400 });

  const bad = await guard(user.id, `${name}: ${look}`, "character", hasPhoto ? [name] : []);
  if (bad) return bad;

  const o = await owner(user.id, body.series_id, body.draft_id);
  if (!o) return NextResponse.json({ error: "That project isn't yours." }, { status: 400 });
  if (o.count >= 4) return NextResponse.json({ error: "Max 4 fixed characters." }, { status: 400 });
  if (o.cast.some((c) => c.name.toLowerCase() === name.toLowerCase())) return NextResponse.json({ error: "You already have a character with that name." }, { status: 400 });

  const price = voice_only ? 0 : charge(user.id, PORTRAIT_PRICE);
  if (price && o.draft && (await budgetLeft(user.id)) < price) return NextResponse.json({ error: "Your daily budget is used up." }, { status: 429 });

  const db = admin();
  const folder = `characters/${o.series ?? `film-${o.draft}`}`;
  let image_url: string | null = null;
  let cost = 0;
  let photoHash = "";

  if (hasPhoto && !voice_only) {
    if (!/^image\/(jpeg|png|webp)$/.test(photo.type)) return NextResponse.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 400 });
    if (photo.size > 4_000_000) return NextResponse.json({ error: "Photo too big (max 4 MB)." }, { status: 400 });
    const buf = await photo.arrayBuffer();
    photoHash = createHash("sha256").update(Buffer.from(buf)).digest("hex").slice(0, 40);
    const srcPath = `${folder}/${crypto.randomUUID()}-photo.jpg`;
    const up = await db.storage.from("videos").upload(srcPath, buf, { contentType: photo.type });
    if (up.error) return NextResponse.json({ error: "Upload failed. Try again." }, { status: 502 });
    const src = db.storage.from("videos").getPublicUrl(srcPath).data.publicUrl;
    const check = await checkPhoto(src);
    if (!check || check.verdict !== "ok") {
      await db.storage.from("videos").remove([srcPath]);
      const why = check && BAD.has(check.verdict) ? REASON[check.verdict] : "We couldn’t check this photo. Try again or use another photo.";
      return NextResponse.json({ error: why }, { status: 400 });
    }
    cost += check.cost;
    if (look.length < 10) look = check.look;
    // Nette castingfoto met hetzelfde gezicht: werkt het best als referentie in elke scène.
    try {
      const r = await fal().subscribe(STILL_MODEL_EDIT, {
        input: {
          prompt: `Turn this into a casting reference photo of the SAME person: keep the face, facial features, skin, age, hair and identity exactly identical. Front facing head and shoulders, neutral relaxed expression, plain grey background, soft natural window light, sharp focus, realistic photo, no text.${look ? ` ${look}` : ""}`,
          image_urls: [src], num_images: 1, aspect_ratio: "3:4", resolution: "2K", output_format: "jpeg",
        } as never,
      });
      const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
      cost += PORTRAIT_PRICE - 0.01;
      if (url) {
        const path = `${folder}/${crypto.randomUUID()}-face.jpg`;
        const file = await fetch(url).then((x) => x.arrayBuffer());
        const up2 = await db.storage.from("videos").upload(path, file, { contentType: "image/jpeg" });
        image_url = up2.error ? url : db.storage.from("videos").getPublicUrl(path).data.publicUrl;
      }
    } catch (e) {
      console.error("portrait from photo", e);
    }
    if (!image_url) image_url = src; // dan de foto zelf als referentie
  } else if (!voice_only) {
    try {
      const r = await fal().subscribe(PORTRAIT_MODEL, {
        input: {
          prompt: `Photorealistic casting photo of a real person: front facing head and shoulders, neutral relaxed expression, natural skin texture with pores and small imperfections, no makeup, no retouching, plain grey background, soft natural window light, shot on a full-frame camera with an 85mm lens, realistic, not a model, not glamorous, not CGI, no text. ${look}`,
          aspect_ratio: "3:4", resolution: "2K", num_images: 1, output_format: "jpeg",
        },
      });
      const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
      cost += PORTRAIT_PRICE;
      if (url) {
        const file = await fetch(url).then((x) => x.arrayBuffer());
        const path = `${folder}/${crypto.randomUUID()}.jpg`;
        const up = await db.storage.from("videos").upload(path, file, { contentType: "image/jpeg" });
        image_url = up.error ? url : db.storage.from("videos").getPublicUrl(path).data.publicUrl;
      }
    } catch (e) {
      console.error("portrait", e);
    }
  }

  const billed = cost ? charge(user.id, cost) : 0;
  if (o.series) {
    const { data, error } = await db.from("characters")
      .insert({ series_id: o.series, user_id: user.id, name, look, voice, image_url, ...(voice_only ? { voice_only } : {}) })
      .select("*").single();
    if (error) return NextResponse.json({ error: `Saving failed (${error.message}).` }, { status: 500 });
    if (o.draft && billed) await patchDraft(o.draft, (row) => withCost(row, billed)).catch(() => null);
    if (hasPhoto) await logEvent({ type: "face_consent", user_id: user.id, target: `char:${data.id}`, anon_id: ipHash(req), platform: `terms ${TERMS_VERSION}`, ref: photoHash, path: `${name} · ${image_url ?? ""}` });
    return NextResponse.json({ ...data, cost: billed });
  }

  const ch = { id: crypto.randomUUID(), name, look, voice: voice || null, image_url, voice_only, ...(hasPhoto ? { from_photo: true, consent_at: new Date().toISOString() } : {}) };
  if (hasPhoto) await logEvent({ type: "face_consent", user_id: user.id, target: `film:${o.draft}:${ch.id}`.slice(0, 80), anon_id: ipHash(req), platform: `terms ${TERMS_VERSION}`, ref: photoHash, path: `${name} · ${image_url ?? ""}` });
  const row = await patchDraft(o.draft!, (row) => {
    const c = billed ? withCost(row, billed) : { studio: row.studio };
    return { ...c, studio: { ...c.studio, cast: [...(row.studio.cast ?? []), ch].slice(0, 4) } };
  });
  return NextResponse.json({ ...ch, cast: row?.studio.cast, cost: billed });
}

// Eigen personage van een losse film aanpassen (alleen "voice only") of verwijderen.
export async function PATCH(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const o = await owner(user.id, null, body.draft_id);
  if (!o) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const row = await patchDraft(o.draft!, (row) => ({
    studio: {
      ...row.studio,
      cast: (row.studio.cast ?? [])
        .filter((c) => !(body.remove && (c as { id?: string }).id === body.id))
        .map((c) => ((c as { id?: string }).id === body.id && typeof body.voice_only === "boolean" ? { ...c, voice_only: body.voice_only } : c)),
    },
  }));
  return NextResponse.json({ cast: row?.studio.cast ?? [] });
}
