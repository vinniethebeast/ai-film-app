"use client";

import { useEffect, useState } from "react";
import { shareUrl, track } from "@/lib/track";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import { renderVertical, type Clip } from "@/lib/vertical";
import { badgeFor } from "@/lib/parts";
import { caption as makeCaption, type Socials } from "@/components/SocialLinks";

type Props = {
  path: string; // bv. /v/123 of /serie/abc?trailer=1
  title: string;
  handle?: string | null; // maker, voor de profiellink
  target: string; // id voor de statistieken
  clips: Clip[]; // voor de 9:16 video
  kicker?: string;
  fit?: "cover" | "contain";
  label?: string;
  studio?: Socials | null; // studio-accounts van de maker
  maker?: string | null;
  theme?: string | null;
  featured?: boolean;
  award?: string | null; // bv. "Film of the Day"
  icon?: boolean; // alleen een rond deel-icoon
  at?: () => number; // huidige plek in de film: "Start at 1:23" aanbieden
};

const links: { id: string; name: string; href: (u: string, t: string) => string }[] = [
  { id: "whatsapp", name: "WhatsApp", href: (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}` },
  { id: "facebook", name: "Facebook", href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
  { id: "x", name: "X", href: (u, t) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}` },
  { id: "telegram", name: "Telegram", href: (u, t) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
  { id: "reddit", name: "Reddit", href: (u, t) => `https://www.reddit.com/submit?url=${encodeURIComponent(u)}&title=${encodeURIComponent(t)}` },
  { id: "email", name: "Email", href: (u, t) => `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(u)}` },
];

const uploads: { id: string; name: string; url: string }[] = [
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/upload" },
  { id: "instagram", name: "Instagram Reels", url: "https://www.instagram.com/" },
  { id: "youtube", name: "YouTube Shorts", url: "https://www.youtube.com/upload" },
];

export default function ShareSheet(p: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [at, setAt] = useState(0); // plek bij openen (seconden)
  const [fromAt, setFromAt] = useState(false);
  const show = () => {
    const t = Math.floor(p.at?.() ?? 0);
    setAt(t >= 5 ? t : 0);
    setFromAt(false);
    setOpen(true);
  };
  const path = fromAt && at ? `${p.path}${p.path.includes("?") ? "&" : "?"}t=${at}` : p.path;
  // Esc sluit het venster.
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const [progress, setProgress] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const profile = p.handle ? `${SITE_HOST}/@${p.handle}` : "";

  const text = `${p.title} on Seedreel`;
  const caption = (platform: string) =>
    makeCaption({
      title: p.title,
      maker: p.maker,
      studio: (platform === "tiktok" ? p.studio?.tiktok : platform === "instagram" ? p.studio?.instagram : platform === "youtube" ? p.studio?.youtube : null)
        ?? p.studio?.tiktok ?? p.studio?.instagram ?? p.studio?.youtube ?? null,
      link: shareUrl(path, platform, p.handle),
      theme: p.theme,
      featured: p.featured,
      award: p.award,
    });

  const copy = async (platform = "link") => {
    await navigator.clipboard.writeText(platform === "link" ? shareUrl(path, "link", p.handle) : caption(platform));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    track("share", { platform, target: p.target, by: p.handle });
  };

  // Insluitcode voor een eigen website (iframe 16:9).
  const [embedded, setEmbedded] = useState(false);
  const copyEmbed = async () => {
    const src = `${SITE_URL}${p.path.replace(/^\/v\//, "/embed/")}`;
    await navigator.clipboard.writeText(
      `<div style="position:relative;padding-top:56.25%"><iframe src="${src}" title="${p.title.replace(/"/g, "&quot;")} on Seedreel" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`,
    );
    setEmbedded(true);
    setTimeout(() => setEmbedded(false), 2000);
    track("share", { platform: "embed", target: p.target, by: p.handle });
  };

  const make = async () => {
    setErr("");
    setProgress(0);
    try {
      const { blob, ext } = await renderVertical({
        clips: p.clips,
        title: p.title,
        kicker: p.kicker,
        badge: badgeFor({ award: p.award }),
        link: profile || SITE_HOST,
        fit: p.fit ?? "contain",
        onProgress: setProgress,
      });
      const name = `${p.title.replace(/[^\w-]+/g, "-").slice(0, 40) || "seedreel"}.${ext}`;
      setFile(new File([blob], name, { type: blob.type }));
      track("export", { target: p.target, by: p.handle });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setProgress(null);
    }
  };

  const download = () => {
    if (!file) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    track("download", { target: p.target, by: p.handle });
  };

  const nativeShare = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: caption("native") });
      track("share", { platform: "native", target: p.target, by: p.handle });
    } catch {}
  };
  const canShareFile = typeof navigator !== "undefined" && file && navigator.canShare?.({ files: [file] });

  return (
    <>
      {p.icon ? (
        <button
          onClick={show}
          aria-label={p.label ?? "Share"}
          title={p.label ?? "Share"}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-black/30 text-white hover:border-white hover:bg-black/50 md:h-12 md:w-12"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
          </svg>
        </button>
      ) : (
        <button onClick={show} className="rounded bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700">
          ↗ {p.label ?? "Share"}
        </button>
      )}
      {open && (
        <div role="dialog" aria-modal="true" aria-label={`Share ${p.title}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 md:items-center" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-neutral-900 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Share “{p.title}”</h3>
              <span role="status" aria-live="polite" className="sr-only">{copied || embedded ? "Copied to clipboard" : ""}</span>
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-neutral-400">✕</button>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase text-neutral-500">Link</p>
            {at > 0 && (
              <label className="mt-2 flex items-center gap-2 text-sm text-neutral-300">
                <input type="checkbox" checked={fromAt} onChange={(e) => setFromAt(e.target.checked)} />
                Start at {Math.floor(at / 60)}:{String(at % 60).padStart(2, "0")}
              </label>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {links.map((l) => (
                <a key={l.id} href={l.href(shareUrl(path, l.id, p.handle), text)} target="_blank" rel="noopener noreferrer"
                  onClick={() => track("share", { platform: l.id, target: p.target, by: p.handle })}
                  className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700">{l.name}</a>
              ))}
              <button onClick={() => copy()} className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700">
                {copied ? "Copied ✓" : "Copy link"}
              </button>
              {/^\/v\/[^/?]+$/.test(p.path) && (
                <button onClick={copyEmbed} className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700" title="Put this film on your own website">
                  {embedded ? "Copied ✓" : "</> Embed"}
                </button>
              )}
            </div>

            {p.clips.length > 0 && (<>
            <p className="mt-5 text-xs font-semibold uppercase text-neutral-500">TikTok · Reels · Shorts (9:16 video)</p>
            {!file ? (
              <button onClick={make} disabled={progress !== null || !p.clips.length}
                className="mt-2 w-full rounded bg-rose-600 py-2 text-sm font-bold disabled:opacity-50">
                {progress !== null ? `Making video… ${Math.round(progress * 100)}%` : "Make 9:16 video (free)"}
              </button>
            ) : (
              <div className="mt-2 space-y-2">
                {canShareFile && (
                  <button onClick={nativeShare} className="w-full rounded bg-rose-600 py-2 text-sm font-bold">Share video to app…</button>
                )}
                <button onClick={download} className="w-full rounded bg-white py-2 text-sm font-bold text-black">Download video</button>
                <div className="flex flex-wrap gap-2">
                  {uploads.map((u) => (
                    <a key={u.id} href={u.url} target="_blank" rel="noopener noreferrer"
                      onClick={() => copy(u.id)}
                      className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700">Open {u.name}</a>
                  ))}
                </div>
                <p className="text-xs text-neutral-500">The caption with your link is copied when you open an app. Paste it in your post.</p>
                <textarea readOnly rows={5} value={caption("tiktok")} className="w-full rounded bg-neutral-800 p-2 text-xs text-neutral-300" />
                <button onClick={() => copy("caption")} className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700">{copied ? "Copied ✓" : "Copy caption"}</button>
              </div>
            )}
            {progress !== null && <p className="mt-1 text-xs text-neutral-500">Keep this tab open while the video is made.</p>}
            </>)}
            {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
            {profile && <p className="mt-4 text-xs text-neutral-500">Your video shows your profile link: {profile}</p>}
          </div>
        </div>
      )}
    </>
  );
}
