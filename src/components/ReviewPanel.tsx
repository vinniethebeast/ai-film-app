"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { actions, useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import ConfirmButton from "@/components/ConfirmButton";
import { isAdminId, modAction } from "@/lib/mod-client";
import { statsForVideos } from "@/lib/stats";
import { deelscores, formatScore, type Video } from "@/lib/data";

export type Rateable = Pick<Video, "id" | "publiek" | "kenner" | "stemmen">;
type Review = {
  user_id: string;
  cijfer: number;
  comment: string;
  created_at: string;
  profiles: { name: string | null; handle: string | null } | null;
};

const MIN = 20;

export function Stars({ value, size = "text-base" }: { value: number; size?: string }) {
  return (
    <span className={`${size} tracking-tight`} aria-label={`${formatScore(value)} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={value >= i - 0.25 ? "text-amber-400" : value >= i - 0.75 ? "text-amber-400/60" : "text-neutral-700"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          onClick={() => onChange(n)}
          className={`h-9 min-w-9 rounded px-2 text-sm font-bold transition ${
            n === value ? "bg-amber-400 text-black" : "bg-neutral-800 hover:bg-neutral-700"
          }`}
        >
          {n}★
        </button>
      ))}
    </div>
  );
}

export default function ReviewPanel({ video }: { video: Rateable }) {
  const { user } = useUser();
  const s = useStore();
  const mine = s.ratings[video.id];
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sort, setSort] = useState<"new" | "high" | "low">("new");
  const [all, setAll] = useState(false);
  const [kenner, setKenner] = useState(video.kenner);
  const [open, setOpen] = useState(false);
  const [cijfer, setCijfer] = useState(-1);
  const [comment, setComment] = useState("");
  const [deel, setDeel] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb
      .from("ratings")
      .select("user_id,cijfer,comment,created_at,profiles(name,handle)")
      .eq("video_id", video.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setReviews((data ?? []) as unknown as Review[]);
    if (!video.stemmen) statsForVideos([video.id]).then((st) => setKenner(st[video.id].kenner));
  }, [video.id, video.stemmen]);

  useEffect(() => {
    // load() zet pas state na het ophalen (async), dus geen cascade
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const sum = video.publiek * video.stemmen + reviews.reduce((t, r) => t + r.cijfer, 0);
  const stemmen = video.stemmen + reviews.length;
  const publiek = stemmen ? sum / stemmen : 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (cijfer < 0) return setError("Pick a number of stars.");
    if (comment.trim().length < MIN) return setError(`Explain your rating in at least ${MIN} characters.`);
    setBusy(true);
    const err = await actions.rate(video.id, { cijfer, comment: comment.trim(), deel });
    setBusy(false);
    if (err) return setError(err);
    setOpen(false);
    setError("");
    load();
  }

  function startEdit() {
    setCijfer(mine?.cijfer ?? -1);
    setComment(mine?.comment ?? "");
    setDeel(mine?.deel ?? {});
    setOpen(true);
  }

  return (
    <div className="rounded-lg bg-neutral-900 p-4">
      <div className="flex flex-wrap items-center gap-8">
        <Score label="Audience" value={publiek} sub={`${stemmen.toLocaleString("en-US")} reviews`} />
        <Score label="Experts" value={kenner} sub="viewers with 5+ reviews" />
        <div className="ml-auto">
          {!user ? (
            <Link href="/login" className="rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
              ★ Log in to rate
            </Link>
          ) : (
            !open && (
              <button onClick={startEdit} className="rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
                {mine ? "Edit your review" : "★ Rate this film"}
              </button>
            )
          )}
        </div>
      </div>

      {open && (
        <form onSubmit={save} className="mt-5 space-y-4 border-t border-neutral-800 pt-4">
          <div>
            <p className="mb-2 font-semibold">How many stars?</p>
            <StarInput value={cijfer} onChange={setCijfer} />
          </div>
          <div>
            <p className="mb-2 font-semibold">
              Why? <span className="text-sm font-normal text-neutral-400">(required, min. {MIN} characters)</span>
            </p>
            <textarea
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you like or dislike about the story, visuals or sound?"
              className="w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2 min-h-20 max-h-80 [field-sizing:content]"
            />
            <p className={`text-xs ${comment.trim().length >= MIN ? "text-emerald-400" : "text-neutral-500"}`}>
              {comment.trim().length}/{MIN}
            </p>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-400">Detailed scores (optional)</summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {deelscores.map((d) => (
                <div key={d}>
                  <p className="mb-1 text-neutral-400">{d}</p>
                  <StarInput value={deel[d] ?? -1} onChange={(n) => setDeel({ ...deel, [d]: n })} />
                </div>
              ))}
            </div>
          </details>
          <div className="flex items-center gap-4">
            <button disabled={busy} className="rounded-full bg-rose-600 px-6 py-2 font-bold disabled:opacity-40">
              Post
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-neutral-400 underline">
              Cancel
            </button>
          </div>
          {error && <p className="text-sm text-rose-400">{error}</p>}
        </form>
      )}

      <div className="mt-6 border-t border-neutral-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">Reviews{reviews.length > 0 && <span className="ml-1 text-neutral-500">({reviews.length})</span>}</h3>
          {reviews.length >= 3 && (
            <div className="flex gap-1 text-xs" role="group" aria-label="Sort reviews">
              {([["new", "Newest"], ["high", "Highest"], ["low", "Lowest"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k}
                  className={`rounded px-2 py-1 ${sort === k ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>{l}</button>
              ))}
            </div>
          )}
        </div>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">No reviews yet. Be the first!</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {[...reviews]
              .sort((a, b) => sort === "high" ? b.cijfer - a.cijfer : sort === "low" ? a.cijfer - b.cijfer : Date.parse(b.created_at) - Date.parse(a.created_at))
              .slice(0, all ? undefined : 5)
              .map((r) => (
              <li key={r.user_id} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {r.profiles?.handle ? (
                    <Link href={`/m/${r.profiles.handle}`} className="font-semibold hover:underline">
                      {r.profiles.name || r.profiles.handle}
                    </Link>
                  ) : (
                    <span className="font-semibold">{r.profiles?.name || "Viewer"}</span>
                  )}
                  <Stars value={r.cijfer} />
                  <span className="text-xs text-neutral-500">{new Date(r.created_at).toLocaleDateString("en-US")}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-neutral-300">{r.comment}</p>
                {isAdminId(user?.id) && r.user_id !== user?.id && (
                  <div className="mt-1 flex flex-wrap items-center gap-3">
                    <ConfirmButton label="Remove review" question="Remove this review?" confirmLabel="Remove"
                      onConfirm={async () => {
                        const e = await modAction({ action: "hide_review", user_id: r.user_id, video_id: video.id });
                        if (!e) load();
                        return e;
                      }} />
                    <ConfirmButton label="Block user" question="Block this user?" confirmLabel="Block"
                      option={{ label: "also hide all their films and reviews", default: true }}
                      onConfirm={async (purge) => {
                        const e = await modAction({ action: "ban", user_id: r.user_id, purge });
                        if (!e) load();
                        return e;
                      }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {!all && reviews.length > 5 && (
          <button onClick={() => setAll(true)} className="mt-4 text-sm font-semibold text-neutral-300 underline hover:text-white">
            Show all {reviews.length} reviews
          </button>
        )}
      </div>
    </div>
  );
}

function Score({ label, value, sub }: { label: string; value: number; sub: string }) {
  const has = Number.isFinite(value) && value > 0;
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-neutral-400">{label}</p>
      <div className="flex items-baseline gap-2">
        <p className="text-3xl font-black">{has ? formatScore(value) : "–"}</p>
        {has && <Stars value={value} size="text-lg" />}
      </div>
      <p className="text-xs text-neutral-500">{sub}</p>
    </div>
  );
}
