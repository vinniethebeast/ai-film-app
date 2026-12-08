// Afleveringen vs teasers. Een serie-video telt pas als aflevering vanaf EPISODE_MIN_SECONDS;
// korter = teaser voor die (geplande) aflevering, waarop kijkers stemmen of hij gemaakt wordt.
export const EPISODE_MIN_SECONDS = Number(process.env.NEXT_PUBLIC_EPISODE_MIN_SECONDS) || 300;
export const GREENLIGHT_VOTES = Number(process.env.NEXT_PUBLIC_GREENLIGHT_VOTES) || 10;
export const MAX_STUDIO_SCENES = 80;

type SceneLike = { status?: string; url?: string; seconds?: number };
type VideoLike = { scenes?: SceneLike[] | null; video_url?: string | null; series_id?: string | null };

export const readyScenes = <S extends SceneLike>(scenes?: S[] | null) => (scenes ?? []).filter((s) => s.status === "klaar" && s.url);

// Speelduur in seconden (oude films zonder scènes: één clip van ±8 sec).
export function runtime(v: VideoLike) {
  const sc = readyScenes(v.scenes);
  if (sc.length) return sc.reduce((t, s) => t + (Number(s.seconds) || 0), 0);
  return v.video_url ? 8 : 0;
}

export const isFullEpisode = (v: VideoLike) => runtime(v) >= EPISODE_MIN_SECONDS;
export const isTeaser = (v: VideoLike) => Boolean(v.series_id) && !isFullEpisode(v);

export function clock(s: number) {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

// Prijs van de regie-assistent groeit met het aantal scènes (lange afleveringen = meer tekst).
export const directorPrice = (scenes: number) => Number((0.03 + scenes * 0.006).toFixed(2));
