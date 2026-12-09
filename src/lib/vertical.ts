"use client";

// Maakt in de browser een 9:16 video (720x1280) voor TikTok/Reels/Shorts:
// clips achter elkaar, watermerk met profiellink en een eindkaart. Kost niets (geen AI).

export type Clip = { url: string; start: number; dur: number; caption?: string }; // caption = ondertitel (dialoog), veel kijkers kijken zonder geluid
export type VerticalOpts = {
  clips: Clip[];
  title: string;
  kicker?: string; // bv. "Trailer" of "Episode 2"
  link: string; // bv. seedreelai.vercel.app/@victor
  fit: "cover" | "contain";
  badge?: string; // vast format: korte gouden tekst bovenin, alleen de eerste seconden (bv. "#1 AI film of the day on Seedreel")
  end?: { top: string; big: string; small: string }; // eigen eindkaart, bv. "Part 2" / "LINK IN BIO"
  music?: { url: string; offset: number }; // muziek van de film (Studio), vanaf deze seconde
  onProgress?: (p: number) => void;
};

const INTRO = 3; // seconden met badge en titel in beeld
const W = 720;
const H = 1280;

function pickMime() {
  const opts = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  return opts.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

function load(url: string) {
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    v.oncanplaythrough = () => resolve(v);
    v.onerror = () => reject(new Error("Could not load a clip"));
    v.load();
  });
}

const seek = (v: HTMLVideoElement, t: number) =>
  new Promise<void>((r) => {
    if (Math.abs(v.currentTime - t) < 0.05) return r();
    v.onseeked = () => r();
    v.currentTime = t;
  });

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(" ");
  let line = "";
  const lines: string[] = [];
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > max && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return Math.min(lines.length, 3) * lh;
}

function drawFrame(ctx: CanvasRenderingContext2D, v: HTMLVideoElement | null, o: VerticalOpts, t: number, caption?: string) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  if (v && v.videoWidth) {
    const r = v.videoWidth / v.videoHeight;
    if (o.fit === "cover") {
      const z = 1 + 0.04 * Math.sin(t / 3); // lichte zoom
      const h = H * z;
      const w = h * r;
      ctx.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      // vage achtergrond + hele beeld in het midden
      ctx.save();
      ctx.filter = "blur(28px) brightness(0.45)";
      const bh = H;
      const bw = bh * r;
      ctx.drawImage(v, (W - bw) / 2, 0, bw, bh);
      ctx.restore();
      const w = W;
      const h = w / r;
      ctx.drawImage(v, 0, (H - h) / 2, w, h);
    }
  }
  // Vast format: gouden badge + titel alleen in het begin (INTRO sec, laatste halve seconde vervagen), daarna schoon beeld.
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 12;
  const intro = Math.max(0, Math.min(1, (INTRO - t) / 0.5));
  if (intro > 0) {
    ctx.save();
    ctx.globalAlpha = intro;
    if (o.badge) {
      const g = ctx.createLinearGradient(0, 70, 0, 100);
      g.addColorStop(0, "#FFE58A");
      g.addColorStop(0.5, "#F5C542");
      g.addColorStop(1, "#C9961A");
      ctx.fillStyle = g;
      ctx.font = "800 26px system-ui, sans-serif";
      ctx.letterSpacing = "3px";
      ctx.fillText(o.badge.toUpperCase(), W / 2, 100);
      ctx.letterSpacing = "0px";
    }
    if (o.kicker) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(o.kicker.toUpperCase(), W / 2, 150);
    }
    ctx.fillStyle = "#fff";
    ctx.font = "900 46px system-ui, sans-serif";
    wrap(ctx, o.title, W / 2, 205, W - 80, 54);
    ctx.restore();
  }
  // watermerk onder
  ctx.font = "900 28px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillText("SEEDREEL", W / 2, H - 150);
  ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText(o.link, W / 2, H - 118);
  ctx.shadowBlur = 0;
  if (caption) {
    ctx.shadowBlur = 0;
    ctx.font = "800 40px system-ui, sans-serif";
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.fillStyle = "#fff";
    const words = caption.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const tt = line ? line + " " + w : w;
      if (ctx.measureText(tt).width > W - 120 && line) { lines.push(line); line = w; } else line = tt;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, k, arr) => {
      const y = H - 300 - (arr.length - 1 - k) * 50;
      ctx.strokeText(l, W / 2, y);
      ctx.fillText(l, W / 2, y);
    });
  }
}

