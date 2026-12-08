// Voorbeelddata voor het prototype. Later komt dit uit de database (Supabase).
import { GENRES } from "./genres";

export type Maker = {
  handle: string;
  name: string;
  level: "Rookie" | "Director" | "Master";
  bio: string;
  followers: number;
  verified: boolean;
};

export type Video = {
  id: string;
  title: string;
  maker: string; // handle van de maker
  theme: string;
  description: string;
  prompt: string;
  model: string;
  durationSec: number;
  views: number;
  uploadedDaysAgo: number;
  likes: number;
  publiek: number; // publieksscore 0-5 sterren
  kenner: number; // kennersscore 0-5 sterren
  stemmen: number; // aantal beoordelingen
};

export const makers: Maker[] = [
  { handle: "luna", name: "Luna Verbeek", level: "Master", bio: "Makes sci-fi shorts about cities that never sleep.", followers: 12840, verified: true },
  { handle: "kas", name: "Kas de Wit", level: "Director", bio: "Horror and mystery, always with a twist at the end.", followers: 4310, verified: true },
  { handle: "noor", name: "Noor Haddad", level: "Rookie", bio: "Just started. Nature, water and calm visuals.", followers: 212, verified: false },
];

export const videos: Video[] = [
  { id: "neon-stad", title: "Neon City", maker: "luna", theme: "Sci-fi", description: "A dive into an endless city of light.", prompt: "Endless fractal neon city, slow zoom, cinematic", model: "Veo 3.1 Lite", durationSec: 8, views: 184_302, uploadedDaysAgo: 2, likes: 9120, publiek: 4.2, kenner: 4.45, stemmen: 1302 },
  { id: "zonnestorm", title: "Solar Storm", maker: "luna", theme: "Sci-fi", description: "A spaceship flies into the core of a solar storm.", prompt: "Spaceship diving into a golden solar storm, deep zoom", model: "Veo 3.1 Lite", durationSec: 8, views: 96_120, uploadedDaysAgo: 5, likes: 4410, publiek: 4.05, kenner: 4.3, stemmen: 712 },
  { id: "signaal", title: "The Signal", maker: "kas", theme: "Horror", description: "A strange pattern appears on every screen in the city.", prompt: "Glitching pattern spreading over screens, eerie", model: "Kling 2.5", durationSec: 8, views: 58_744, uploadedDaysAgo: 1, likes: 3380, publiek: 3.95, kenner: 4.15, stemmen: 640 },
  { id: "leven", title: "Outbreak", maker: "kas", theme: "Horror", description: "Something is growing. And it won't stop.", prompt: "Red organic cells multiplying in the dark", model: "Veo 3.1 Lite", durationSec: 8, views: 41_009, uploadedDaysAgo: 9, likes: 1904, publiek: 3.6, kenner: 3.4, stemmen: 388 },
  { id: "glitch", title: "Channel 404", maker: "kas", theme: "Experimental", description: "What if the TV watches back?", prompt: "Retro tv test pattern melting into colors", model: "Wan 2.5", durationSec: 8, views: 12_530, uploadedDaysAgo: 3, likes: 611, publiek: 3.45, kenner: 3.85, stemmen: 140 },
  { id: "oceaan", title: "Deep Sea", maker: "noor", theme: "Nature", description: "Calm footage of the deep ocean.", prompt: "Calm deep ocean light, gentle movement", model: "Veo 3.1 Lite", durationSec: 8, views: 3_214, uploadedDaysAgo: 0, likes: 198, publiek: 3.7, kenner: 3.5, stemmen: 41 },
  { id: "woestijn", title: "Desert Sun", maker: "noor", theme: "Nature", description: "The sun rises over an endless desert.", prompt: "Desert sunrise, warm glow, slow", model: "Veo 3.1 Lite", durationSec: 8, views: 1_877, uploadedDaysAgo: 4, likes: 102, publiek: 3.5, kenner: 3.25, stemmen: 22 },
  { id: "nachtvlucht", title: "Night Flight", maker: "luna", theme: "Experimental", description: "A dream in purple and black.", prompt: "Purple dreamlike night flight, abstract", model: "Kling 2.5", durationSec: 8, views: 22_610, uploadedDaysAgo: 12, likes: 1201, publiek: 3.8, kenner: 4.05, stemmen: 259 },
];

export const getVideo = (id: string) => videos.find((v) => v.id === id);
export const getMaker = (handle: string) => makers.find((m) => m.handle === handle);
export const videosByMaker = (handle: string) => videos.filter((v) => v.maker === handle);
// Genres die makers kunnen kiezen (Studio, Maak, API-controle).
export const themes: string[] = [...GENRES];
// Genres van de voorbeeldfilms (ranglijst-tabs).
export const demoThemes = Array.from(new Set(videos.map((v) => v.theme)));

export const videoSrc = (v: Video) => `/demo/${v.id}.mp4`;
export const posterSrc = (v: Video) => `/demo/${v.id}.jpg`;

export function formatViews(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K views`;
  return `${n} ${n === 1 ? "view" : "views"}`;
}

export function formatAge(days: number) {
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const deelscores = ["Story", "Visuals", "Sound", "Realism", "Originality"] as const;

export const formatScore = (n: number) => n.toFixed(1);
