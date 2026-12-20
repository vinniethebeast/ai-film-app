import { NextResponse } from "next/server";
import { seoVideo, stillOf } from "@/lib/server/seo";
import { SITE_URL } from "@/lib/site";

// oEmbed: plak een Seedreel-link in WordPress, Notion, Discord enz. en de speler verschijnt vanzelf.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const m = (q.get("url") ?? "").match(/\/(?:v|embed)\/([0-9a-f-]{36})(?:[/?#]|$)/i);
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const v = await seoVideo(m[1]);
  if (!v) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const maxW = Number(q.get("maxwidth")) || 0;
  const width = Math.max(240, Math.min(maxW || 640, 1280));
  const height = Math.round((width * 9) / 16);
  const thumb = stillOf(v);
  const src = `${SITE_URL}/embed/${v.id}`;
  const safe = v.title.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return NextResponse.json(
    {
      version: "1.0",
      type: "video",
      provider_name: "Seedreel",
      provider_url: SITE_URL,
      title: v.title,
      ...(v.profiles?.handle ? { author_name: v.profiles.name || v.profiles.handle, author_url: `${SITE_URL}/@${v.profiles.handle}` } : {}),
      ...(thumb ? { thumbnail_url: thumb } : {}),
      width,
      height,
      html: `<iframe src="${src}" width="${width}" height="${height}" title="${safe} on Seedreel" style="border:0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`,
    },
    { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } },
  );
}
