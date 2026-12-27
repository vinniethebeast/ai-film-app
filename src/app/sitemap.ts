import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { describe, lengthOf, seoAll, stillOf } from "@/lib/server/seo";
import { GENRES, genreSlug } from "@/lib/genres";

// Sitemap met video-informatie, zodat Google films en series vindt (1 uur gecachet).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { videos, series } = await seoAll();
  const fixed = ["", "/series", "/films", "/challenge", "/ranglijsten", "/links", "/creators", "/brands", "/upload", "/studio"].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: "daily" as const,
    priority: p === "" ? 1 : 0.7,
  }));
  const seriesUrls = series.map((s) => ({ url: `${SITE_URL}/serie/${s.id}`, lastModified: s.created_at, changeFrequency: "weekly" as const, priority: 0.8 }));
  const videoUrls = videos.map((v) => {
    const thumb = stillOf(v);
    return {
      url: `${SITE_URL}/v/${v.id}`,
      lastModified: v.created_at,
      changeFrequency: "weekly" as const,
      priority: 0.6,
      ...(thumb
        ? {
            videos: [{
              title: v.title,
              thumbnail_loc: thumb,
              description: describe(v),
              player_loc: `${SITE_URL}/embed/${v.id}`,
              ...(v.video_url ? { content_loc: v.video_url } : {}),
              duration: lengthOf(v),
              view_count: v.views ?? 0,
              publication_date: v.created_at,
              family_friendly: "yes" as const,
            }],
          }
        : {}),
    };
  });
  // Makers met minstens één film: hun profiel (/@handle) is ook een goede landingspagina.
  const makers = new Map<string, string>();
  for (const v of videos) {
    const h = v.profiles?.handle;
    if (h && (!makers.has(h) || makers.get(h)! < v.created_at)) makers.set(h, v.created_at);
  }
  const makerUrls = [...makers].map(([h, at]) => ({ url: `${SITE_URL}/@${h}`, lastModified: at, changeFrequency: "weekly" as const, priority: 0.5 }));
  const genreUrls = GENRES.filter((g) => videos.some((v) => v.theme === g))
    .map((g) => ({ url: `${SITE_URL}/genre/${genreSlug(g)}`, changeFrequency: "daily" as const, priority: 0.6 }));
  return [...fixed, ...genreUrls, ...seriesUrls, ...videoUrls, ...makerUrls];
}
