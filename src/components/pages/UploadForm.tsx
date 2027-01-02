"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { GENRES } from "@/lib/genres";
import { MAIN_LABEL } from "@/lib/awards";
import { track } from "@/lib/track";
import TermsGate from "@/components/TermsGate";
import ShareSheet from "@/components/ShareSheet";
import { createSeries, moveToSeries, seriesOfUser, videosOfSeries, type Series } from "@/lib/community";

// Gratis je eigen AI-video posten (gemaakt met elke tool). Kans op Film of the Week.
const MAX = 50 * 1024 * 1024;
const TOOLS = ["Sora", "Veo", "Kling", "Runway", "Pika", "Hailuo", "Luma", "Seedance", "Wan", "Other"];

type Info = { file: File; seconds: number; stills: string[]; preview: string };

// Duur en 3 stills uit de video halen (voor de poster en de beeldcheck).
async function readVideo(file: File): Promise<Info> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  await new Promise<void>((ok, bad) => {
    v.onloadedmetadata = () => ok();
    v.onerror = () => bad(new Error("This browser can’t read this video. Export it as MP4 (H.264)."));
  });
  const seconds = v.duration;
  if (!isFinite(seconds) || seconds <= 0) throw new Error("Could not read the video length.");
  const c = document.createElement("canvas");
  const stills: string[] = [];
  for (const f of [0.15, 0.5, 0.85]) {
    await new Promise<void>((ok) => {
      v.onseeked = () => ok();
      v.currentTime = seconds * f;
    });
    const w = Math.min(640, v.videoWidth || 640);
    c.width = w;
    c.height = Math.round((w / (v.videoWidth || 16)) * (v.videoHeight || 9));
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    stills.push(c.toDataURL("image/jpeg", 0.75));
  }
  return { file, seconds, stills, preview: url };
}

// Upload naar de ondertekende URL met voortgang (XHR); lukt dat niet, dan de gewone Supabase-upload.
function putWithProgress(path: string, token: string, file: File, onPct: (n: number) => void, xhr?: { current: XMLHttpRequest | null }) {
  return new Promise<boolean | "abort">((done) => {
    const x = new XMLHttpRequest();
    if (xhr) xhr.current = x;
    x.onabort = () => done("abort");
    const url = `${SUPABASE_URL}/storage/v1/object/upload/sign/videos/${path.split("/").map(encodeURIComponent).join("/")}?token=${encodeURIComponent(token)}`;
    x.open("PUT", url);
    x.setRequestHeader("apikey", SUPABASE_ANON_KEY);
    x.setRequestHeader("x-upsert", "false");
    x.setRequestHeader("cache-control", "max-age=3600");
    x.setRequestHeader("content-type", file.type || "video/mp4");
    x.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((100 * e.loaded) / e.total));
    x.onload = () => done(x.status >= 200 && x.status < 300);
    x.onerror = () => done(false);
    x.send(file);
  });
}

