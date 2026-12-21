import { Suspense } from "react";
import type { Metadata } from "next";
import MakerProfile from "@/components/pages/MakerProfile";
import { seoMaker, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

// Link-preview voor een makersprofiel (wordt veel gedeeld in bio's en DM's).
export async function generateMetadata(props: PageProps<"/m/[handle]">): Promise<Metadata> {
  const { handle } = await props.params;
  const m = await seoMaker(decodeURIComponent(handle));
  if (!m) return { title: "Seedreel" };
  const name = m.name || `@${m.handle}`;
  const n = m.films.length;
  const title = `${name} (@${m.handle}) – AI filmmaker on Seedreel`;
  const description = (m.bio?.trim() || `Watch ${n ? `${n}${n >= 12 ? "+" : ""} AI film${n === 1 ? "" : "s"}` : "AI films"} by ${name} free on Seedreel.`).slice(0, 300);
  const image = m.films.map(stillOf).find(Boolean) ?? m.avatar_url ?? undefined;
  return {
    title,
    description,
    alternates: { canonical: `/@${m.handle}`, types: { "application/rss+xml": [{ url: `/feed.xml?maker=${encodeURIComponent(m.handle)}`, title: `${name} on Seedreel` }] } },
    openGraph: { type: "profile", title, description, url: `/@${m.handle}`, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}

// Gestructureerde gegevens (ProfilePage + Person met films): makers vindbaar op naam in Google.
async function MakerLd({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const m = await seoMaker(decodeURIComponent(handle));
  if (!m) return null;
  const url = `${SITE_URL}/@${m.handle}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: m.name || m.handle,
      alternateName: `@${m.handle}`,
      url,
      ...(m.bio ? { description: m.bio.slice(0, 300) } : {}),
      ...(m.avatar_url ? { image: m.avatar_url } : {}),
    },
    hasPart: m.films.slice(0, 12).map((f) => ({ "@type": "VideoObject", name: f.title, url: `${SITE_URL}/v/${f.id}`, uploadDate: f.created_at, ...(stillOf(f) ? { thumbnailUrl: stillOf(f) } : {}) })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}

export default function Page(props: PageProps<"/m/[handle]">) {
  return (
    <>
      <Suspense>
        <MakerProfile />
      </Suspense>
      <Suspense>
        <MakerLd params={props.params} />
      </Suspense>
    </>
  );
}
