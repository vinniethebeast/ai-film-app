"use client";

import { avatarColor } from "@/lib/avatar";
import { ShareProfileButton } from "@/components/ProfileLink";
import SocialLinks from "@/components/SocialLinks";
import AwardBadges from "@/components/AwardBadges";
import ConfirmButton from "@/components/ConfirmButton";
import { isAdminId, modAction } from "@/lib/mod-client";
import { useUser } from "@/lib/supabase/useUser";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profileByHandle, videosFromHandles, seriesOfUser, type CommunityVideo, type PublicProfile, type Series } from "@/lib/community";
import { FollowButton } from "@/components/InteractionBar";
import { CommunityCard } from "@/components/CommunityRow";
import { formatViews, formatScore } from "@/lib/data";
import SortToggle, { type SortMode } from "@/components/SortToggle";
import { statsForVideos, followerCount, type VideoStats } from "@/lib/stats";
import { seedreelScore, levelFor } from "@/lib/levels";
import { CONTACT_EMAIL } from "@/lib/legal";
import { SITE_URL } from "@/lib/site";
import { canCreate } from "@/lib/creators";
import { epLabel } from "@/lib/community";
import { clock, countsAsEpisode, readyScenes, runtime } from "@/lib/episodes";

export default function MakerProfile() {
  const { handle } = useParams<{ handle: string }>();
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  const [list, setList] = useState<CommunityVideo[]>([]);
  const [stats, setStats] = useState<Record<string, VideoStats>>({});
  const [mode, setMode] = useState<SortMode>("nieuw");
  const [followers, setFollowers] = useState(0);
  const [series, setSeries] = useState<Series[]>([]);
  const { user } = useUser();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    profileByHandle(handle).then((pr) => {
      setP(pr);
      if (pr) seriesOfUser(pr.id).then(setSeries);
    });
    followerCount(handle).then(setFollowers);
    videosFromHandles([handle], 200).then(async (l) => {
      setList(l);
      setStats(await statsForVideos(l.map((v) => v.id)));
    });
  }, [handle, tick]);

  if (p === undefined) return null;
  if (p === null) return <main className="p-10 text-center text-neutral-400">This maker doesn’t exist.</main>;
  const name = p.name || p.handle;
  const views = list.reduce((s, v) => s + v.views, 0);
  const rated = Object.values(stats).filter((x) => x.stemmen);
  const n = rated.reduce((t, x) => t + x.stemmen, 0);
  const avg = n ? rated.reduce((t, x) => t + x.publiek * x.stemmen, 0) / n : 0;
  const cs = { films: list.length, views, followers, avg, ratings: n, likes: Object.values(stats).reduce((t, x) => t + x.likes, 0) };
  const level = levelFor(cs).current.name;
  const score = seedreelScore(cs);
  // Merken: maker benaderen via Seedreel (wij bemiddelen; geen privégegevens van de maker zichtbaar).
  const brandMail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Brand collaboration with @${p.handle}`)}&body=${encodeURIComponent(`Creator: ${SITE_URL}/@${p.handle}\nBrand:\nProduct:\nBudget (approx.):\n`)}`;
  // Films zonder eigen serie (ook gewonnen challenge-afleveringen in andermans serie).
  const own = new Set(series.map((s) => s.id));
  const loose = list.filter((v) => !v.series_id || !own.has(v.series_id));
  const sorted = [...loose].sort((a, b) =>
    mode === "nieuw" ? b.created_at.localeCompare(a.created_at) : (stats[b.id]?.publiek ?? 0) - (stats[a.id]?.publiek ?? 0),
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-10 md:px-8">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full text-4xl font-black" style={{ background: avatarColor(p.handle) }}>{name[0].toUpperCase()}</div>
        <div>
          <h1 className="text-3xl font-black">{name}</h1>
          <p className="text-neutral-400">@{p.handle}</p>
          {p.bio && <p className="mt-2 max-w-xl">{p.bio}</p>}
          <div className="mt-2"><SocialLinks socials={p.socials} /></div>
          <div className="mt-2"><AwardBadges by="user_id" id={p.id} /></div>
          {p.banned_at && <p className="mt-2 w-fit rounded bg-rose-600/20 px-3 py-1 text-sm text-rose-300">This account is blocked.</p>}
          <div className="mt-3 flex flex-wrap gap-2"><FollowButton handle={p.handle} /><ShareProfileButton handle={p.handle} /></div>
          {isAdminId(user?.id) && p.id !== user?.id && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-neutral-800 px-3 py-2">
              <span className="text-xs font-bold uppercase tracking-widest text-neutral-500">Moderator</span>
              {p.banned_at ? (
                <ConfirmButton label="Unblock user" question="Unblock this user?" confirmLabel="Unblock"
                  option={{ label: "restore the films and reviews hidden with the block", default: true }}
                  onConfirm={async (restore) => {
                    const e = await modAction({ action: "unban", user_id: p.id, restore });
                    if (!e) setTick((t) => t + 1);
                    return e;
                  }} />
              ) : (
                <ConfirmButton label="Block user" question="Block this user?" confirmLabel="Block"
                  option={{ label: "also hide all their films and reviews", default: true }}
                  onConfirm={async (purge) => {
                    const e = await modAction({ action: "ban", user_id: p.id, purge });
                    if (!e) setTick((t) => t + 1);
                    return e;
                  }} />
              )}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-rose-600/20 px-3 py-1 text-rose-300">{level}</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{followers.toLocaleString("en-US")} followers</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{list.length} films</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{formatViews(views)}</span>
            {avg > 0 && <span className="rounded-full bg-neutral-800 px-3 py-1 text-amber-300">★ {formatScore(avg)} average</span>}
            <Link href="/ranglijsten" title="Reach, followers, stars and engagement (0-100)" className="rounded-full bg-[#C6FF3D]/15 px-3 py-1 font-semibold text-[#C6FF3D]">Seedreel score {score}</Link>
            {list.length > 0 && !p.banned_at && (
              <a href={brandMail} className="rounded-full border border-neutral-700 px-3 py-1 text-neutral-300 hover:border-neutral-500">Brands: work with {name}</a>
            )}
          </div>
        </div>
      </div>
      {user?.id === p.id && canCreate(user.id) && list.length > 0 && (
        <details open className="mt-8 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <summary className="cursor-pointer font-bold">✎ Edit your films ({list.length})</summary>
          <p className="mt-1 text-sm text-neutral-400">Delete, add or reorder scenes of a published film, teaser or episode. Only you see this.</p>
          <ul className="mt-3 divide-y divide-neutral-800">
            {[...list].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-2">
                {v.video_url && <video playsInline src={`${v.video_url}#t=1`} preload="metadata" muted className="aspect-video w-24 shrink-0 rounded object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{v.title}</p>
                  <p className="text-xs text-neutral-500">
                    {v.series_id ? (countsAsEpisode(v) ? `Episode ${epLabel(v)}` : `Teaser for episode ${v.episode ?? "?"}`) : "Film"} · {clock(runtime(v))} · {readyScenes(v.scenes).length || 1} scenes
                  </p>
                </div>
                <Link href={`/v/${v.id}`} className="text-sm text-neutral-400 hover:text-white">View</Link>
                <Link href={`/studio/${v.id}`} className="rounded bg-white px-3 py-1 text-sm font-bold text-black">✎ Edit</Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      {series.length > 0 && (
        <>
          <h2 className="mb-4 mt-10 text-xl font-bold">Series</h2>
          <div className="flex flex-wrap gap-6">
            {series.map((se) => {
              const eps = list.filter((v) => v.series_id === se.id);
              const seasons = new Set(eps.map((e) => e.season ?? 1)).size;
              const cover = eps.find((e) => e.video_url);
              return (
                <Link key={se.id} href={`/serie/${se.id}`} className="group block w-64 md:w-72">
                  <div className="relative aspect-video overflow-hidden rounded-md bg-neutral-800 ring-rose-500 group-hover:ring-2">
                    {cover && <video playsInline src={`${cover.video_url}#t=1`} preload="metadata" muted className="h-full w-full object-cover" />}
                    <span className="absolute left-1.5 top-1.5 rounded bg-white px-1.5 text-xs font-black text-black">SERIES</span>
                  </div>
                  <h3 className="mt-2 truncate font-semibold">{se.title}</h3>
                  <p className="text-xs text-neutral-400">{seasons || 1} {seasons === 1 ? "season" : "seasons"} · {eps.filter(countsAsEpisode).length} episodes{eps.some((e) => !countsAsEpisode(e)) ? ` · ${eps.filter((e) => !countsAsEpisode(e)).length} teasers` : ""}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}
      <div className="mb-4 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{series.length ? "Standalone films" : "Films"}</h2>
        <SortToggle value={mode} onChange={setMode} />
      </div>
      {sorted.length ? (
        <div className="flex flex-wrap gap-6">{sorted.map((v) => <CommunityCard key={v.id} v={v} rating={stats[v.id]?.publiek} />)}</div>
      ) : (
        <p className="text-neutral-400">No films yet.</p>
      )}
    </main>
  );
}
