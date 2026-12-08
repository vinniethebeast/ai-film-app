"use client";

import { actions, useStore } from "@/lib/store";
import type { Video } from "@/lib/data";

const btn = "rounded-full px-4 py-2 text-sm font-semibold transition";

export default function InteractionBar({ video, hideFollow }: { video: Pick<Video, "id" | "likes" | "maker">; hideFollow?: boolean }) {
  const s = useStore();
  const vote = s.votes[video.id];
  const saved = s.saved.includes(video.id);
  const following = s.following.includes(video.maker);
  const likes = video.likes + (vote === 1 ? 1 : 0);

  return (
    <div className="flex flex-wrap gap-2">
      <button onClick={() => actions.vote(video.id, 1)} className={`${btn} ${vote === 1 ? "bg-rose-600" : "bg-neutral-800 hover:bg-neutral-700"}`}>
        👍 {likes.toLocaleString("nl-NL")}
      </button>
      <button onClick={() => actions.vote(video.id, -1)} className={`${btn} ${vote === -1 ? "bg-rose-600" : "bg-neutral-800 hover:bg-neutral-700"}`}>
        👎
      </button>
      <button onClick={() => actions.toggleSave(video.id)} className={`${btn} ${saved ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
        {saved ? "✓ Opgeslagen" : "+ Mijn lijst"}
      </button>
      {!hideFollow && <FollowButton handle={video.maker} following={following} />}
    </div>
  );
}

export function FollowButton({ handle, following }: { handle: string; following?: boolean }) {
  const s = useStore();
  const f = following ?? s.following.includes(handle);
  return (
    <button onClick={() => actions.toggleFollow(handle)} className={`${btn} ${f ? "bg-neutral-700" : "bg-rose-600 hover:bg-rose-500"}`}>
      {f ? "Volgend" : "Volgen"}
    </button>
  );
}
