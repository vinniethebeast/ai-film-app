"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import Billboard from "@/components/browse/Billboard";
import TitleRow from "@/components/browse/TitleRow";
import { Chips, Grid } from "@/components/pages/BrowseView";
import { useCatalog } from "@/lib/catalog";
import { genreBySlug, genreSlug } from "@/lib/genres";

// Genrepagina: uitgelichte titel, series-rij, teasers om op te stemmen en alle films in dit genre.
export default function GenreView() {
  const { slug } = useParams<{ slug: string }>();
  const cat = useCatalog();
  const genre = genreBySlug(slug) ?? cat?.genres.find((g) => genreSlug(g.genre) === slug)?.genre ?? null;
  const series = cat && genre ? cat.series.filter((t) => t.genre === genre) : [];
  const films = cat && genre ? cat.films.filter((t) => t.genre === genre) : [];
  const teasers = cat && genre ? cat.teasers.filter((t) => t.genre === genre) : [];
  const hero = series[0] ?? films[0] ?? null;
  if (!slug) return null; // verborgen (vorige pagina) terwijl een andere route open is

  if (cat && !genre)
    return (
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-10 md:px-8">
        <h1 className="text-3xl font-black">Genre not found</h1>
        <p className="mt-2 text-neutral-400">
          <Link href="/films" className="underline">Browse all films</Link> or <Link href="/series" className="underline">all series</Link>.
        </p>
      </main>
    );

  return (
    <main className="pb-20">
      {(!cat || hero) && <Billboard heading="h2" t={hero} eyebrow={genre ?? undefined} />}
      <div className={`relative z-10 ${hero ? "md:-mt-[5vw]" : "pt-6"}`}>
        <section className="mx-auto max-w-7xl px-4 md:px-8">
          <h1 className="text-3xl font-black md:text-4xl">{genre ?? " "}</h1>
          {cat && cat.genres.length > 1 && (
            <div className="mt-3">
              <Chips items={cat.genres.map((g) => ({ label: g.genre, href: `/genre/${genreSlug(g.genre)}`, on: g.genre === genre, count: g.count }))} />
            </div>
          )}
          {cat && !series.length && !films.length && (
            <p className="mt-6 text-neutral-400">
              Nothing in {genre} yet. <Link href="/films" className="underline">Browse all films</Link>
              {" "}or <Link href="/upload" className="font-semibold text-[#C6FF3D] underline">post the first {genre} video</Link>.
            </p>
          )}
        </section>
        <TitleRow title={`${genre ?? ""} series`} items={series} href={genre ? `/series?genre=${genreSlug(genre)}` : undefined} />
        <TitleRow title="Vote: which episode gets made?" items={teasers} />
        {(!cat || films.length > 0) && (
          <section className="mx-auto mt-6 max-w-7xl px-4 md:mt-8 md:px-8">
            <h2 className="text-lg font-bold md:text-xl">{genre} films</h2>
            <Grid items={films} loading={!cat} />
          </section>
        )}
      </div>
    </main>
  );
}