export default function UploadForm() {
  const { user, loading } = useUser();
  const [info, setInfo] = useState<Info | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [theme, setTheme] = useState<string>(() => (typeof window === "undefined" ? "Sci-fi" : localStorage.getItem("sr_upload_genre") ?? "Sci-fi"));
  // Laatst gekozen AI-tool en genre onthouden (makers posten vaak met hetzelfde).
  const [tool, setTool] = useState(() => (typeof window === "undefined" ? "" : localStorage.getItem("sr_upload_tool") ?? ""));
  const [confirm, setConfirm] = useState(false);
  const [step, setStep] = useState<"" | "reading" | "uploading" | "checking">("");
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [pct, setPct] = useState(0);
  const [eta, setEta] = useState<number | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [cover, setCover] = useState(0);
  const [mySeries, setMySeries] = useState<Series[]>([]);
  const [seriesId, setSeriesId] = useState(""); // "" = los, "new" = nieuwe serie
  const [newSeries, setNewSeries] = useState("");
  // Niet per ongeluk wegklikken tijdens het uploaden.
  const busy = step === "uploading" || step === "checking";
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);
  const [done, setDone] = useState<{ id: string; published: boolean } | null>(null);

  const pick = async (f: File | undefined) => {
    setErr("");
    setInfo(null);
    if (!f) return;
    if (f.size > MAX) return setErr("Video too big (max 50 MB). Export at 1080p or make it shorter.");
    setStep("reading");
    try {
      const i = await readVideo(f);
      if (i.seconds > 15 * 60) throw new Error("Max 15 minutes.");
      setInfo(i);
      setCover(0);
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not read this video.");
    } finally {
      setStep("");
    }
  };

  // Via het deelmenu van de telefoon binnengekomen video (sw.js zette hem in de cache).
  useEffect(() => {
    if (!user || !new URLSearchParams(location.search).has("shared") || !("caches" in window)) return;
    (async () => {
      const c = await caches.open("seedreel-share");
      const r = await c.match("/shared-video");
      if (!r) return;
      await c.delete("/shared-video");
      const blob = await r.blob();
      const name = decodeURIComponent(r.headers.get("X-Name") ?? "video.mp4");
      pick(new File([blob], name, { type: blob.type || "video/mp4" }));
    })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Eigen series: een upload kan meteen de volgende aflevering worden.
  const uid = user?.id;
  useEffect(() => {
    if (uid) seriesOfUser(uid).then(setMySeries).catch(() => {});
  }, [uid]);

  const submit = async () => {
    if (!info) return;
    setErr("");
    const sb = getSupabase()!;
    const { data } = await sb.auth.getSession();
    const auth = { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` };
    try {
      setStep("uploading");
      const r = await fetch("/api/upload", {
        method: "POST", headers: auth,
        body: JSON.stringify({ title, description, theme, tool, seconds: info.seconds, size: info.file.size, type: info.file.type, confirm }),
      }).then((x) => x.json());
      if (r.error) throw new Error(r.error);
      setPct(0);
      setEta(null);
      const t0 = Date.now();
      const onPct = (n: number) => {
        setPct(n);
        const spent = (Date.now() - t0) / 1000;
        if (n >= 3 && spent > 2) setEta(Math.round((spent * (100 - n)) / n)); // geschatte resterende seconden
      };
      const put = await putWithProgress(r.path, r.token, info.file, onPct, xhrRef);
      xhrRef.current = null;
      if (put === "abort") {
        fetch(`/api/upload/${r.id}`, { method: "DELETE", headers: auth }).catch(() => {});
        throw new Error("Upload cancelled.");
      }
      if (!put) {
        setPct(0);
        const up = await sb.storage.from("videos").uploadToSignedUrl(r.path, r.token, info.file, { contentType: info.file.type });
        if (up.error) {
          fetch(`/api/upload/${r.id}`, { method: "DELETE", headers: auth }).catch(() => {});
          throw new Error("Upload failed. Check your connection and try again.");
        }
      }
      setStep("checking");
      const f = await fetch(`/api/upload/${r.id}`, { method: "POST", headers: auth, body: JSON.stringify({ stills: [info.stills[cover], ...info.stills.filter((_, k) => k !== cover)].filter(Boolean) }) }).then((x) => x.json());
      if (f.error) throw new Error(f.error);
      track("upload", { target: r.id });
      let sid = seriesId;
      if (sid === "new") {
        const c = newSeries.trim() ? await createSeries(newSeries.trim().slice(0, 80)) : null;
        sid = c && "data" in c && c.data ? c.data.id : "";
        if (c && "data" in c && c.data) { setMySeries((l) => [...l, c.data!]); setSeriesId(c.data.id); }
      }
      if (sid) {
        const eps = await videosOfSeries(sid).catch(() => []);
        const season = Math.max(1, ...eps.map((e) => e.season ?? 1));
        const ep = Math.max(0, ...eps.filter((e) => (e.season ?? 1) === season).map((e) => e.episode ?? 0)) + 1;
        await moveToSeries(r.id, sid, season, ep);
      }
      setDone({ id: r.id, published: f.published });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setStep("");
    }
  };

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-[#C6FF3D] focus:ring-2";

  if (loading) return null;
  if (!user)
    return (
      <main className="mx-auto max-w-lg px-4 pt-16 text-center">
        <h1 className="text-3xl font-black">Post your best AI video</h1>
        <p className="mt-3 text-neutral-300">Free. Made with any AI tool. The best one becomes {MAIN_LABEL}.</p>
        <Link href="/login" onClick={() => localStorage.setItem("sr_after_login", `/upload${location.search.includes("shared") ? "?shared=1" : ""}`)} className="mt-6 inline-block rounded-md bg-[#C6FF3D] px-6 py-3 font-bold text-black">
          Sign up to post
        </Link>
      </main>
    );

  if (done)
    return (
      <main className="mx-auto max-w-lg px-4 pt-16 text-center">
        <h1 className="text-3xl font-black">{done.published ? "Your video is live 🎉" : "Thanks! 🎬"}</h1>
        <p className="mt-3 text-neutral-300">
          {done.published
            ? `Share it with friends and followers: the best rated video of the week becomes ${MAIN_LABEL}.`
            : "We check the first videos of new creators by hand, usually within a day. You’ll see it on your profile once it’s live."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {done.published && <Link href={`/v/${done.id}`} className="rounded-md bg-[#C6FF3D] px-5 py-2.5 font-bold text-black">Watch it</Link>}
          {done.published && info && (
            <ShareSheet path={`/v/${done.id}`} title={title} target={`upload:${done.id}`} label="Share for votes"
              clips={[{ url: info.preview, start: 0, dur: Math.min(30, info.seconds) }]} kicker="Vote for my film" />
          )}
          <button onClick={() => { setDone(null); setInfo(null); setTitle(""); setDescription(""); setConfirm(false); }} className="rounded-md bg-neutral-800 px-5 py-2.5 font-semibold">Post another</button>
        </div>
        {!seriesId && <p className="mt-5 text-sm text-neutral-400">
          Part of a series? <Link href="/dashboard" className="text-[#C6FF3D] underline">Add it to a series</Link> in your dashboard.
        </p>}
      </main>
    );

  return (
    <main className="mx-auto max-w-2xl px-4 pb-20 pt-10">
      <TermsGate />
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#C6FF3D]">Free</p>
      <h1 className="mt-1 text-3xl font-black md:text-4xl">Post your best AI video</h1>
      <p className="mt-2 text-neutral-300">Made with Sora, Veo, Kling or any other tool. Viewers rate it; the best one becomes <b>{MAIN_LABEL}</b> and gets posted on our TikTok, Instagram and YouTube.</p>

      <label
        onDragOver={(e) => { e.preventDefault(); if (!drag) setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f && f.type.startsWith("video/")) pick(f);
          else if (f) setErr("That’s not a video. Drop an MP4, WebM or MOV file.");
        }}
        className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center hover:border-[#C6FF3D] ${drag ? "border-[#C6FF3D] bg-[#C6FF3D]/5" : "border-neutral-700"}`}>
        {info ? (
          <video src={info.preview} controls playsInline className="max-h-72 rounded" />
        ) : (
          <>
            <span className="text-3xl">⬆</span>
            <span className="mt-2 font-semibold">{step === "reading" ? "Reading video…" : "Choose a video or drop it here"}</span>
            <span className="text-xs text-neutral-500">MP4, WebM or MOV · max 50 MB · max 15 min</span>
          </>
        )}
        <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </label>

      <div className="mt-6 space-y-4">
        {info && info.stills.length > 1 && (
          <div>
            <p className="mb-1 text-sm text-neutral-400">Cover image</p>
            <div className="grid grid-cols-3 gap-2">
              {info.stills.map((src, k) => (
                <button key={k} type="button" onClick={() => setCover(k)} aria-pressed={cover === k}
                  className={`relative overflow-hidden rounded ring-2 ${cover === k ? "ring-[#C6FF3D]" : "ring-transparent hover:ring-white/40"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Cover option ${k + 1}`} className="aspect-video w-full object-cover" />
                  {cover === k && <span className="absolute left-1 top-1 rounded bg-[#C6FF3D] px-1.5 text-[10px] font-black text-black">✓ COVER</span>}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="mb-1 text-sm text-neutral-400">Title</p>
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} className={input} placeholder="The Last Signal" />
        </div>
        <div>
          <p className="mb-1 text-sm text-neutral-400">What’s it about? (optional)</p>
          <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 500))} rows={3} className={input} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm text-neutral-400">Genre</p>
            <select value={theme} onChange={(e) => { setTheme(e.target.value); localStorage.setItem("sr_upload_genre", e.target.value); }} className={input}>
              {GENRES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-1 text-sm text-neutral-400">Series (optional)</p>
            <select value={seriesId} onChange={(e) => setSeriesId(e.target.value)} className={input}>
              <option value="">Standalone film</option>
              {mySeries.map((x) => <option key={x.id} value={x.id}>{x.title} · next episode</option>)}
              <option value="new">+ New series…</option>
            </select>
            {seriesId === "new" && (
              <input value={newSeries} onChange={(e) => setNewSeries(e.target.value.slice(0, 80))} placeholder="Series title" className={`${input} mt-2`} />
            )}
          </div>
          <div>
            <p className="mb-1 text-sm text-neutral-400">Made with</p>
            <select value={tool} onChange={(e) => { setTool(e.target.value); localStorage.setItem("sr_upload_tool", e.target.value); }} className={input}>
              <option value="">Pick the AI tool…</option>
              {TOOLS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <label className="flex gap-3 text-sm text-neutral-300">
          <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-1" />
          <span>I made this with AI and own the rights. No nudity or sexual content, no real people without their permission, nothing illegal. I accept the <Link href="/terms" target="_blank" className="underline">terms</Link>; breaking them gives strikes and can block my account.</span>
        </label>
        {err && <p className="rounded bg-rose-500/10 p-3 text-sm text-rose-300">{err}</p>}
        <button onClick={submit} disabled={!info || !title.trim() || !tool || !confirm || step !== ""}
          className="w-full rounded-md bg-[#C6FF3D] py-3 font-bold text-black disabled:opacity-40">
          {step === "uploading" ? (pct ? `Uploading… ${pct}%${eta !== null && pct < 100 ? ` · ${eta < 60 ? `${Math.max(1, eta)} s` : `${Math.ceil(eta / 60)} min`} left` : ""}` : "Uploading…") : step === "checking" ? "Checking…" : "Post video"}
        </button>
        {step === "uploading" && pct > 0 && pct < 100 && (
          <button type="button" onClick={() => xhrRef.current?.abort()} className="text-sm text-neutral-400 underline hover:text-white">Cancel upload</button>
        )}
        {step === "uploading" && pct > 0 && (
          <div className="h-1.5 overflow-hidden rounded bg-neutral-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[#C6FF3D] transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        )}
        {busy && <p className="text-center text-xs text-neutral-400">Keep this page open until it’s done.</p>}
        <p className="text-center text-xs text-neutral-500">Want to make a whole series? <Link href="/creators" className="underline">Seedreel Studio</Link></p>
      </div>
    </main>
  );
}
