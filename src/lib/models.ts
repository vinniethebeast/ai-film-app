// AI-videomodellen via fal.ai. Prijzen in USD per seconde (met geluid), december 2026.
export type Quality = "snel" | "bioscoop";

export const MODELS: Record<Quality, {
  label: string;
  model: string;
  endpoint: string;
  pricePerSec: number;
  durations: number[]; // toegestane scène-lengtes in seconden
  blurb: string;
}> = {
  snel: {
    label: "Snel",
    model: "Veo 3.1 Lite",
    endpoint: "fal-ai/veo3.1/lite",
    pricePerSec: 0.05,
    durations: [4, 6, 8],
    blurb: "Goedkoop, goed om ideeën te testen",
  },
  bioscoop: {
    label: "Bioscoop",
    model: "Kling 3 Pro",
    endpoint: "fal-ai/kling-video/v3/pro/text-to-video",
    pricePerSec: 0.168,
    durations: [5, 10, 15],
    blurb: "Veel betere beelden, tot 15 sec per scène",
  },
};

// Met vaste personages gebruikt Bioscoop dit model (zelfde gezichten in elke scène)
export const KLING_REFERENCE = "fal-ai/kling-video/o3/pro/reference-to-video";
export const PORTRAIT_MODEL = "fal-ai/flux/dev";

export const MAX_SCENES = 6;
export const EUR_PER_USD = 0.92;

export function falInput(q: Quality, prompt: string, seconds: number) {
  if (q === "snel")
    return { prompt, duration: `${seconds}s`, resolution: "720p", aspect_ratio: "16:9", generate_audio: true };
  return { prompt, duration: String(seconds), aspect_ratio: "16:9", generate_audio: true };
}

export const costUsd = (q: Quality, secs: number[]) => secs.reduce((t, s) => t + s * MODELS[q].pricePerSec, 0);
export const euro = (usd: number) => `€${(usd * EUR_PER_USD).toFixed(2).replace(".", ",")}`;

// Studio-stappen
export const STILL_MODEL_T2I = "fal-ai/nano-banana";
export const STILL_MODEL_EDIT = "fal-ai/nano-banana/edit";
export const STILL_PRICE = 0.04; // per beeld
export const ANIMATE_MODEL = "fal-ai/kling-video/v3/pro/image-to-video";
export const ANIMATE_PRICE_PER_SEC = 0.168; // met geluid
export const STUDIO_DURATIONS = [3, 5, 8, 10];
export const MUSIC_MODEL = "fal-ai/stable-audio-25/text-to-audio";
export const MUSIC_PRICE = 0.2;
