"use client";

import Link from "next/link";
import VideoCard from "@/components/VideoCard";
import { videos } from "@/lib/data";
import FollowingRow from "@/components/FollowingRow";
import { useStore } from "@/lib/store";

export default function MijnLijst() {
  const s = useStore();
  const saved = videos.filter((v) => s.saved.includes(v.id));

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 md:px-8">
      <h1 className="text-3xl font-black">Mijn lijst</h1>
      {saved.length === 0 ? (
        <p className="mt-4 text-neutral-400">
          Nog niets opgeslagen. Klik op <b>+ Mijn lijst</b> bij een film. <Link href="/" className="underline">Naar ontdekken</Link>
        </p>
      ) : (
        <div className="mt-6 flex flex-wrap gap-6">{saved.map((v) => <VideoCard key={v.id} video={v} />)}</div>
      )}

      <div className="-mx-4 md:-mx-8">
        <FollowingRow />
      </div>
      {s.following.length === 0 && <p className="mt-8 text-neutral-400">Je volgt nog niemand. Klik op <b>Volgen</b> bij een maker.</p>}
    </main>
  );
}
