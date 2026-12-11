import { Suspense } from "react";
import type { Metadata } from "next";
import MakerProfile from "@/components/pages/MakerProfile";
import { seoMaker, stillOf } from "@/lib/server/seo";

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
    alternates: { canonical: `/@${m.handle}` },
    openGraph: { type: "profile", title, description, url: `/@${m.handle}`, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default function Page() {
  return (
    <Suspense>
      <MakerProfile />
    </Suspense>
  );
}
