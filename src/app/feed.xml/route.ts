import { describe, firstClip, seoAll, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

// RSS-feed met de nieuwste films en afleveringen (feedlezers, aggregators, automatisch posten via Zapier/IFTTT).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

export async function GET() {
  const { videos } = await seoAll();
  const items = videos.slice(0, 50).map((v) => {
    const url = `${SITE_URL}/v/${v.id}`;
    const img = stillOf(v);
    const clip = firstClip(v);
    const by = v.profiles?.name || v.profiles?.handle;
    return `<item>
<title>${esc(v.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${new Date(v.created_at).toUTCString()}</pubDate>
${by ? `<dc:creator>${esc(by)}</dc:creator>` : ""}
${v.theme ? `<category>${esc(v.theme)}</category>` : ""}
<description>${esc(describe(v))}</description>
${img ? `<media:thumbnail url="${esc(img)}"/>` : ""}
${clip ? `<enclosure url="${esc(clip)}" type="video/mp4" length="0"/>` : ""}
</item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>Seedreel – new AI films</title>
<link>${SITE_URL}</link>
<atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
<description>The newest AI films and series on Seedreel.</description>
<language>en</language>
${items.join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
}
