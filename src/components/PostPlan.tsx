"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { currentFilmOfTheDay, rankedFilms, type Ranked } from "@/lib/featured";
import { useCatalog } from "@/lib/catalog";
import { makerName } from "@/lib/community";
import { clock } from "@/lib/episodes";
import { MAIN_LABEL } from "@/lib/awards";
import { badgeFor, partCaption, winnerCaption, splitParts, type Part } from "@/lib/parts";
import { renderVertical } from "@/lib/vertical";
import { SITE_HOST } from "@/lib/site";
import { track } from "@/lib/track";
import { postToInstagram } from "@/lib/social-client";

// Postplanning voor @seedreel.ai: elke dag 3 social-delen (60-90 sec, 9:16) met cliffhanger-eindkaart.
// Series lopen door (deel 1 gepost → morgen deel 2), daarna de best scorende films.
const PER_DAY = 3;
const PLATFORMS = [
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/upload" },
  { id: "instagram", name: "Instagram", url: "https://www.instagram.com/" },
  { id: "youtube", name: "YouTube Shorts", url: "https://www.youtube.com/upload" },
];

type Slot = { r: Ranked; part: Part; continuing: boolean; badge: string };

export default function PostPlan() {
  const [ranked, setRanked] = useState<Ranked[]>([]);
  const [posted, setPosted] = useState<{ target: string; created_at: string }[]>([]);
  const [more, setMore] = useState(false);
  const [fotdId, setFotdId] = useState<string | null>(null);
  const cat = useCatalog();

  useEffect(() => {
    rankedFilms(100).then(setRanked);
    currentFilmOfTheDay().then((f) => setFotdId(f?.v.id ?? null)).catch(() => {});
    getSupabase()?.from("events").select("target,created_at").eq("type", "posted").order("created_at", { ascending: false }).limit(1000)
      .then(({ data }) => setPosted((data ?? []) as typeof posted));
  }, []);

  const queue = useMemo(() => {
    const done = new Map<string, { parts: Set<number>; last: number }>();
    posted.forEach((p) => {
      const [id, n] = p.target.split(":");
      const d = done.get(id) ?? { parts: new Set<number>(), last: 0 };
      d.parts.add(Number(n));
      d.last = Math.max(d.last, +new Date(p.created_at));
      done.set(id, d);
    });
    const slots: (Slot & { sort: number })[] = [];
    ranked.forEach((r, i) => {
      const parts = splitParts(r.v);
      const d = done.get(r.v.id);
      const next = parts.find((p) => !d?.parts.has(p.n));
      if (!next) return;
      // Vandaag al een deel van gepost: het volgende deel morgen (kijkers gaan op Seedreel verder).
      if (d && new Date(d.last).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)) return;
      // Doorlopende series eerst (oudste post eerst), dan op score.
      const badge = badgeFor({ award: r.v.id === fotdId ? MAIN_LABEL : null, rank: i });
      slots.push({ r, part: next, continuing: Boolean(d), sort: d ? d.last - 1e15 : i, badge });
    });
    return slots.sort((a, b) => a.sort - b.sort);
  }, [ranked, posted, fotdId]);

  const today = new Date().toISOString().slice(0, 10);
  const postedToday = posted.filter((p) => p.created_at.slice(0, 10) === today).length;
  const left = Math.max(0, PER_DAY - postedToday);
  const list = queue.slice(0, more ? 12 : left);

  // Wekelijkse winnaarspost: hoogtepunten van de Film of the Week + oproep "post jouw video".
  const winner = useMemo(() => {
    const r = ranked.find((x) => x.v.id === fotdId);
    if (!r) return null;
    const p = splitParts(r.v)[0];
    if (!p) return null;
    let t = 0;
    const clips = p.clips.filter((c) => (t += c.dur) <= 60 || t === c.dur);
    const done = posted.some((x) => x.target === `winner:${r.v.id}`);
    return { r, part: { ...p, n: 1, of: 1, clips, end: p.start + clips.reduce((a, c) => a + c.dur, 0) }, continuing: false, badge: badgeFor({ award: MAIN_LABEL }), done } as Slot & { done: boolean };
  }, [ranked, fotdId, posted]);

  const markPosted = async (s: Slot) => {
    const last = s.part.n >= s.part.of;
    const target = `${s.r.v.id}:${s.part.n}:${last ? 0 : Math.round(s.part.end)}`;
    await track("posted", { target, platform: "all" });
    setPosted((p) => [{ target, created_at: new Date().toISOString() }, ...p]);
  };

  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">Today’s posts for @seedreel.ai</h2>
        <p className="text-sm text-neutral-400">{Math.min(postedToday, PER_DAY)}/{PER_DAY} posted today</p>
      </div>
      <p className="text-sm text-neutral-400">
        Make the video, post it on all three, paste the caption, tap “Posted”. Bio links: {SITE_HOST}/tt · /ig · /yt
      </p>
      {winner && !winner.done && (
        <ul className="mt-4">
          <PostRow s={winner} winner series={cat?.byVideo[winner.r.v.id]?.seriesTitle ?? null} genre={cat?.byVideo[winner.r.v.id]?.genre ?? winner.r.v.theme}
            onPosted={async () => { await track("posted", { target: `winner:${winner.r.v.id}`, platform: "all" }); setPosted((p) => [{ target: `winner:${winner.r.v.id}`, created_at: new Date().toISOString() }, ...p]); }} />
        </ul>
      )}
      <ul className="mt-4 space-y-3">
        {list.map((s) => (
          <PostRow key={`${s.r.v.id}:${s.part.n}`} s={s} series={cat?.byVideo[s.r.v.id]?.seriesTitle ?? null} genre={cat?.byVideo[s.r.v.id]?.genre ?? s.r.v.theme} onPosted={() => markPosted(s)} />
        ))}
      </ul>
      {!queue.length && <p className="mt-3 text-sm text-neutral-500">Nothing left to post. New films show up here automatically.</p>}
      {queue.length > 0 && !left && !more && <p className="mt-3 text-sm text-[#C6FF3D]">Done for today ✓</p>}
      {queue.length > left && (
        <button onClick={() => setMore(!more)} className="mt-3 text-sm text-neutral-400 hover:text-white">{more ? "Show less" : `Show more (${queue.length - left})`}</button>
      )}
    </section>
  );
}

