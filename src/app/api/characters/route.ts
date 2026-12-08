import { NextResponse } from "next/server";
import { canCreate } from "@/lib/creators";
import { admin, fal, isBanned, missingKeys, userFromRequest } from "@/lib/server/admin";
import { PORTRAIT_MODEL } from "@/lib/models";

export const maxDuration = 60;

// Maakt een personage aan voor een serie en genereert een vast portret als referentie.
export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "The generator isn't set up yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  if (!canCreate(user.id)) return NextResponse.json({ error: "Making films opens soon." }, { status: 403 });
  if (await isBanned(user.id)) return NextResponse.json({ error: "Your account is blocked." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 40);
  const look = String(body.look ?? "").trim().slice(0, 600);
  const voice = String(body.voice ?? "").trim().slice(0, 300);
  const voice_only = Boolean(body.voice_only);
  if (!name || look.length < 10) return NextResponse.json({ error: "Give a name and a look (min. 10 characters)." }, { status: 400 });

  const db = admin();
  const { data: serie } = await db.from("series").select("id").eq("id", body.series_id).eq("user_id", user.id).maybeSingle();
  if (!serie) return NextResponse.json({ error: "That series isn't yours." }, { status: 400 });
  const { count } = await db.from("characters").select("id", { count: "exact", head: true }).eq("series_id", serie.id);
  if ((count ?? 0) >= 4) return NextResponse.json({ error: "Max 4 fixed characters per series." }, { status: 400 });

  let image_url: string | null = null;
  if (!voice_only) try {
    const r = await fal().subscribe(PORTRAIT_MODEL, {
      input: {
        prompt: `Photorealistic casting photo of a real person: front facing head and shoulders, neutral relaxed expression, natural skin texture with pores and small imperfections, no makeup, no retouching, plain grey background, soft natural window light, shot on a full-frame camera with an 85mm lens, realistic, not a model, not glamorous, not CGI, no text. ${look}`,
        aspect_ratio: "3:4",
        resolution: "2K",
        num_images: 1,
        output_format: "jpeg",
      },
    });
    const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
    if (url) {
      const file = await fetch(url).then((x) => x.arrayBuffer());
      const path = `characters/${serie.id}/${crypto.randomUUID()}.jpg`;
      const up = await db.storage.from("videos").upload(path, file, { contentType: "image/jpeg" });
      image_url = up.error ? url : db.storage.from("videos").getPublicUrl(path).data.publicUrl;
    }
  } catch (e) {
    console.error("portrait", e);
  }

  const { data, error } = await db.from("characters")
    .insert({ series_id: serie.id, user_id: user.id, name, look, voice, image_url, ...(voice_only ? { voice_only } : {}) })
    .select("*").single();
  if (error) return NextResponse.json({ error: `Saving failed (${error.message}).` }, { status: 500 });
  return NextResponse.json(data);
}