function drawEnd(ctx: CanvasRenderingContext2D, o: VerticalOpts) {
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  if (o.end) {
    // Cliffhanger-kaart: "What happens next?" → "PART 2" → "link in bio"
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "600 36px system-ui, sans-serif";
    ctx.fillText(o.end.top, W / 2, H / 2 - 150);
    ctx.fillStyle = "#C6FF3D";
    ctx.font = "900 120px system-ui, sans-serif";
    ctx.fillText(o.end.big, W / 2, H / 2 - 10);
    ctx.fillStyle = "#fff";
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.fillText(o.end.small, W / 2, H / 2 + 80);
    ctx.font = "900 40px system-ui, sans-serif";
    const a = ctx.measureText("seed").width;
    const b = ctx.measureText("reel").width;
    ctx.textAlign = "left";
    ctx.fillStyle = "#C6FF3D";
    ctx.fillText("seed", W / 2 - (a + b) / 2, H - 150);
    ctx.fillStyle = "#fff";
    ctx.fillText("reel", W / 2 - (a + b) / 2 + a, H - 150);
    ctx.textAlign = "center";
    ctx.font = "600 26px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(o.link, W / 2, H - 105);
    return;
  }
  ctx.fillStyle = "#fff";
  ctx.font = "900 64px system-ui, sans-serif";
  const h = wrap(ctx, o.title, W / 2, H / 2 - 120, W - 80, 72);
  ctx.fillStyle = "#fb7185";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText("Watch the full series on", W / 2, H / 2 - 40 + h);
  ctx.fillStyle = "#fff";
  ctx.font = "900 56px system-ui, sans-serif";
  ctx.fillText("SEEDREEL", W / 2, H / 2 + 40 + h);
  ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(o.link, W / 2, H / 2 + 100 + h);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function renderVertical(o: VerticalOpts): Promise<{ blob: Blob; ext: string }> {
  const mime = pickMime();
  if (!mime) throw new Error("Your browser can't export video. Try Chrome or Safari.");
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const vids = await Promise.all(o.clips.map((c) => load(c.url)));
  const ac = new AudioContext();
  const dest = ac.createMediaStreamDestination();
  const gains = vids.map((v) => {
    const g = ac.createGain();
    g.gain.value = 0;
    ac.createMediaElementSource(v).connect(g).connect(dest);
    return g;
  });

  // Muziek van de Studio-film (los audiospoor) meemixen.
  let mus: HTMLAudioElement | null = null;
  if (o.music?.url) {
    mus = new Audio();
    mus.crossOrigin = "anonymous";
    mus.src = o.music.url;
    mus.preload = "auto";
    const mg = ac.createGain();
    mg.gain.value = 0.35;
    ac.createMediaElementSource(mus).connect(mg).connect(dest);
    await new Promise<void>((r) => {
      mus!.oncanplaythrough = () => r();
      mus!.onerror = () => {
        mus = null;
        r();
      };
      setTimeout(r, 8000);
    });
    if (mus) {
      try {
        mus.currentTime = o.music.offset;
      } catch {}
    }
  }

  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));

  const total = o.clips.reduce((s, c) => s + c.dur, 0) + 3;
  let elapsed = 0;
  drawFrame(ctx, null, o, 0);
  await seek(vids[0], o.clips[0].start);
  rec.start(500);
  mus?.play().catch(() => {});

  for (let i = 0; i < vids.length; i++) {
    const v = vids[i];
    const c = o.clips[i];
    await seek(v, c.start);
    const g = gains[i].gain;
    g.setValueAtTime(0, ac.currentTime);
    g.linearRampToValueAtTime(1, ac.currentTime + 0.15);
    await v.play();
    const end = c.start + c.dur;
    while (!v.ended && v.currentTime < end) {
      drawFrame(ctx, v, o, elapsed + v.currentTime - c.start, c.caption);
      o.onProgress?.((elapsed + v.currentTime - c.start) / total);
      if (end - v.currentTime < 0.2) g.linearRampToValueAtTime(0, ac.currentTime + 0.15);
      await wait(1000 / 30);
    }
    v.pause();
    g.cancelScheduledValues(ac.currentTime);
    g.setValueAtTime(0, ac.currentTime);
    elapsed += c.dur;
  }
  mus?.pause();
  const t0 = performance.now();
  while (performance.now() - t0 < 3000) {
    drawEnd(ctx, o);
    o.onProgress?.((elapsed + (performance.now() - t0) / 1000) / total);
    await wait(1000 / 30);
  }
  rec.stop();
  await done;
  ac.close();
  o.onProgress?.(1);
  return { blob: new Blob(chunks, { type: mime.split(";")[0] }), ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
}

// Trailer: korte shots uit elke aflevering, eindigend met de cliffhanger van de laatste.
type Ep = { scenes?: { status: string; url?: string; seconds: number }[] | null; video_url: string | null };
export function trailerClips(eps: Ep[], max = 8): Clip[] {
  const shots: Clip[] = [];
  eps.forEach((e) => {
    const sc = (e.scenes ?? []).filter((s) => s.status === "klaar" && s.url);
    const list = sc.length ? sc : e.video_url ? [{ url: e.video_url, seconds: 8, status: "klaar" }] : [];
    list.forEach((s) => {
      const d = Math.min(2.5, s.seconds);
      shots.push({ url: s.url!, start: Math.max(0, s.seconds / 2 - d / 2), dur: d });
    });
  });
  if (!shots.length) return [];
  const last = shots[shots.length - 1];
  const body = shots.slice(0, -1);
  const step = Math.max(1, body.length / (max - 1));
  const picked: Clip[] = [];
  for (let i = 0; i < body.length && picked.length < max - 1; i += step) picked.push(body[Math.floor(i)]);
  const lastScene = eps.flatMap((e) => e.scenes ?? []).filter((s) => s.status === "klaar" && s.url).pop();
  const ls = lastScene?.seconds ?? 8;
  picked.push({ url: last.url, start: Math.max(0, ls - 4), dur: Math.min(4, ls) });
  return picked;
}
