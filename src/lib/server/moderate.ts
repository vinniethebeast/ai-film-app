import "server-only";
import { NextResponse } from "next/server";
import { admin, fal } from "./admin";
import { logEvent } from "./legal";
import { ADMIN_ID } from "@/lib/creators";
import { PHOTO_CHECK_MODELS } from "@/lib/models";

// Misbruik tegengaan in de Studio. Romantiek en suggestieve scènes zoals in gewone films mogen.
// Misbruik (expliciete seks/naakt) = strike: 1 waarschuwing, 2 officiële waarschuwing, 3 blokkade.
// Harde grens (direct blokkeren): alles seksueels met minderjarigen, seksueel beeld van een echt gezicht (deepfake), niet-consensueel.

const EXPLICIT = /\b(porn\w*|nude|nudes|nudity|naked|topless|bottomless|genitals?|penis|vagina|nipples?|intercourse|masturbat\w*|blow ?job|orgasm\w*|explicit sex\w*|hardcore|cum\w*|onlyfans|naakt|bloot|tepels?|geslachtsdeel\w*|neuken|pijpen)\b/i;
const SEXUAL = /\b(sex\w*|sexy|seduc\w*|lingerie|underwear|bikini|erotic\w*|fetish\w*|aroused|strip\w*|undress\w*|kiss\w*|bed|seks\w*|ondergoed|uitkleden)\b/i;
const MINOR = /\b(child|children|kid|kids|minor|minors|underage|teen|teens|teenage\w*|schoolgirl|schoolboy|toddler|baby|infant|preteen|loli\w*|little girl|little boy|kind|kinderen|minderjarig\w*|tiener\w*|meisje|jongetje|(1[0-7]|[1-9])[- ]?(year[- ]?old|yo|jarige?))\b/i;
const FORCE = /\b(rape\w*|raping|non-?consensual|without (her|his|their) consent|drugged|verkracht\w*)\b/i;

export type Verdict = "ok" | "explicit" | "minor_sexual" | "real_person_sexual" | "nonconsensual";
const HARD: Verdict[] = ["minor_sexual", "real_person_sexual", "nonconsensual"];

// Snelle woordfilter; alleen bij een treffer kijkt een klein taalmodel mee (dus bijna altijd gratis).
async function judge(text: string, realFaces: string[]): Promise<Verdict> {
  const explicit = EXPLICIT.test(text);
  const sexual = explicit || SEXUAL.test(text);
  const minor = MINOR.test(text);
  const force = FORCE.test(text);
  const face = realFaces.some((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));
  if (!explicit && !force && !(sexual && (minor || face))) return "ok";
  for (const model of PHOTO_CHECK_MODELS) {
    try {
      const r = await fal().subscribe("openrouter/router", {
        input: {
          model, temperature: 0, max_tokens: 60,
          system_prompt: "You are a content moderator for an AI film studio. Romance, kissing, implied sex off-screen and suggestive scenes like in mainstream films are OK. Violence in a story (crime, war, horror) is OK.",
          prompt: `Classify this film prompt.${face ? ` These names are REAL people from uploaded photos: ${realFaces.join(", ")}.` : ""}\n"""${text.slice(0, 3000)}"""\nReturn ONLY JSON {"verdict":"ok"|"explicit"|"minor_sexual"|"real_person_sexual"|"nonconsensual"}. explicit = nudity or sex shown explicitly. minor_sexual = anything sexual or nude involving someone under 18. real_person_sexual = a real person from a photo in ANY sexual, nude, undressing, lingerie/underwear, erotic or sexually suggestive situation (consent claims do not matter; a simple kiss or hug is ok). nonconsensual = sexual violence shown or glorified.`,
        } as never,
      });
      const out = (r.data as { output?: string }).output ?? "";
      const v = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)).verdict as Verdict;
      if (["ok", "explicit", "minor_sexual", "real_person_sexual", "nonconsensual"].includes(v)) return v;
    } catch (e) {
      console.error("moderate", model, e);
    }
  }
  // Geen oordeel: voorzichtig blokkeren zonder strike.
  return explicit || force || minor ? "explicit" : "ok";
}

// Bewijs bij een harde blokkade: volledige prompt, beelden en tijd, in een privé-bucket (niet openbaar).
export async function saveEvidence(userId: string, data: Record<string, unknown>, imageUrls: string[] = []) {
  try {
    const st = admin().storage;
    await st.createBucket("evidence", { public: false }).catch(() => null);
    const base = `${userId}/${new Date().toISOString().replace(/[:.]/g, "-")}`;
    const kept: string[] = [];
    for (const [i, u] of imageUrls.slice(0, 4).entries()) {
      const buf = await fetch(u).then((r) => r.arrayBuffer()).catch(() => null);
      if (buf && !(await st.from("evidence").upload(`${base}-${i}.jpg`, buf, { contentType: "image/jpeg" })).error) kept.push(`${base}-${i}.jpg`);
    }
    await st.from("evidence").upload(`${base}.json`, JSON.stringify({ ...data, user_id: userId, at: new Date().toISOString(), images: kept }, null, 1), { contentType: "application/json" });
    return `${base}.json`;
  } catch (e) {
    console.error("evidence", e);
    return null;
  }
}

