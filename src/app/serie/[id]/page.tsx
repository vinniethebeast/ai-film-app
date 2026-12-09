import type { Metadata } from "next";
import { Suspense } from "react";
import SeriesView from "@/components/pages/SeriesView";
import { seoSeries, stillOf } from "@/lib/server/seo";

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

export default function Page() {
  return (
    <Suspense>
      <SeriesView />
    </Suspense>
  );
}
