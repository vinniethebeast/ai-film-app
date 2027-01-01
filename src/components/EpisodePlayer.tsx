"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clock } from "@/lib/episodes";
import { saveProgress } from "@/lib/progress";

// Eén item = één film of aflevering, opgebouwd uit scènes (clips) die naadloos achter elkaar spelen.
export type PlayItem = {
  id: string;
  title: string;
  label?: string; // bv. "S1 · E2"
  scenes: { url: string; seconds: number }[];
  music?: string;
  look?: "film" | "schoon";
  poster?: string;
};

type Slot = { id: string; scene: number };

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")";
const UP_NEXT = 5; // seconden aftellen naar de volgende aflevering
const same = (a: Slot | null, b: Slot | null) => !!a && !!b && a.id === b.id && a.scene === b.scene;

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
type FsEl = HTMLDivElement & { webkitRequestFullscreen?: () => void };

// Speler zonder gaten tussen scènes: twee video's om en om (de volgende clip staat al klaar),
// eigen fullscreen op de hele speler zodat die blijft staan bij elke scène én elke volgende aflevering.
export default function EpisodePlayer({
  items, currentId, onChange, autoPlay = false, end, start = 0, timeRef,
}: {
  items: PlayItem[];
  currentId: string;
  onChange?: (id: string) => void; // de speler ging zelf naar een ander item (volgende aflevering)
  autoPlay?: boolean;
  end?: ReactNode; // getoond als alles is afgespeeld
  start?: number; // beginpunt in seconden binnen het huidige item (bv. ?t= vanaf een social clip)
  timeRef?: { current: number }; // huidige plek (seconden) voor "delen vanaf hier"
}) {
  const box = useRef<HTMLDivElement>(null);
  const vA = useRef<HTMLVideoElement>(null);
  const vB = useRef<HTMLVideoElement>(null);
  const music = useRef<HTMLAudioElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [hoverFrac, setHoverFrac] = useState<number | null>(null); // tijd onder de muis op de tijdlijn

  const itemsRef = useRef(items);
  const onChangeRef = useRef(onChange);
  const curRef = useRef<Slot>({ id: currentId, scene: 0 });
  const frontRef = useRef<0 | 1>(0);
  const slotsRef = useRef<[Slot | null, Slot | null]>([null, null]);
  const playingRef = useRef(false);
  const mutedRef = useRef(false);
  const musicFor = useRef<string | null>(null);
  const unlocked = useRef(false);
  const lastSave = useRef(0);
  const armed = useRef(false);
  const lastTap = useRef<{ t: number; side: number } | null>(null);
  const [flash, setFlash] = useState<1 | -1 | null>(null); // korte ⏪/⏩ na dubbel tikken
  const timers = useRef<{ hide?: ReturnType<typeof setTimeout>; click?: ReturnType<typeof setTimeout>; next?: ReturnType<typeof setInterval> }>({});

  const [cur, setCur] = useState<Slot>({ id: currentId, scene: 0 });
  const [front, setFront] = useState<0 | 1>(0);
  const [paused, setPaused] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("sr_muted") !== "1") return;
    } catch {
      return;
    }
    mutedRef.current = true;
    [vA.current, vB.current, music.current].forEach((v) => v && (v.muted = true));
    setMuted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const [controls, setControls] = useState(true);
  const [upNext, setUpNext] = useState<Slot | null>(null);
  const [count, setCount] = useState(UP_NEXT);
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const [fs, setFs] = useState(false);
  const [pseudo, setPseudo] = useState(false);

  const els = () => [vA.current, vB.current] as const;
  const itemOf = (id: string) => itemsRef.current.find((x) => x.id === id);
  const urlOf = (s: Slot) => itemOf(s.id)?.scenes[s.scene]?.url;

  function after(s: Slot): Slot | null {
    const list = itemsRef.current;
    const i = list.findIndex((x) => x.id === s.id);
    if (i < 0) return null;
    if (s.scene + 1 < list[i].scenes.length) return { id: s.id, scene: s.scene + 1 };
    const nx = list.slice(i + 1).find((x) => x.scenes.length);
    return nx ? { id: nx.id, scene: 0 } : null;
  }
  function before(s: Slot): Slot | null {
    if (s.scene > 0) return { id: s.id, scene: s.scene - 1 };
    const list = itemsRef.current;
    const i = list.findIndex((x) => x.id === s.id);
    const pv = list.slice(0, Math.max(0, i)).reverse().find((x) => x.scenes.length);
    return pv ? { id: pv.id, scene: pv.scenes.length - 1 } : null;
  }
  const offsetOf = (s: Slot) => (itemOf(s.id)?.scenes.slice(0, s.scene).reduce((t, x) => t + x.seconds, 0) ?? 0);

  // Zet een clip klaar in video k (zonder af te spelen).
  function put(k: 0 | 1, s: Slot | null, t = 0) {
    const el = els()[k];
    if (!el) return;
    const url = s ? urlOf(s) : undefined;
    slotsRef.current[k] = s && url ? s : null;
    if (!url) {
      if (el.getAttribute("src")) {
        el.removeAttribute("src");
        el.load();
      }
      return;
    }
    if (el.getAttribute("src") !== url) el.setAttribute("src", url);
    try {
      el.currentTime = t;
    } catch {}
  }
  function preload() {
    const k = (1 - frontRef.current) as 0 | 1;
    const n = after(curRef.current);
    if (!same(slotsRef.current[k], n)) put(k, n);
  }
  function syncMusic(id: string, at: number, play: boolean) {
    const a = music.current;
    if (!a) return;
    const src = itemOf(id)?.music;
    if (!src) {
      a.pause();
      musicFor.current = null;
      return;
    }
    if (musicFor.current !== id) {
      a.setAttribute("src", src);
      musicFor.current = id;
    }
    a.volume = 0.35;
    a.muted = mutedRef.current;
    try {
      a.currentTime = at;
    } catch {}
    if (play && (!a.duration || at < a.duration)) a.play().catch(() => {});
    else a.pause();
  }

  function play() {
    const v = els()[frontRef.current];
    if (!v) return;
    playingRef.current = true;
    setStarted(true);
    v.muted = mutedRef.current;
    v.play().catch((e: DOMException) => {
      if (e?.name === "NotAllowedError") {
        playingRef.current = false;
        setPaused(true);
      }
    });
    const a = music.current;
    if (a && musicFor.current && !a.ended) {
      a.muted = mutedRef.current;
      a.play().catch(() => {});
    }
  }
  function pause() {
    playingRef.current = false;
    els()[frontRef.current]?.pause();
    music.current?.pause();
  }
  // iPhone/iPad: elke video moet één keer door een tik gestart zijn, anders mag hij later niet met geluid spelen.
  function unlock() {
    if (unlocked.current) return;
    unlocked.current = true;
    const s = els()[1 - frontRef.current];
    if (!s?.getAttribute("src")) return;
    s.muted = true;
    s.play()
      .then(() => {
        s.pause();
        try {
          s.currentTime = 0;
        } catch {}
      })
      .catch(() => {})
      .finally(() => (s.muted = mutedRef.current));
  }

  function stopUpNext() {
    clearInterval(timers.current.next);
    setUpNext(null);
  }

  // Naar een clip springen (zoeken, vorige/volgende, andere aflevering).
  function goTo(s: Slot, t = 0, autoplay = playingRef.current, notify = true) {
    const k = frontRef.current;
    const changed = s.id !== curRef.current.id;
    stopUpNext();
    setFinished(false);
    els()[k]?.pause();
    put(k, s, t);
    curRef.current = s;
    setCur(s);
    setTime(t);
    if (changed && notify) onChangeRef.current?.(s.id);
    syncMusic(s.id, offsetOf(s) + t, autoplay);
    preload();
    if (autoplay) play();
    else pause();
  }

  // Volgende clip: de al geladen achterste video naar voren halen.
  function advance(n: Slot) {
    const k = (1 - frontRef.current) as 0 | 1;
    const old = frontRef.current;
    const changed = n.id !== curRef.current.id;
    stopUpNext();
    setFinished(false);
    if (!same(slotsRef.current[k], n)) put(k, n);
    const v = els()[k];
    if (!v) return;
    try {
      v.currentTime = 0;
    } catch {}
    v.muted = mutedRef.current;
    frontRef.current = k;
    setFront(k);
    curRef.current = n;
    setCur(n);
    setTime(0);
    playingRef.current = true;
    v.play().catch((e: DOMException) => {
      if (e?.name !== "NotAllowedError") return;
      // Mag deze video (nog) niet spelen: dezelfde clip in de andere, al ontgrendelde video.
      put(old, n);
      frontRef.current = old;
      setFront(old);
      els()[old]?.play().catch(() => {
        playingRef.current = false;
        setPaused(true);
      });
      preload();
    });
    if (changed) {
      onChangeRef.current?.(n.id);
      syncMusic(n.id, 0, true);
    }
    preload();
  }

  function onEnded(k: 0 | 1) {
    if (k !== frontRef.current) return;
    const n = after(curRef.current);
    if (!n) {
      playingRef.current = false;
      music.current?.pause();
      setPaused(true);
      setFinished(true);
      return;
    }
    if (n.id === curRef.current.id) return advance(n);
    // Einde van een aflevering: even aftellen, dan door (blijft fullscreen).
    music.current?.pause();
    setUpNext(n);
    setCount(UP_NEXT);
    let left = UP_NEXT;
    clearInterval(timers.current.next);
    timers.current.next = setInterval(() => {
      left -= 1;
      setCount(left);
      if (left <= 0) advance(n);
    }, 1000);
  }

  function toggle() {
    unlock();
    if (finished) return goTo({ id: curRef.current.id, scene: 0 }, 0, true, false);
    if (playingRef.current) pause();
    else play();
  }
  function toggleMute() {
    const m = !mutedRef.current;
    mutedRef.current = m;
    setMuted(m);
    els().forEach((v) => v && (v.muted = m));
    if (music.current) music.current.muted = m;
    try {
      localStorage.setItem("sr_muted", m ? "1" : "0"); // keuze onthouden voor de volgende film
    } catch {}
  }
  function skip(dir: 1 | -1) {
    const v = els()[frontRef.current];
    if (dir < 0 && v && v.currentTime > 2) return goTo(curRef.current, 0);
    const s = dir > 0 ? after(curRef.current) : before(curRef.current);
    if (s) goTo(s, 0);
  }
  function nextItem() {
    const list = itemsRef.current;
    const i = list.findIndex((x) => x.id === curRef.current.id);
    const nx = list.slice(i + 1).find((x) => x.scenes.length);
    if (nx) {
      unlock();
      goTo({ id: nx.id, scene: 0 }, 0, true);
    }
  }
  function toggleFs() {
    const d = document as FsDoc;
    const el = box.current as FsEl | null;
    if (!el) return;
    if (pseudo) return setPseudo(false);
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) d.exitFullscreen().catch(() => {});
      else d.webkitExitFullscreen?.();
      return;
    }
    if (el.requestFullscreen) {
      el.requestFullscreen()
        .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape")?.catch(() => {}))
        .catch(() => setPseudo(true));
    } else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else setPseudo(true); // iPhone: speler over het hele scherm
  }
  function poke() {
    setControls(true);
    clearTimeout(timers.current.hide);
    timers.current.hide = setTimeout(() => playingRef.current && setControls(false), 2500);
  }
  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const r = bar.current?.getBoundingClientRect();
    if (r) seekFrac((e.clientX - r.left) / r.width);
  }
  // Naar een plek in het hele item (0 = begin, 1 = einde), over scènes heen.
  function seekFrac(frac: number) {
    const it = itemOf(curRef.current.id);
    if (!it) return;
    const total = it.scenes.reduce((t, x) => t + x.seconds, 0);
    let target = (Math.min(1, Math.max(0, frac))) * total;
    for (let i = 0; i < it.scenes.length; i++) {
      const d = it.scenes[i].seconds;
      if (target < d || i === it.scenes.length - 1) {
        const t = Math.max(0, Math.min(target, d - 0.1));
        const s = { id: it.id, scene: i };
        if (same(s, curRef.current)) {
          const v = els()[frontRef.current];
          if (v) v.currentTime = t;
          setTime(t);
          syncMusic(it.id, offsetOf(s) + t, playingRef.current);
        } else goTo(s, t);
        return;
      }
      target -= d;
    }
  }

  // Refs bijhouden voor handlers buiten React om.
  useEffect(() => {
    itemsRef.current = items;
    onChangeRef.current = onChange;
    preload();
  });

  // Start: eerste clip klaarzetten. Eén keer: Next.js verbergt verlaten pagina's en draait effecten opnieuw
  // als je terugkomt; dan blijft de film gewoon op dezelfde plek staan (MediaGuard heeft hem gepauzeerd).
  const begun = useRef(false);
  useEffect(() => {
    if (!begun.current) {
      begun.current = true;
      // Beginpunt (?t=): de juiste scène en plek daarin zoeken.
      let t0 = 0;
      const it = itemOf(curRef.current.id);
      if (it && start > 0) {
        let left = start;
        for (let i = 0; i < it.scenes.length; i++) {
          const d = it.scenes[i].seconds;
          if (left < d || i === it.scenes.length - 1) {
            curRef.current = { id: it.id, scene: i };
            setCur(curRef.current);
            t0 = Math.max(0, Math.min(left, d - 0.1));
            setTime(t0);
            break;
          }
          left -= d;
        }
      }
      put(0, curRef.current, t0);
      preload();
      syncMusic(curRef.current.id, offsetOf(curRef.current) + t0, false);
      if (autoPlay) play();
    }
    const t = timers.current;
    return () => {
      clearTimeout(t.hide);
      clearTimeout(t.click);
      clearInterval(t.next);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Andere aflevering gekozen buiten de speler (bv. knop "Next episode" op de pagina).
  useEffect(() => {
    if (currentId === curRef.current.id || !itemOf(currentId)?.scenes.length) return;
    goTo({ id: currentId, scene: 0 }, 0, true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  useEffect(() => {
    const d = document as FsDoc;
    const on = () => setFs(Boolean(d.fullscreenElement || d.webkitFullscreenElement));
    const off = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) armed.current = false;
    };
    document.addEventListener("fullscreenchange", on);
    document.addEventListener("webkitfullscreenchange", on);
    window.addEventListener("pointerdown", off);
    return () => {
      document.removeEventListener("fullscreenchange", on);
      document.removeEventListener("webkitfullscreenchange", on);
      window.removeEventListener("pointerdown", off);
    };
  }, []);

  useEffect(() => {
    if (!pseudo) return;
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = o;
    };
  }, [pseudo]);

  const jumpRef = useRef<(d: number) => void>(() => {});
  // Toetsen: spatie/k, f, m, j/l, pijltjes (alleen als je met de speler bezig bent).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!armed.current && !fs && !pseudo) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      const k = e.key.toLowerCase();
      if ((k === "arrowleft" || k === "arrowright") && t?.closest("[role='slider']")) return; // de tijdlijn zelf verschuift 5 s
      if ((k === " " && !t?.closest("button, a")) || k === "k") {
        e.preventDefault();
        toggle();
      } else if (k === "f") toggleFs();
      else if (k === "m") toggleMute();
      else if (k === "arrowright") {
        e.preventDefault();
        skip(1);
      } else if (k === "arrowleft") {
        e.preventDefault();
        skip(-1);
      } else if (k === "j" || k === "l") jumpRef.current(k === "l" ? 10 : -10); // 10 s, zoals YouTube
      else if (k === "n" && e.shiftKey) nextItem(); // Shift+N: volgende aflevering, zoals YouTube
      else if (/^[0-9]$/.test(k)) seekFrac(Number(k) / 10); // 0-9: naar 0-90% (zoals YouTube)
      else if (k === "escape" && pseudo) setPseudo(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Vergrendelscherm / koptelefoon / meldingenbalk: titel, poster en knoppen (Media Session).
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const it = itemOf(cur.id);
    if (!it || !started) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: it.title,
        artist: it.label ? `${it.label} · Seedreel` : "Seedreel",
        artwork: it.poster ? [{ src: it.poster }] : [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
      });
    } catch {}
  }, [cur.id, started]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = !started ? "none" : paused ? "paused" : "playing";
  }, [paused, started]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, h);
      } catch {}
    };
    set("play", () => play());
    set("pause", () => pause());
    set("nexttrack", () => nextItem());
    set("seekforward", () => skip(1));
    set("seekbackward", () => skip(-1));
    set("previoustrack", () => skip(-1));
    return () => {
      for (const a of ["play", "pause", "nexttrack", "seekforward", "seekbackward", "previoustrack"] as MediaSessionAction[]) set(a, null);
    };
  });
  useEffect(
    () => () => {
      if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
    },
    [],
  );

  const idx = items.findIndex((x) => x.id === cur.id);
  const item = items[idx];
  const scenes = item?.scenes ?? [];
  const total = scenes.reduce((t, s) => t + s.seconds, 0);
  const elapsed = scenes.slice(0, cur.scene).reduce((t, s) => t + s.seconds, 0) + Math.min(time, scenes[cur.scene]?.seconds ?? 0);
  useEffect(() => {
    jumpRef.current = (d: number) => seekFrac((elapsed + d) / Math.max(1, total));
  });
  useEffect(() => {
    if (timeRef) timeRef.current = elapsed;
  }, [timeRef, elapsed]);
  const hasNext = items.slice(idx + 1).some((x) => x.scenes.length);
  const nextUp = upNext ? items.find((x) => x.id === upNext.id) : undefined;
  const film = item?.look === "film";
  const big = fs || pseudo;
  const show = controls || paused || finished || !!upNext;
  const btn = "flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15";

  return (
    <div
      ref={box}
      onMouseMove={poke}
      onTouchStart={poke}
      onPointerDown={() => (armed.current = true)}
      className={`select-none overflow-hidden bg-black ${pseudo ? "fixed inset-0 z-[100]" : "relative"} ${big ? "flex items-center justify-center" : "rounded-lg"} ${big && !show ? "cursor-none" : ""}`}
    >
      <div className={`relative aspect-video ${big ? "w-[min(100vw,calc(100dvh*16/9))]" : "w-full"}`}>
        {([0, 1] as const).map((k) => (
          <video
            key={k}
            ref={k ? vB : vA}
            playsInline
            preload="auto"
            poster={k === 0 && !started ? item?.poster : undefined}
            onEnded={() => onEnded(k)}
            onPlay={() => {
              if (k !== frontRef.current) return;
              playingRef.current = true;
              setPaused(false);
              const a = music.current;
              if (a && musicFor.current && a.paused && !a.ended && a.currentTime > 0) a.play().catch(() => {});
            }}
            onPause={(e) => {
              // Alleen echte pauzes (ook via het systeem), niet het wisselen van clips.
              const v = e.currentTarget;
              if (k !== frontRef.current || v.ended || !v.paused) return;
              playingRef.current = false;
              setPaused(true);
              music.current?.pause();
            }}
            onTimeUpdate={(e) => {
              if (k !== frontRef.current) return;
              const t = e.currentTarget.currentTime;
              setTime(t);
              // Elke ±5 sec de plek bewaren voor "Continue watching".
              const now = Date.now();
              if (now - lastSave.current > 5000) {
                lastSave.current = now;
                const it = itemOf(curRef.current.id);
                if (it) saveProgress(it.id, offsetOf(curRef.current) + t, it.scenes.reduce((s, x) => s + x.seconds, 0));
              }
            }}
            onWaiting={() => k === frontRef.current && setWaiting(true)}
            onPlaying={() => k === frontRef.current && setWaiting(false)}
            onCanPlay={() => k === frontRef.current && setWaiting(false)}
            onError={() => {
              if (k !== frontRef.current || !slotsRef.current[k]) return;
              const n = after(curRef.current);
              if (n) advance(n);
            }}
            className={`absolute inset-0 h-full w-full object-contain ${k === front ? "z-[1]" : "z-0"}`}
            style={film ? { filter: "contrast(1.08) saturate(0.88) sepia(0.08)" } : undefined}
          />
        ))}
        {film && (
          <div className="pointer-events-none absolute inset-0 z-[2]">
            <div className="absolute -inset-[10%] opacity-40 mix-blend-overlay animate-[grain_0.4s_steps(3)_infinite]" style={{ backgroundImage: GRAIN }} />
            <div className="absolute inset-x-0 top-0 h-[7%] bg-black" />
            <div className="absolute inset-x-0 bottom-0 h-[7%] bg-black/90" />
            <div className="absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.6)]" />
          </div>
        )}

        {/* Klikken = afspelen/pauze, dubbelklik = fullscreen, tikken op mobiel = knoppen tonen */}
        <div
          className="absolute inset-0 z-[3]"
          onPointerUp={(e) => {
            if (e.pointerType === "mouse") {
              clearTimeout(timers.current.click);
              timers.current.click = setTimeout(toggle, 220);
              return;
            }
            // Telefoon: dubbel tikken links/rechts = vorige/volgende scène (zoals YouTube).
            const r = e.currentTarget.getBoundingClientRect();
            const side = e.clientX < r.left + r.width / 3 ? -1 : e.clientX > r.right - r.width / 3 ? 1 : 0;
            const single = () => (!show ? poke() : started ? toggle() : undefined);
            if (!side || !started) return single();
            const now = Date.now();
            if (lastTap.current && now - lastTap.current.t < 300 && lastTap.current.side === side) {
              clearTimeout(timers.current.click);
              lastTap.current = null;
              skip(side as 1 | -1);
              setFlash(side as 1 | -1);
              setTimeout(() => setFlash(null), 600);
              return;
            }
            lastTap.current = { t: now, side };
            clearTimeout(timers.current.click);
            timers.current.click = setTimeout(single, 260);
          }}
          onDoubleClick={() => {
            clearTimeout(timers.current.click);
            toggleFs();
          }}
        />

        {flash && (
          <div className={`pointer-events-none absolute inset-y-0 z-[4] flex w-1/3 items-center justify-center ${flash < 0 ? "left-0" : "right-0"}`}>
            <span className="rounded-full bg-black/50 px-4 py-3 text-2xl">{flash < 0 ? "⏪" : "⏩"}</span>
          </div>
        )}
        {waiting && !paused && (
          <div className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
          </div>
        )}
        {paused && !finished && !upNext && (
          <button onClick={toggle} aria-label="Play"
            className="absolute left-1/2 top-1/2 z-[4] flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-lg transition hover:scale-105">
            <Icon d="M8 5v14l11-7z" className="h-8 w-8 translate-x-0.5" />
          </button>
        )}

        {big && show && item && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] bg-gradient-to-b from-black/70 to-transparent p-4 md:p-6">
            <p className="text-lg font-bold md:text-2xl">{item.label ? `${item.label} · ` : ""}{item.title}</p>
          </div>
        )}

        {upNext && (
          <div className="absolute bottom-16 right-3 z-[6] w-72 max-w-[calc(100%-1.5rem)] rounded-lg bg-black/85 p-4 ring-1 ring-white/15">
            <p className="text-xs uppercase tracking-widest text-neutral-400">Next episode in {count}</p>
            <p className="mt-1 truncate font-bold">{nextUp?.label ? `${nextUp.label} · ` : ""}{nextUp?.title}</p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => advance(upNext)} className="flex-1 rounded bg-white py-1.5 text-sm font-bold text-black">▶ Play now</button>
              <button onClick={() => { stopUpNext(); setFinished(true); setPaused(true); playingRef.current = false; }} className="rounded bg-neutral-800 px-3 text-sm">Cancel</button>
            </div>
          </div>
        )}

        {finished && !upNext && (
          <div className="absolute inset-0 z-[4] flex flex-col items-center justify-center gap-4 bg-black/75 p-4 text-center">
            {end}
            <div className="flex flex-wrap justify-center gap-2">
              <button onClick={toggle} className="rounded bg-white px-4 py-2 text-sm font-bold text-black">↺ Watch again</button>
              {hasNext && <button onClick={nextItem} className="rounded bg-rose-600 px-4 py-2 text-sm font-bold">Next episode ▶</button>}
            </div>
          </div>
        )}

        <div className={`absolute inset-x-0 bottom-0 z-[5] bg-gradient-to-t from-black/85 to-transparent px-3 pb-1.5 pt-10 transition-opacity duration-300 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <div ref={bar} onClick={seek} role="slider"
            onMouseMove={(e) => { const r = bar.current?.getBoundingClientRect(); if (r) setHoverFrac(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); }}
            onMouseLeave={() => setHoverFrac(null)} tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(elapsed)} aria-valuetext={`${clock(elapsed)} of ${clock(total)}`}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                e.stopPropagation();
                seekFrac((elapsed + (e.key === "ArrowRight" ? 5 : -5)) / Math.max(1, total));
              }
            }}
            className="group relative flex h-4 cursor-pointer items-center gap-[2px] rounded outline-none focus-visible:ring-2 focus-visible:ring-[#C6FF3D]">
            {hoverFrac !== null && (
              <span className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-black/85 px-1.5 py-0.5 text-xs tabular-nums" style={{ left: `${hoverFrac * 100}%` }}>
                {scenes.length > 1 && (() => {
                  // welke scène ligt onder de muis
                  let t = hoverFrac * total, i = 0;
                  while (i < scenes.length - 1 && t >= scenes[i].seconds) t -= scenes[i++].seconds;
                  return <span className="mr-1 text-neutral-400">Scene {i + 1} ·</span>;
                })()}
                {clock(hoverFrac * total)}
              </span>
            )}
            {scenes.map((s, i) => (
              <div key={i} className="relative h-1 overflow-hidden rounded-full bg-white/25 transition-all group-hover:h-1.5" style={{ flexGrow: s.seconds, flexBasis: 0 }}>
                <div className="absolute inset-y-0 left-0 bg-rose-500"
                  style={{ width: `${i < cur.scene ? 100 : i > cur.scene ? 0 : Math.min(100, (time / Math.max(0.1, s.seconds)) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1 text-sm">
            <button onClick={toggle} className={btn} aria-label={paused ? "Play" : "Pause"}>
              <Icon d={paused ? "M8 5v14l11-7z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"} />
            </button>
            {hasNext && (
              <button onClick={nextItem} className={btn} aria-label="Next episode" title="Next episode">
                <Icon d="M6 5l9 7-9 7zM16.5 5H19v14h-2.5z" />
              </button>
            )}
            <button onClick={toggleMute} className={btn} aria-label={muted ? "Unmute" : "Mute"}>
              <Icon d={muted ? "M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6" : "M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"} stroke={true} />
            </button>
            <span className="ml-1 tabular-nums text-neutral-200">{clock(elapsed)} / {clock(total)}</span>
            <span className="ml-2 hidden min-w-0 flex-1 truncate text-neutral-400 sm:block">
              {scenes.length > 1 ? `Scene ${cur.scene + 1}/${scenes.length}` : ""}
            </span>
            <span className="flex-1 sm:hidden" />
            <button onClick={toggleFs} className={btn} aria-label={big ? "Exit full screen" : "Full screen"}>
              <Icon d={big ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} stroke={true} />
            </button>
          </div>
        </div>
      </div>
      <audio ref={music} preload="auto" />
    </div>
  );
}

function Icon({ d, className = "h-5 w-5", stroke }: { d: string; className?: string; stroke?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden
      fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : "none"} strokeWidth={stroke ? 2 : 0} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
