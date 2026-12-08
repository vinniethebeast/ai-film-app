"use client";

import Link from "next/link";
import VideoCard from "@/components/VideoCard";
import { videos, getMaker } from "@/lib/data";
import { useStore } from "@/lib/store";

export default function MijnLijst() {
  const s = useStore();
  const saved = videos.filter((v) => s.saved.includes(v.id));
  const fromFollowed = videos.filter((v) => s.following.includes(v.maker));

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

      <h2 className="mt-12 text-2xl font-black">Van makers die je volgt</h2>
      {fromFollowed.length === 0 ? (
        <p className="mt-4 text-neutral-400">Je volgt nog niemand.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-neutral-400">{s.following.map((h) => getMaker(h)?.name).join(", ")}</p>
          <div className="mt-6 flex flex-wrap gap-6">{fromFollowed.map((v) => <VideoCard key={v.id} video={v} />)}</div>
        </>
      )}
    </main>
  );
}
