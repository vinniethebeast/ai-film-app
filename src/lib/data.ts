// Voorbeelddata voor het prototype. Later komt dit uit de database (Supabase).

export type Maker = {
  handle: string;
  name: string;
  level: "Rookie" | "Regisseur" | "Meester";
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
};

export const makers: Maker[] = [
  { handle: "luna", name: "Luna Verbeek", level: "Meester", bio: "Maakt sci-fi shorts over steden die nooit slapen.", followers: 12840, verified: true },
  { handle: "kas", name: "Kas de Wit", level: "Regisseur", bio: "Horror en mysterie, altijd met een twist aan het eind.", followers: 4310, verified: true },
  { handle: "noor", name: "Noor Haddad", level: "Rookie", bio: "Net begonnen. Natuur, water en rustige beelden.", followers: 212, verified: false },
];

export const videos: Video[] = [
  { id: "neon-stad", title: "Neon Stad", maker: "luna", theme: "Sci-fi", description: "Een duik in een eindeloze stad van licht.", prompt: "Endless fractal neon city, slow zoom, cinematic", model: "Veo 3.1 Lite", durationSec: 8, views: 184_302, uploadedDaysAgo: 2 },
  { id: "zonnestorm", title: "Zonnestorm", maker: "luna", theme: "Sci-fi", description: "Een ruimteschip vliegt de kern van een zonnestorm in.", prompt: "Spaceship diving into a golden solar storm, deep zoom", model: "Veo 3.1 Lite", durationSec: 8, views: 96_120, uploadedDaysAgo: 5 },
  { id: "signaal", title: "Het Signaal", maker: "kas", theme: "Horror", description: "Een vreemd patroon verschijnt op elk scherm in de stad.", prompt: "Glitching pattern spreading over screens, eerie", model: "Kling 2.5", durationSec: 8, views: 58_744, uploadedDaysAgo: 1 },
  { id: "leven", title: "Uitbraak", maker: "kas", theme: "Horror", description: "Iets groeit. En het stopt niet.", prompt: "Red organic cells multiplying in the dark", model: "Veo 3.1 Lite", durationSec: 8, views: 41_009, uploadedDaysAgo: 9 },
  { id: "glitch", title: "Kanaal 404", maker: "kas", theme: "Experimenteel", description: "Wat als de tv terugkijkt?", prompt: "Retro tv test pattern melting into colors", model: "Wan 2.5", durationSec: 8, views: 12_530, uploadedDaysAgo: 3 },
  { id: "oceaan", title: "Diepzee", maker: "noor", theme: "Natuur", description: "Rustige beelden van de diepe oceaan.", prompt: "Calm deep ocean light, gentle movement", model: "Veo 3.1 Lite", durationSec: 8, views: 3_214, uploadedDaysAgo: 0 },
  { id: "woestijn", title: "Woestijnzon", maker: "noor", theme: "Natuur", description: "De zon komt op boven een eindeloze woestijn.", prompt: "Desert sunrise, warm glow, slow", model: "Veo 3.1 Lite", durationSec: 8, views: 1_877, uploadedDaysAgo: 4 },
  { id: "nachtvlucht", title: "Nachtvlucht", maker: "luna", theme: "Experimenteel", description: "Een droom in paars en zwart.", prompt: "Purple dreamlike night flight, abstract", model: "Kling 2.5", durationSec: 8, views: 22_610, uploadedDaysAgo: 12 },
];

export const getVideo = (id: string) => videos.find((v) => v.id === id);
export const getMaker = (handle: string) => makers.find((m) => m.handle === handle);
export const videosByMaker = (handle: string) => videos.filter((v) => v.maker === handle);
export const themes = Array.from(new Set(videos.map((v) => v.theme)));

export const videoSrc = (v: Video) => `/demo/${v.id}.mp4`;
export const posterSrc = (v: Video) => `/demo/${v.id}.jpg`;

export function formatViews(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} mln. weergaven`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(".", ",")}K weergaven`;
  return `${n} weergaven`;
}

export function formatAge(days: number) {
  if (days === 0) return "vandaag";
  if (days === 1) return "gisteren";
  return `${days} dagen geleden`;
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
