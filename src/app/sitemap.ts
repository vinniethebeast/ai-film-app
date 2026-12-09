import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { describe, lengthOf, seoAll, stillOf } from "@/lib/server/seo";

// Sitemap met video-informatie, zodat Google films en series vindt (1 uur gecachet).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { videos, series } = await seoAll();
  const fixed = ["", "/series", "/films", "/challenge", "/ranglijsten", "/links", "/creators", "/brands"].map((p) => ({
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
              player_loc: `${SITE_URL}/v/${v.id}`,
              duration: lengthOf(v),
              view_count: v.views ?? 0,
              publication_date: v.created_at,
              family_friendly: "yes" as const,
            }],
          }
        : {}),
    };
  });
  return [...fixed, ...seriesUrls, ...videoUrls];
}
