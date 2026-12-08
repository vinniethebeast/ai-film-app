"use client";

import { useState } from "react";
import Link from "next/link";
import { videos, makers, themes, getMaker, formatScore, formatViews, posterSrc, videosByMaker } from "@/lib/data";

export default function Ranglijsten() {
  const [thema, setThema] = useState<string | undefined>();
  const list = videos
    .filter((v) => !thema || v.theme === thema)
    .sort((a, b) => b.kenner + b.publiek - (a.kenner + a.publiek));

  const makerRank = makers
    .map((m) => {
      const vs = videosByMaker(m.handle);
      const avg = vs.reduce((s, v) => s + (v.publiek + v.kenner) / 2, 0) / vs.length;
      return { m, avg, views: vs.reduce((s, v) => s + v.views, 0) };
    })
    .sort((a, b) => b.avg - a.avg);

  const tab = (label: string, value?: string) => (
    <button
      key={label}
      onClick={() => setThema(value)}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${thema === value ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}
    >
      {label}
    </button>
  );

  return (
    <main className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-8 md:px-8 lg:grid-cols-[2fr_1fr]">
      <section>
        <h1 className="text-3xl font-black">Beste films</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {tab("Alles")}
          {themes.map((t) => tab(t, t))}
        </div>
        <ol className="mt-6 space-y-3">
          {list.map((v, i) => (
            <li key={v.id}>
              <Link href={`/watch/${v.id}`} className="flex items-center gap-4 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                <span className={`w-8 text-center text-2xl font-black ${i < 3 ? "text-rose-500" : "text-neutral-500"}`}>{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={posterSrc(v)} alt="" className="aspect-video w-28 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{v.title}</p>
                  <p className="truncate text-sm text-neutral-400">{getMaker(v.maker)?.name} · {v.theme} · {formatViews(v.views)}</p>
                </div>
                <div className="text-right text-sm">
                  <p><span className="text-neutral-400">Publiek</span> <b>{formatScore(v.publiek)}</b></p>
                  <p><span className="text-neutral-400">Kenner</span> <b>{formatScore(v.kenner)}</b></p>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <aside>
        <h2 className="text-2xl font-black">Top makers</h2>
        <ol className="mt-4 space-y-3">
          {makerRank.map(({ m, avg, views }, i) => (
            <li key={m.handle}>
              <Link href={`/maker/${m.handle}`} className="flex items-center gap-3 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                <span className="w-6 text-center text-xl font-black text-neutral-500">{i + 1}</span>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 font-bold">{m.name[0]}</div>
                <div className="flex-1">
                  <p className="font-semibold">{m.name}</p>
                  <p className="text-xs text-neutral-400">{m.level} · {formatViews(views)}</p>
                </div>
                <b>{formatScore(avg)}</b>
              </Link>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}
