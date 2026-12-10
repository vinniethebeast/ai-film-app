// Clipfabriek: knipt een aflevering in social-delen van ±60-90 sec, steeds op een scènegrens,
// zodat elk deel eindigt op een cliffhanger ("deel 2 op Seedreel, link in bio").
import type { Clip } from "./vertical";
import { readyScenes } from "./episodes";
import { MAIN_LABEL } from "./awards";
import { dialogueOf } from "./dialogue";

export type Part = { n: number; of: number; start: number; end: number; clips: Clip[] };
type VideoLike = { scenes?: { status?: string; url?: string; seconds?: number; prompt?: string }[] | null; video_url?: string | null };

export const PART_TARGET = 75; // seconden
const PART_MAX = 95;

export function splitParts(v: VideoLike, target = PART_TARGET): Part[] {
  const sc = readyScenes(v.scenes).map((s) => ({ url: s.url!, seconds: Number(s.seconds) || 8, caption: dialogueOf((s as { prompt?: string }).prompt)?.line }));
  const list = sc.length ? sc : v.video_url ? [{ url: v.video_url, seconds: 8 }] : [];
  if (!list.length) return [];
  const total = list.reduce((t, s) => t + s.seconds, 0);
  // Evenredig verdelen: liever 3 x 70 sec dan 2 x 90 + 1 x 30.
  const count = Math.max(1, Math.round(total / target));
  const goal = total / count;
  const parts: Omit<Part, "of">[] = [];
  let cur: Clip[] = [];
  let len = 0;
  let at = 0;
  let start = 0;
  list.forEach((s, i) => {
    const left = list.length - i;
    // Afsluiten als dit deel zijn doel heeft (of te lang zou worden), mits er nog genoeg over is.
    if (cur.length && (len >= goal || len + s.seconds > PART_MAX) && parts.length < count - 1 && left > 0) {
      parts.push({ n: parts.length + 1, start, end: at, clips: cur });
      cur = [];
      len = 0;
      start = at;
    }
    cur.push({ url: s.url, start: 0, dur: s.seconds, caption: (s as { caption?: string }).caption });
    len += s.seconds;
    at += s.seconds;
  });
  if (cur.length) parts.push({ n: parts.length + 1, start, end: at, clips: cur });
  return parts.map((p) => ({ ...p, of: parts.length }));
}

// Kant-en-klare tekst per platform. Op TikTok/Instagram zijn links niet klikbaar: "link in bio".
export function partCaption(o: { title: string; part: Part; series?: string | null; maker?: string | null; studio?: string | null; genre?: string | null; platform: string }) {
  const tag = (o.genre ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const last = o.part.n >= o.part.of;
  const head = o.part.of > 1 ? `${o.series ? o.series + " · " : ""}${o.title} · Part ${o.part.n}/${o.part.of}` : `${o.series ? o.series + " · " : ""}${o.title}`;
  const cta = last
    ? "Watch the whole series free on Seedreel"
    : `Part ${o.part.n + 1} is on Seedreel`;
  const by = o.studio ? `Made by @${o.studio}` : o.maker ? `Made by ${o.maker}` : "";
  const tags = ["#aiseries", "#aifilm", "#microdrama", "#seedreel", tag && `#${tag}`, o.platform === "youtube" ? "#shorts" : ""].filter(Boolean).join(" ");
  return [`${head} 🎬`, cta, by, `🏆 Post your best AI video free on Seedreel and win ${MAIN_LABEL} 👉 link in bio`, "AI-generated.", tags].filter(Boolean).join("\n");
}

// Vaste gouden badge in elke social clip. "#1" alleen voor een echte winnaar.
export function badgeFor(o: { award?: string | null; rank?: number | null }) {
  if (o.award) return `#1 ${o.award} on Seedreel`; // bv. "#1 Film of the Day on Seedreel"
  if (o.rank != null && o.rank < 10) return "Top 10 AI film on Seedreel";
  return "Made with AI on Seedreel";
}

// Caption voor de wekelijkse winnaarspost: maker in het zonnetje + iedereen uitnodigen mee te doen.
export function winnerCaption(o: { title: string; maker?: string | null; studio?: string | null; genre?: string | null; platform: string }) {
  const tag = (o.genre ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const by = o.studio ? `@${o.studio}` : o.maker ?? "a Seedreel creator";
  return [
    `🏆 ${MAIN_LABEL}: "${o.title}" by ${by}`,
    "Watch it free on Seedreel 👉 link in bio",
    `Your AI video next? Post it free and win ${MAIN_LABEL} 👉 link in bio`,
    "AI-generated.",
    ["#aifilm", "#aivideo", "#filmoftheweek", "#seedreel", tag && `#${tag}`, o.platform === "youtube" ? "#shorts" : ""].filter(Boolean).join(" "),
  ].join("\n");
}
