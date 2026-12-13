"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import TitleCard from "@/components/browse/TitleCard";
import { byPopular, useCatalog, type Title } from "@/lib/catalog";
import { genreSlug } from "@/lib/genres";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Zoeken in titels, makers, genres en beschrijvingen (alles uit de catalogus, in de browser).
export default function SearchView() {
  const cat = useCatalog();
  const router = useRouter();
  const q0 = useSearchParams().get("q") ?? "";
  const [q, setQ] = useState(q0);

  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!cat || !words.length) return [];
    const score = (t: Title) => {
      const title = norm(t.title);
      const hay = norm(`${t.title} ${t.maker} ${t.makerHandle ?? ""} ${t.genre} ${t.seriesTitle ?? ""} ${t.description}`);
      if (!words.every((w) => hay.includes(w))) return 0;
      return (title.startsWith(words[0]) ? 3 : 0) + words.filter((w) => title.includes(w)).length + 1;
    };
    const seen = new Set<string>();
    return [...cat.all, ...Object.values(cat.byVideo)]
      .filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
      .map((t) => [t, score(t)] as const)
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1] || byPopular(a[0], b[0]))
      .slice(0, 60)
      .map(([t]) => t);
  }, [cat, q]);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-20 pt-6 md:px-8">
      <form
        onSubmit={(e) => { e.preventDefault(); router.replace(`/search?q=${encodeURIComponent(q.trim())}`, { scroll: false }); }}
        className="flex gap-2"
      >
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search films, series, creators or genres"
          className="w-full rounded-md bg-neutral-900 px-4 py-3 text-lg outline-none ring-[#C6FF3D] focus:ring-2"
        />
      </form>
      {!cat ? (
        <p className="mt-6 text-neutral-500">Loading…</p>
      ) : !q.trim() ? (
        <div className="mt-6">
          <p className="text-sm text-neutral-500">Or browse a genre</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {cat.genres.map((g) => (
              <Link key={g.genre} href={`/genre/${genreSlug(g.genre)}`} className="rounded-full border border-white/25 px-3.5 py-1 text-sm font-semibold hover:border-white/60">
                {g.genre} <span className="text-xs text-neutral-500">{g.count}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : results.length ? (
        <div className="mt-6 grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 md:gap-x-3 lg:grid-cols-4 xl:grid-cols-5">
          {results.map((t) => <TitleCard key={t.key} t={t} grid />)}
        </div>
      ) : (
        <p className="mt-6 text-neutral-400">
          Nothing found for “{q}”. <Link href="/studio" className="text-[#C6FF3D] underline">Make it yourself?</Link>
        </p>
      )}
    </main>
  );
}
