// Niveaus en mijlpalen voor makers. Doelen om naar te streven, en straks de basis voor adverteerders.

export type CreatorStats = {
  films: number;
  views: number;
  followers: number;
  likes: number;
  avg: number; // gemiddeld aantal sterren 0-5
  ratings: number;
};

export const levels = [
  { name: "Rookie", need: { films: 0, followers: 0, views: 0, avg: 0 } },
  { name: "Talent", need: { films: 3, followers: 10, views: 1_000, avg: 0 } },
  { name: "Regisseur", need: { films: 10, followers: 100, views: 10_000, avg: 3.5 } },
  { name: "Meester", need: { films: 25, followers: 1_000, views: 100_000, avg: 4 } },
  { name: "Legende", need: { films: 50, followers: 10_000, views: 1_000_000, avg: 4.3 } },
] as const;

const meets = (s: CreatorStats, n: (typeof levels)[number]["need"]) =>
  s.films >= n.films && s.followers >= n.followers && s.views >= n.views && (n.avg === 0 || (s.ratings >= 5 && s.avg >= n.avg));

export function levelFor(s: CreatorStats) {
  let i = 0;
  levels.forEach((l, idx) => { if (meets(s, l.need)) i = idx; });
  return { current: levels[i], next: levels[i + 1] ?? null, index: i };
}

export const milestones: { label: string; icon: string; done: (s: CreatorStats) => boolean }[] = [
  { label: "Eerste film gepost", icon: "🎬", done: (s) => s.films >= 1 },
  { label: "100 weergaven", icon: "👀", done: (s) => s.views >= 100 },
  { label: "Eerste 10 volgers", icon: "🤝", done: (s) => s.followers >= 10 },
  { label: "50 duimpjes", icon: "👍", done: (s) => s.likes >= 50 },
  { label: "1.000 weergaven", icon: "🔥", done: (s) => s.views >= 1_000 },
  { label: "Gemiddeld 4+ sterren", icon: "⭐", done: (s) => s.ratings >= 5 && s.avg >= 4 },
  { label: "100 volgers", icon: "🚀", done: (s) => s.followers >= 100 },
  { label: "10.000 weergaven", icon: "🏆", done: (s) => s.views >= 10_000 },
];

// Eén score van 0-100 die adverteerders straks kunnen gebruiken om makers te vergelijken.
export function deepreelScore(s: CreatorStats) {
  const bereik = Math.min(1, Math.log10(1 + s.views) / 6); // 1M weergaven = max
  const fans = Math.min(1, Math.log10(1 + s.followers) / 5); // 100K volgers = max
  const kwaliteit = s.ratings >= 3 ? s.avg / 5 : 0.5;
  const betrokkenheid = s.views ? Math.min(1, (s.likes / s.views) * 10) : 0;
  return Math.round(100 * (0.3 * bereik + 0.25 * fans + 0.3 * kwaliteit + 0.15 * betrokkenheid));
}
