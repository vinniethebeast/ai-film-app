import type { Metadata } from "next";
import { Suspense } from "react";
import CommunityWatch from "@/components/pages/CommunityWatch";
import { describe, firstClip, lengthOf, seoSeries, seoVideo, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

// Titel, beschrijving en beeld voor Google en link-previews.
export async function generateMetadata(props: PageProps<"/v/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const v = await seoVideo(id);
  if (!v) return { title: "Seedreel" };
  const title = `${v.title} – Seedreel`;
  const description = describe(v);
  const image = stillOf(v);
  const clip = firstClip(v);
  return {
    title,
    description,
    alternates: {
      canonical: `/v/${v.id}`,
      types: { "application/json+oembed": `/api/oembed?url=${encodeURIComponent(`${SITE_URL}/v/${v.id}`)}&format=json` },
    },
    openGraph: {
      type: "video.episode",
      title,
      description,
      url: `/v/${v.id}`,
      ...(image ? { images: [{ url: image }] } : {}),
      ...(clip ? { videos: [{ url: clip, type: "video/mp4" }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
    other: { "video:duration": String(lengthOf(v)) },
  };
}

// Gestructureerde gegevens (VideoObject): kans op videoresultaten in Google.
async function VideoLd({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await seoVideo(id);
  if (!v) return null;
  const image = stillOf(v);
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: describe(v),
    ...(image ? { thumbnailUrl: [image] } : {}),
    uploadDate: v.created_at,
    duration: `PT${lengthOf(v)}S`,
    embedUrl: `${SITE_URL}/embed/${v.id}`,
    ...(v.video_url ? { contentUrl: v.video_url } : {}),
    interactionStatistic: { "@type": "InteractionCounter", interactionType: { "@type": "WatchAction" }, userInteractionCount: v.views ?? 0 },
    ...(v.profiles?.handle ? { creator: { "@type": "Person", name: v.profiles.name || v.profiles.handle, url: `${SITE_URL}/@${v.profiles.handle}` } } : {}),
  };
  // Kruimelpad (Seedreel › Serie › Aflevering) voor afleveringen.
  const serie = v.series_id ? await seoSeries(v.series_id) : null;
  const crumbs = serie
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Series", item: `${SITE_URL}/series` },
          { "@type": "ListItem", position: 2, name: serie.title, item: `${SITE_URL}/serie/${serie.id}` },
          { "@type": "ListItem", position: 3, name: v.title, item: `${SITE_URL}/v/${v.id}` },
        ],
      }
    : null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs ? [ld, crumbs] : ld).replace(/</g, "\\u003c") }} />;
}

export default function Page(props: PageProps<"/v/[id]">) {
  return (
    <>
      <Suspense>
        <CommunityWatch />
      </Suspense>
      <Suspense>
        <VideoLd params={props.params} />
      </Suspense>
    </>
  );
}
