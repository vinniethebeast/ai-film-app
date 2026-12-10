import "server-only";
import webpush from "web-push";
import { admin } from "./admin";
import { VAPID_PUBLIC_KEY } from "@/lib/push-config";
import { SITE_URL } from "@/lib/site";

type Sub = { endpoint: string; p256dh: string; auth: string };

export const pushReady = () => Boolean(process.env.VAPID_PRIVATE_KEY);

// Melding naar iedereen die de serie volgt (bel) of de maker volgt (account met melding aan).
export async function notifyNewVideo(v: { id: string; title: string; user_id: string; series_id: string | null; episode: number | null }) {
  if (!pushReady()) return 0;
  webpush.setVapidDetails(SITE_URL, VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY!);
  const db = admin();
  const { data: maker } = await db.from("profiles").select("name,handle").eq("id", v.user_id).maybeSingle();
  const followers = maker?.handle
    ? ((await db.from("follows").select("user_id").eq("maker_handle", maker.handle)).data ?? []).map((f) => f.user_id as string)
    : [];
  const subs = new Map<string, Sub>();
  if (v.series_id) {
    const { data } = await db.from("push_subs").select("endpoint,p256dh,auth").contains("series_ids", [v.series_id]);
    (data ?? []).forEach((s) => subs.set(s.endpoint, s));
  }
  if (followers.length) {
    const { data } = await db.from("push_subs").select("endpoint,p256dh,auth").in("user_id", followers.slice(0, 1000));
    (data ?? []).forEach((s) => subs.set(s.endpoint, s));
  }
  let series: string | null = null;
  if (v.series_id) series = (await db.from("series").select("title").eq("id", v.series_id).maybeSingle()).data?.title ?? null;
  const payload = JSON.stringify({
    title: series ? `New episode: ${series}` : `New film by ${maker?.name || maker?.handle || "a creator you follow"}`,
    body: series && v.episode ? `Episode ${v.episode} · ${v.title}` : v.title,
    url: `/v/${v.id}?ref=push`,
  });
  const gone: string[] = [];
  await Promise.all([...subs.values()].map((s) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
      .catch((e: { statusCode?: number }) => {
        if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(s.endpoint);
      }),
  ));
  if (gone.length) await db.from("push_subs").delete().in("endpoint", gone);
  return subs.size - gone.length;
}

// Nieuwe winnaar van de hoofdprijs: melding naar iedereen met meldingen aan (één keer per periode).
export async function notifyWinner(videoId: string, label: string) {
  if (!pushReady()) return 0;
  webpush.setVapidDetails(SITE_URL, VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY!);
  const db = admin();
  const { data: v } = await db.from("videos").select("title,profiles(name,handle)").eq("id", videoId).maybeSingle();
  if (!v) return 0;
  const p = (v as unknown as { profiles: { name: string | null; handle: string | null } | null }).profiles;
  const payload = JSON.stringify({
    title: `🏆 ${label}: ${v.title}`,
    body: `By ${p?.name || p?.handle || "a Seedreel creator"}. Watch it, then post yours to win next.`,
    url: `/v/${videoId}?ref=push`,
  });
  const { data: subs } = await db.from("push_subs").select("endpoint,p256dh,auth").limit(5000);
  const gone: string[] = [];
  await Promise.all((subs ?? []).map((s) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
      .catch((e: { statusCode?: number }) => {
        if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(s.endpoint);
      }),
  ));
  if (gone.length) await db.from("push_subs").delete().in("endpoint", gone);
  return (subs ?? []).length - gone.length;
}
