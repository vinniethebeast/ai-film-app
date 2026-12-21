import { describe, firstClip, seoAll, seoMaker, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

// RSS-feed met de nieuwste films en afleveringen (feedlezers, aggregators, automatisch posten via Zapier/IFTTT).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

// ?maker=handle: alleen de films van één maker (volgen in een feedlezer).
export async function GET(req: Request) {
  const handle = new URL(req.url).searchParams.get("maker");
  const maker = handle ? await seoMaker(handle) : null;
  if (handle && !maker) return new Response("Not found", { status: 404 });
  const videos = maker ? [...maker.films].sort((a, b) => b.created_at.localeCompare(a.created_at)) : (await seoAll()).videos;
  const name = maker ? maker.name || `@${maker.handle}` : null;
  const self = maker ? `${SITE_URL}/feed.xml?maker=${encodeURIComponent(maker.handle)}` : `${SITE_URL}/feed.xml`;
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
<title>${name ? `${esc(name)} on Seedreel` : "Seedreel – new AI films"}</title>
<link>${maker ? `${SITE_URL}/@${maker.handle}` : SITE_URL}</link>
<atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>
<description>${name ? `New AI films by ${esc(name)} on Seedreel.` : "The newest AI films and series on Seedreel."}</description>
<language>en</language>
${items.join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
}
