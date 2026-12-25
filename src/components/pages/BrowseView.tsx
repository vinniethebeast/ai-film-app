"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Billboard from "@/components/browse/Billboard";
import TitleCard from "@/components/browse/TitleCard";
import TitleRow from "@/components/browse/TitleRow";
import { byNewest, byPopular, useCatalog, type Title } from "@/lib/catalog";
import { GENRES, genreSlug } from "@/lib/genres";

export function Chips({ items }: { items: { label: string; href: string; on: boolean; count?: number }[] }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
      {items.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          scroll={false}
          aria-current={c.on ? "page" : undefined}
          className={`shrink-0 rounded-full border px-3.5 py-1 text-sm font-semibold transition ${
            c.on ? "border-white bg-white text-black" : "border-white/25 text-neutral-200 hover:border-white/60"
          }`}
        >
          {c.label}
          {c.count !== undefined && <span className={`ml-1.5 text-xs ${c.on ? "text-neutral-600" : "text-neutral-500"}`}>{c.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function Grid({ items, loading = false, onRemove, removeLabel }: { items: Title[]; loading?: boolean; onRemove?: (t: Title) => void; removeLabel?: string }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 md:gap-x-3 lg:grid-cols-4 xl:grid-cols-5">
      {loading
        ? Array.from({ length: 10 }, (_, i) => <div key={i} className="aspect-video animate-pulse rounded-md bg-neutral-800/80" />)
        : items.map((t) => <TitleCard key={t.key} t={t} grid onRemove={onRemove ? () => onRemove(t) : undefined} removeLabel={removeLabel} />)}
    </div>
  );
}

const genresIn = (list: Title[]) => {
  const n: Record<string, number> = {};
  list.forEach((t) => (n[t.genre] = (n[t.genre] ?? 0) + 1));
  const known = GENRES as readonly string[];
  return [...known, ...Object.keys(n).filter((g) => !known.includes(g)).sort()].filter((g) => n[g]).map((g) => ({ genre: g, count: n[g] }));
};

// Overzicht "Series" of "Films": uitgelichte titel, genre-knoppen, sorteren en een raster.
export default function BrowseView({ kind }: { kind: "series" | "films" }) {
  const cat = useCatalog();
  const sp = useSearchParams();
  const slug = sp.get("genre") ?? "";
  const sort = sp.get("sort") === "new" ? "new" : "popular";
  const base = kind === "series" ? "/series" : "/films";
  const name = kind === "series" ? "Series" : "Films";

  const list = cat ? (kind === "series" ? cat.series : cat.films) : [];
  const genres = genresIn(list);
  const genre = genres.find((g) => genreSlug(g.genre) === slug)?.genre ?? null;
  const shown = list.filter((t) => !genre || t.genre === genre).sort(sort === "new" ? byNewest : byPopular);
  const url = (g: string | null, s: string) => {
    const q = new URLSearchParams();
    if (g) q.set("genre", genreSlug(g));
    if (s === "new") q.set("sort", "new");
    const qs = q.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const teasers = cat ? cat.teasers.filter((t) => !genre || t.genre === genre) : [];

  return (
    <main className="pb-20">
      <Billboard heading="h2" t={cat ? shown[0] ?? null : null} eyebrow={genre ? `${genre} · ${name}` : `Top ${kind === "series" ? "series" : "film"}`} />
      <div className="relative z-10 md:-mt-[5vw]">
        <section className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-black md:text-4xl">{genre ? `${genre} ${kind === "series" ? "series" : "films"}` : name}</h1>
            <div className="flex rounded-full border border-white/15 p-0.5 text-sm">
              {(["popular", "new"] as const).map((s) => (
                <Link
                  key={s}
                  href={url(genre, s)}
                  scroll={false}
                  className={`rounded-full px-3 py-1 font-semibold ${sort === s ? "bg-white text-black" : "text-neutral-300 hover:text-white"}`}
                >
                  {s === "popular" ? "Popular" : "New"}
                </Link>
              ))}
            </div>
          </div>
          {genres.length > 1 && (
            <div className="mt-3">
              <Chips
                items={[
                  { label: "All", href: url(null, sort), on: !genre, count: list.length },
                  ...genres.map((g) => ({ label: g.genre, href: url(g.genre, sort), on: g.genre === genre, count: g.count })),
                ]}
              />
            </div>
          )}
          {!cat ? (
            <Grid items={[]} loading />
          ) : shown.length ? (
            <Grid items={shown} />
          ) : (
            <p className="mt-6 text-neutral-400">
              No {name.toLowerCase()} here yet.{" "}
              <Link href={base} className="underline">
                See all {name.toLowerCase()}
              </Link>
              {" "}or <Link href="/upload" className="font-semibold text-[#C6FF3D] underline">post yours</Link>.
            </p>
          )}
        </section>
        {kind === "series" && (
          <TitleRow title="Vote: which episode gets made?" items={teasers} hint="Teasers for episodes that don’t exist yet." />
        )}
      </div>
    </main>
  );
}
