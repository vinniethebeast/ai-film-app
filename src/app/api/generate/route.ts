import { NextResponse } from "next/server";
import { admin, fal, missingKeys, userFromRequest, MODEL_ID, MODEL_NAME, DAILY_LIMIT } from "@/lib/server/admin";
import { themes } from "@/lib/data";

export async function POST(req: Request) {
  if (missingKeys().length) return NextResponse.json({ error: "Generator is nog niet ingesteld." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log eerst in." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim().slice(0, 80);
  const prompt = String(body.prompt ?? "").trim().slice(0, 1500);
  const description = String(body.description ?? "").trim().slice(0, 500);
  const theme = themes.includes(body.theme) ? body.theme : themes[0];
  if (!title || prompt.length < 10) return NextResponse.json({ error: "Vul een titel en een prompt (min. 10 tekens) in." }, { status: 400 });

  const db = admin();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db.from("videos").select("id", { count: "exact", head: true }).eq("user_id", user.id).neq("status", "mislukt").gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT)
    return NextResponse.json({ error: `Je kunt ${DAILY_LIMIT} films per 24 uur maken. Probeer het later opnieuw.` }, { status: 429 });

  // Eerst opslaan, dan pas betalen bij fal.ai: zo raakt er nooit een betaalde film zoek.
  const { data, error } = await db
    .from("videos")
    .insert({ user_id: user.id, title, theme, description, prompt, model: MODEL_NAME })
    .select("id")
    .single();
  if (error) {
    console.error("videos insert", error);
    return NextResponse.json({ error: `Opslaan mislukt (${error.message}).` }, { status: 500 });
  }

  try {
    const job = await fal().queue.submit(MODEL_ID, {
      input: { prompt, duration: "8s", resolution: "720p", aspect_ratio: "16:9", generate_audio: true },
    });
    await db.from("videos").update({ fal_request_id: job.request_id }).eq("id", data.id);
  } catch (e) {
    console.error("fal submit", e);
    await db.from("videos").update({ status: "mislukt" }).eq("id", data.id);
    return NextResponse.json({ error: "De AI-generator gaf een fout. Probeer het later opnieuw." }, { status: 502 });
  }
  return NextResponse.json({ id: data.id });
}
