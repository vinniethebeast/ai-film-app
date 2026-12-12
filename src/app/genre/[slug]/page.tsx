import { Suspense } from "react";
import type { Metadata } from "next";
import GenreView from "@/components/pages/GenreView";
import { genreBySlug } from "@/lib/genres";

export async function generateMetadata(props: PageProps<"/genre/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const g = genreBySlug(slug);
  if (!g) return { title: "Seedreel" };
  return {
    title: `${g} AI films and series – Seedreel`,
    description: `Watch the best ${g.toLowerCase()} AI films and series free on Seedreel, made by AI filmmakers.`,
    alternates: { canonical: `/genre/${slug}` },
  };
}

export default function Page() {
  return (
    <Suspense>
      <GenreView />
    </Suspense>
  );
}
