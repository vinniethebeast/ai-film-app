"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ConfirmButton from "@/components/ConfirmButton";
import { modAction, modOverview } from "@/lib/mod-client";

type Banned = { id: string; handle: string | null; name: string | null; banned_at: string };
type HiddenVideo = { id: string; title: string; maker: string; hidden_at: string };
type Review = { user_id: string; video_id: string; cijfer: number; comment: string; user: string; title: string; hidden_at?: string; created_at?: string };
type Found = { id: string; handle: string | null; name: string | null; banned_at: string | null };
type Data = { needsSql: boolean; banned: Banned[]; hiddenVideos: HiddenVideo[]; hiddenReviews: Review[]; recentReviews: Review[]; found: Found[] };

const date = (s: string) => new Date(s).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

// Beheerder: blokkeren, verbergen en alles weer terugzetten.
export default function ModerationPanel() {
  const [d, setD] = useState<Data | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async (query = "") => {
    const j = await modOverview(query);
    if (j.error) setErr(j.error);
    else setD(j);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const act = async (body: Record<string, unknown>) => {
    const e = await modAction(body);
    if (!e) await load(q);
    return e;
  };

  if (!d) return err ? <p className="mt-8 text-sm text-rose-400">{err}</p> : null;

  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">🛡️ Moderation</h2>
      <p className="text-sm text-neutral-400">
        Everything here can be undone. Blocked users can still watch, but can’t post, review, like, follow or make films.
      </p>
      {d.needsSql && <p className="mt-2 rounded bg-amber-500/10 p-2 text-sm text-amber-200">Run supabase/15_moderation.sql first.</p>}

      <form onSubmit={(e) => { e.preventDefault(); load(q); }} className="mt-4 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a user by username" maxLength={20}
          className="flex-1 rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2" />
        <button className="rounded bg-neutral-700 px-4 py-2 text-sm font-semibold">Search</button>
      </form>
      {d.found.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {d.found.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 rounded bg-neutral-800 px-3 py-2">
              <Link href={`/m/${u.handle}`} className="font-semibold hover:underline">@{u.handle}</Link>
              <span className="text-neutral-400">{u.name}</span>
              <span className="flex-1" />
              {u.banned_at ? (
                <span className="text-xs text-rose-300">Blocked</span>
              ) : (
                <ConfirmButton label="Block" question={`Block @${u.handle}?`} confirmLabel="Block"
                  option={{ label: "also hide all their films and reviews", default: true }}
                  onConfirm={(purge) => act({ action: "ban", user_id: u.id, purge })} />
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">Blocked users ({d.banned.length})</p>
          {d.banned.length === 0 ? <p className="mt-1 text-sm text-neutral-500">Nobody is blocked.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {d.banned.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-2 rounded bg-neutral-800 px-3 py-2">
                  <Link href={u.handle ? `/m/${u.handle}` : "#"} className="font-semibold hover:underline">{u.handle ? `@${u.handle}` : u.name ?? "user"}</Link>
                  <span className="text-xs text-neutral-500">{date(u.banned_at)}</span>
                  <span className="flex-1" />
                  <ConfirmButton label="Unblock" question="Unblock?" confirmLabel="Unblock"
                    option={{ label: "restore their hidden content", default: true }}
                    onConfirm={(restore) => act({ action: "unban", user_id: u.id, restore })} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold">Removed films ({d.hiddenVideos.length})</p>
          {d.hiddenVideos.length === 0 ? <p className="mt-1 text-sm text-neutral-500">None.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {d.hiddenVideos.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-2 rounded bg-neutral-800 px-3 py-2">
                  <span className="font-semibold">{v.title}</span>
                  <span className="text-xs text-neutral-400">{v.maker} · {date(v.hidden_at)}</span>
                  <span className="flex-1" />
                  <button onClick={() => act({ action: "restore_video", video_id: v.id })} className="text-xs text-emerald-400 underline">Restore</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold">Removed reviews ({d.hiddenReviews.length})</p>
          {d.hiddenReviews.length === 0 ? <p className="mt-1 text-sm text-neutral-500">None.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {d.hiddenReviews.map((r) => (
                <li key={`${r.user_id}-${r.video_id}`} className="rounded bg-neutral-800 px-3 py-2">
                  <p className="text-xs text-neutral-400">{r.user} on “{r.title}” · ★ {r.cijfer}</p>
                  <p className="line-clamp-2">{r.comment}</p>
                  <button onClick={() => act({ action: "restore_review", user_id: r.user_id, video_id: r.video_id })} className="text-xs text-emerald-400 underline">Restore</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold">Latest reviews</p>
          {d.recentReviews.length === 0 ? <p className="mt-1 text-sm text-neutral-500">No reviews yet.</p> : (
            <ul className="mt-2 max-h-96 space-y-1 overflow-y-auto text-sm">
              {d.recentReviews.map((r) => (
                <li key={`${r.user_id}-${r.video_id}`} className="rounded bg-neutral-800 px-3 py-2">
                  <p className="text-xs text-neutral-400">
                    {r.user} on <Link href={`/v/${r.video_id}`} className="underline">“{r.title}”</Link> · ★ {r.cijfer}
                  </p>
                  <p className="line-clamp-3">{r.comment}</p>
                  <div className="mt-1 flex flex-wrap gap-3">
                    <ConfirmButton label="Remove" question="Remove this review?" confirmLabel="Remove"
                      onConfirm={() => act({ action: "hide_review", user_id: r.user_id, video_id: r.video_id })} />
                    <ConfirmButton label="Block user" question="Block this user?" confirmLabel="Block"
                      option={{ label: "also hide all their films and reviews", default: true }}
                      onConfirm={(purge) => act({ action: "ban", user_id: r.user_id, purge })} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
