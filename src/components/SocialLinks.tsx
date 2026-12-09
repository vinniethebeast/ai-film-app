import { MAIN_LABEL } from "@/lib/awards";
// Toont de gekoppelde studio-accounts van een maker.
export type Socials = { tiktok?: string; instagram?: string; youtube?: string };

const NET: { key: keyof Socials; label: string; url: (h: string) => string }[] = [
  { key: "tiktok", label: "TikTok", url: (h) => `https://www.tiktok.com/@${h}` },
  { key: "instagram", label: "Instagram", url: (h) => `https://www.instagram.com/${h}` },
  { key: "youtube", label: "YouTube", url: (h) => `https://www.youtube.com/@${h}` },
];

export const cleanHandle = (s: string) => s.trim().replace(/^https?:\/\/[^/]+\//, "").replace(/^@/, "").replace(/[^\w.]/g, "").slice(0, 40);

export default function SocialLinks({ socials, small }: { socials?: Socials | null; small?: boolean }) {
  const list = NET.filter((n) => socials?.[n.key]);
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((n) => (
        <a key={n.key} href={n.url(socials![n.key]!)} target="_blank" rel="noopener noreferrer"
          className={`rounded-full bg-neutral-800 hover:bg-neutral-700 ${small ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm"}`}>
          {n.label} @{socials![n.key]}
        </a>
      ))}
    </div>
  );
}

// Kant-en-klare caption voor een post op socials.
export function caption(o: { title: string; maker?: string | null; studio?: string | null; link: string; theme?: string | null; featured?: boolean; award?: string | null }) {
  const tag = (o.theme ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return [
    `${o.title} 🎬`,
    o.award ? `🏆 ${o.award} on Seedreel` : "",
    o.featured ? `Featured film by ${o.studio ? "@" + o.studio : o.maker ?? "a Seedreel maker"}` : o.studio ? `By @${o.studio}` : o.maker ? `By ${o.maker}` : "",
    `Watch the full film on Seedreel 👉 ${o.link}`,
    `🏆 Post your best AI video free on Seedreel and win ${MAIN_LABEL} 👉 link in bio`,
    ["#aifilm", "#aishortfilm", "#aicinema", "#seedreel", tag && `#${tag}`].filter(Boolean).join(" "),
  ].filter(Boolean).join("\n");
}
