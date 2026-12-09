"use client";

// Gratis "langzame zoom" (Ken Burns): maakt in de browser een korte video van een still.
// Zo doen veel AI-makers het voor sfeer-, landschap- en overgangsshots: geen AI-video nodig.

function pickMime() {
  const opts = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  return opts.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

function loadImg(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the image"));
    img.src = url;
  });
}

// Langzaam inzoomen met een kleine zijwaartse drift, vloeiend (ease in-out).
// Met audioUrl komt er een voice-over onder (vaste stem van een personage, begint na 0,4 sec).
export async function renderStillMotion(url: string, seconds: number, vertical: boolean, audioUrl?: string): Promise<Blob> {
  const img = await loadImg(url);
  const W = vertical ? 720 : 1280;
  const H = vertical ? 1280 : 720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const mime = pickMime();
  const stream = canvas.captureStream(30);
  let ac: AudioContext | null = null;
  let src: AudioBufferSourceNode | null = null;
  if (audioUrl) {
    ac = new AudioContext();
    const buf = await ac.decodeAudioData(await fetch(audioUrl).then((r) => r.arrayBuffer()));
    const dest = ac.createMediaStreamDestination();
    src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  }
  // Onder de 4 MB blijven, ook bij lange shots.
  const bits = Math.min(3_000_000, Math.floor(28_000_000 / Math.max(1, seconds)));
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: bits });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((r) => (rec.onstop = () => r(new Blob(chunks, { type: (mime || "video/webm").split(";")[0] }))));

  const base = Math.max(W / img.width, H / img.height);
  const dir = Math.random() < 0.5 ? -1 : 1;
  const draw = (p: number) => {
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const z = base * (1.02 + 0.1 * e);
    const w = img.width * z;
    const h = img.height * z;
    const dx = dir * (w - W) * 0.25 * (e - 0.5);
    ctx.drawImage(img, (W - w) / 2 + dx, (H - h) / 2, w, h);
  };
  draw(0);
  rec.start(250);
  if (ac && src) {
    await ac.resume();
    src.start(ac.currentTime + 0.4);
  }
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const p = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      draw(p);
      if (p < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  const blob = await done;
  await ac?.close();
  return blob;
}
