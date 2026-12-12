import type { Metadata } from "next";
import { Suspense } from "react";
import SeriesView from "@/components/pages/SeriesView";
import { seoSeries, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata(props: PageProps<"/serie/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const s = await seoSeries(id);
  if (!s) return { title: "Seedreel" };
  const title = `${s.title} – AI series on Seedreel`;
  const n = s.eps.length;
  const description = (s.description?.trim() || `Watch ${s.title} free on Seedreel${n ? `: ${n} episode${n === 1 ? "" : "s"}` : ""}.`).slice(0, 300);
  const image = s.eps.map(stillOf).find(Boolean);
  return {
    title,
    description,
    alternates: { canonical: `/serie/${s.id}` },
    openGraph: { type: "video.tv_show", title, description, url: `/serie/${s.id}`, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}

// Gestructureerde gegevens (TVSeries met afleveringen) voor Google.
async function SeriesLd({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await seoSeries(id);
  if (!s) return null;
  const image = s.eps.map(stillOf).find(Boolean);
  const ld = {
    "@context": "https://schema.org",
    "@type": "TVSeries",
    name: s.title,
    ...(s.description ? { description: s.description } : {}),
    url: `${SITE_URL}/serie/${s.id}`,
    ...(image ? { image } : {}),
    numberOfEpisodes: s.eps.length,
    episode: s.eps.slice(0, 50).map((e) => ({
      "@type": "TVEpisode",
      name: e.title,
      url: `${SITE_URL}/v/${e.id}`,
      ...(e.episode ? { episodeNumber: e.episode } : {}),
      ...(e.season ? { partOfSeason: { "@type": "TVSeason", seasonNumber: e.season } } : {}),
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}

export default function Page(props: PageProps<"/serie/[id]">) {
  return (
    <>
      <Suspense>
        <SeriesView />
      </Suspense>
      <Suspense>
        <SeriesLd params={props.params} />
      </Suspense>
    </>
  );
}