function PostRow({ s, series, genre, onPosted, winner }: { s: Slot; series: string | null; genre: string | null; onPosted: () => void; winner?: boolean }) {
  const { v } = s.r;
  const [progress, setProgress] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const [done, setDone] = useState(false);
  const [ig, setIg] = useState("");
  const toInstagram = async () => {
    if (!file) return;
    setErr("");
    try {
      await postToInstagram(file, cap("instagram"), setIg);
      setIg("Posted on Instagram ✓");
      track("share", { platform: "instagram-auto", target: `part:${v.id}:${s.part.n}` });
    } catch (e) {
      setIg("");
      setErr(e instanceof Error ? e.message : "Instagram failed.");
    }
  };
  const last = s.part.n >= s.part.of;
  const studio = (p: string) => (p === "tiktok" ? v.profiles?.socials?.tiktok : p === "instagram" ? v.profiles?.socials?.instagram : v.profiles?.socials?.youtube) ?? null;
  const cap = (p: string) => winner
    ? winnerCaption({ title: v.title, maker: makerName(v), studio: studio(p), genre, platform: p })
    : partCaption({ title: v.title, part: s.part, series, maker: makerName(v), studio: studio(p), genre, platform: p });
  const still = (v.scenes ?? []).find((x) => x.status === "klaar" && x.still)?.still;

  const make = async () => {
    setErr("");
    setProgress(0);
    try {
      const { blob, ext } = await renderVertical({
        clips: s.part.clips,
        title: v.title,
        badge: s.badge,
        kicker: s.part.of > 1 ? `${series ? series + " · " : ""}Part ${s.part.n}` : series ?? undefined,
        link: `${SITE_HOST}`,
        fit: "contain",
        end: winner
          ? { top: "Your video next week?", big: "POST YOURS", small: "👉 link in bio" }
          : last
          ? { top: "Want more?", big: "WATCH FREE", small: "👉 link in bio" }
          : { top: "What happens next?", big: `PART ${s.part.n + 1}`, small: "👉 link in bio" },
        music: v.studio?.music_url ? { url: v.studio.music_url, offset: s.part.start } : undefined,
        onProgress: setProgress,
      });
      const name = `${v.title.replace(/[^\w-]+/g, "-").slice(0, 32) || "seedreel"}-part${s.part.n}.${ext}`;
      setFile(new File([blob], name, { type: blob.type }));
      track("export", { target: `part:${v.id}:${s.part.n}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setProgress(null);
    }
  };
  const download = () => {
    if (!file) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
  };
  const copy = async (p: string) => {
    await navigator.clipboard.writeText(cap(p));
    setCopied(p);
    setTimeout(() => setCopied(""), 2000);
  };

  return (
    <li className={`rounded-lg p-3 ${done ? "bg-neutral-800/40 opacity-60" : "bg-neutral-800"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="aspect-video w-28 overflow-hidden rounded bg-neutral-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {still && <img loading="lazy" decoding="async" src={still} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C6FF3D]">
            <span className="text-[#F5C542]">{s.badge}</span> · {winner ? "Weekly winner post · " : `${s.continuing ? "Continue series · " : ""}Part ${s.part.n}/${s.part.of} · `}{clock(s.part.end - s.part.start)}
          </p>
          <Link href={`/v/${v.id}`} className="font-semibold hover:underline">{series ? `${series} · ` : ""}{v.title}</Link>
          <p className="text-xs text-neutral-400">{makerName(v)} · {v.views} views</p>
        </div>
        {!file ? (
          <button onClick={make} disabled={progress !== null}
            className="rounded bg-[#C6FF3D] px-4 py-2 text-sm font-bold text-black disabled:opacity-50">
            {progress !== null ? `Making… ${Math.round(progress * 100)}%` : "Make 9:16 video"}
          </button>
        ) : (
          <button onClick={download} className="rounded bg-white px-4 py-2 text-sm font-bold text-black">Download</button>
        )}
      </div>
      {file && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={toInstagram} disabled={Boolean(ig)} className="rounded bg-gradient-to-r from-fuchsia-600 to-amber-500 px-3 py-1.5 text-sm font-bold disabled:opacity-70">
            {ig || "Post to Instagram now"}
          </button>
          {PLATFORMS.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" onClick={() => copy(p.id)}
              className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600">
              {copied === p.id ? "Caption copied ✓" : `${p.name} + caption`}
            </a>
          ))}
          <button onClick={() => { setDone(true); onPosted(); }} disabled={done}
            className="ml-auto rounded border border-[#C6FF3D]/60 px-3 py-1.5 text-sm font-semibold text-[#C6FF3D] disabled:opacity-50">
            {done ? "Posted ✓" : "Posted"}
          </button>
        </div>
      )}
      {file && <textarea readOnly rows={4} value={cap("tiktok")} className="mt-2 w-full rounded bg-neutral-900 p-2 text-xs text-neutral-300" />}
      {progress !== null && <p className="mt-1 text-xs text-neutral-500">Keep this tab open while the video is made (takes as long as the clip).</p>}
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
    </li>
  );
}
