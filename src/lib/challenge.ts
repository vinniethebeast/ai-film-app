// Episode Challenge: gedeelde types en datumlogica (client + server).

export type Challenge = {
  id: string;
  month: string; // 2026-12
  series_id: string;
  brief: string;
  season: number;
  episode: number;
  starts_at: string;
  submit_until: string;
  vote_until: string;
  vetoed: string[];
  winner_video_id: string | null;
  picked_by: "auto" | "admin" | null;
  closed_at: string | null;
  created_at: string;
};

export type Entry = {
  video_id: string;
  user_id: string;
  title: string;
  maker: string;
  handle: string | null;
  video_url: string | null;
  created_at: string;
  votes: number;
  avg: number;
  expert: number;
  likes: number;
  views: number;
  score: number;
  vetoed: boolean;
};

export type ChallengeView = {
  challenge: Challenge;
  series: { id: string; title: string; description: string | null; user_id: string } | null;
  entries: Entry[];
  winner: Entry | null;
};

export type Phase = "upcoming" | "submit" | "vote" | "closed";

export function phaseOf(c: Pick<Challenge, "starts_at" | "submit_until" | "vote_until" | "closed_at">, now: number): Phase {
  if (c.closed_at || now >= Date.parse(c.vote_until)) return "closed";
  if (now < Date.parse(c.starts_at)) return "upcoming";
  if (now < Date.parse(c.submit_until)) return "submit";
  return "vote";
}

// Tot wanneer loopt de huidige fase?
export function deadlineOf(c: Pick<Challenge, "starts_at" | "submit_until" | "vote_until">, phase: Phase): string | null {
  if (phase === "upcoming") return c.starts_at;
  if (phase === "submit") return c.submit_until;
  if (phase === "vote") return c.vote_until;
  return null;
}

export const PHASE_LABEL: Record<Phase, string> = {
  upcoming: "Starts in",
  submit: "Submissions close in",
  vote: "Voting ends in",
  closed: "Closed",
};

// Standaard schema: dag 1-21 inzenden, dag 22 t/m einde maand stemmen (UTC).
export function challengeDates(month: string, now = Date.now()) {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const first = Date.UTC(y, mo, 1);
  const submit = Date.UTC(y, mo, 22);
  const end = Date.UTC(y, mo + 1, 1);
  const starts = Math.max(first, now);
  if (starts >= submit - 3 * 864e5) return null; // minder dan 3 dagen om in te zenden
  return { starts_at: new Date(starts).toISOString(), submit_until: new Date(submit).toISOString(), vote_until: new Date(end).toISOString() };
}

export const monthLabel = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
};

export function countdown(ms: number) {
  if (ms <= 0) return "0s";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}h ${p(m)}m ${p(sec)}s`;
}
