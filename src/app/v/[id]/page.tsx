import type { Metadata } from "next";
import { Suspense } from "react";
import CommunityWatch from "@/components/pages/CommunityWatch";
import { describe, firstClip, lengthOf, seoVideo, stillOf } from "@/lib/server/seo";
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
    alternates: { canonical: `/v/${v.id}` },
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
    embedUrl: `${SITE_URL}/v/${v.id}`,
    interactionStatistic: { "@type": "InteractionCounter", interactionType: { "@type": "WatchAction" }, userInteractionCount: v.views ?? 0 },
    ...(v.profiles?.handle ? { creator: { "@type": "Person", name: v.profiles.name || v.profiles.handle, url: `${SITE_URL}/@${v.profiles.handle}` } } : {}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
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