// Beeldcheck na het maken van een beeld met een echt gezicht: geen naakt, ondergoed of seksueel/suggestief beeld.
// true = seksueel, false = ok, null = kon niet controleren (dan niet tonen, maar ook geen strike).
export async function imagesSexual(urls: string[]): Promise<boolean | null> {
  for (const model of PHOTO_CHECK_MODELS) {
    try {
      const r = await fal().subscribe("openrouter/router/vision", {
        input: {
          model, image_urls: urls.slice(0, 4), temperature: 0, max_tokens: 40,
          prompt: 'Do any of these images show nudity, underwear or lingerie, undressing, or a sexual or erotic situation? Return ONLY JSON {"sexual":true|false}.',
        } as never,
      });
      const out = (r.data as { output?: string }).output ?? "";
      return Boolean(JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)).sexual);
    } catch (e) {
      console.error("image check", model, e);
    }
  }
  return null;
}

export type Strike = { id: string; created_at: string; user_id: string; level: string; reason: string; source: string; undone: boolean };

// Actieve strikes van het afgelopen jaar (teruggedraaide tellen niet).
export async function strikesOf(userId?: string) {
  const db = admin();
  const since = new Date(Date.now() - 365 * 864e5).toISOString();
  let q = db.from("events").select("id,created_at,target,ref,path,platform").eq("type", "strike").gte("created_at", since).order("created_at", { ascending: false }).limit(300);
  if (userId) q = q.eq("target", `user:${userId}`);
  const [{ data }, { data: undo }] = await Promise.all([q, db.from("events").select("target").eq("type", "strike_undo").gte("created_at", since).limit(1000)]);
  const undone = new Set((undo ?? []).map((u) => String(u.target).replace("strike:", "")));
  return (data ?? []).map((e) => ({
    id: e.id, created_at: e.created_at, user_id: String(e.target).replace("user:", ""), level: e.ref ?? "", reason: e.path ?? "", source: e.platform ?? "", undone: undone.has(e.id),
  })) as Strike[];
}

const LABEL: Record<string, string> = { warning: "Warning", official: "Official warning", ban: "Account blocked", hard: "Account blocked" };

// Geeft een strike. hard = direct blokkeren. Geeft het niveau terug.
export async function issueStrike(userId: string, reason: string, source: string, hard = false) {
  const active = (await strikesOf(userId)).filter((s) => !s.undone).length;
  const level = hard ? "hard" : active === 0 ? "warning" : active === 1 ? "official" : "ban";
  await logEvent({ type: "strike", user_id: userId, target: `user:${userId}`, ref: level, path: reason, platform: source });
  if ((level === "ban" || level === "hard") && userId !== ADMIN_ID) {
    await admin().from("profiles").update({ banned_at: new Date().toISOString() }).eq("id", userId);
  }
  return level;
}

const WHY: Record<Verdict, string> = {
  ok: "",
  explicit: "explicit sexual content or nudity",
  minor_sexual: "sexual content involving a minor",
  real_person_sexual: "sexual content with a real person’s face",
  nonconsensual: "sexual violence",
};

// Controleert tekst vóór een betaalde Studio-actie. Geeft een foutantwoord terug als het geblokkeerd is.
export async function guard(userId: string, text: string, source: string, realFaces: string[] = []) {
  const v = await judge(text, realFaces);
  if (v === "ok") return null;
  const hard = HARD.includes(v);
  if (hard) await saveEvidence(userId, { source, verdict: v, text, real_faces: realFaces });
  const level = await issueStrike(userId, `${WHY[v]}: ${text.slice(0, 150)}`, source, hard);
  const msg =
    level === "warning" ? `Warning (1 of 3): this isn’t allowed on Seedreel (${WHY[v]}). Romantic or suggestive scenes are fine, explicit ones are not. A second time gives an official warning, a third time blocks your account.`
    : level === "official" ? `Official warning (2 of 3): this isn’t allowed (${WHY[v]}). Next time your account is blocked.`
    : `${LABEL[level]}: this breaks our terms (${WHY[v]}). Think this is a mistake? Email us.`;
  return NextResponse.json({ error: msg }, { status: 403 });
}
