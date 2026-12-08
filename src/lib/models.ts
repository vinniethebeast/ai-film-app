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
    label: "Fast",
    model: "Veo 3.1 Lite",
    endpoint: "fal-ai/veo3.1/lite",
    pricePerSec: 0.05,
    durations: [4, 6, 8],
    blurb: "Cheap, good for testing ideas",
  },
  bioscoop: {
    label: "Cinema",
    model: "Kling 3 Pro",
    endpoint: "fal-ai/kling-video/v3/pro/text-to-video",
    pricePerSec: 0.168,
    durations: [5, 10, 15],
    blurb: "Much better visuals, up to 15 sec per scene",
  },
};

// Met vaste personages gebruikt Bioscoop dit model (zelfde gezichten in elke scène)
export const KLING_REFERENCE = "fal-ai/kling-video/o3/pro/reference-to-video";
export const PORTRAIT_MODEL = "fal-ai/nano-banana-pro";

export const MAX_SCENES = 6;

export function falInput(q: Quality, prompt: string, seconds: number) {
  if (q === "snel")
    return { prompt, duration: `${seconds}s`, resolution: "720p", aspect_ratio: "16:9", generate_audio: true };
  return { prompt, duration: String(seconds), aspect_ratio: "16:9", generate_audio: true };
}

export const costUsd = (q: Quality, secs: number[]) => secs.reduce((t, s) => t + s * MODELS[q].pricePerSec, 0);
export const euro = (usd: number) => `$${usd.toFixed(2)}`;

// Studio-stappen
// Kwaliteit eerst: Nano Banana Pro (Gemini 3 Pro Image) in 2K, beste gezichtsconsistentie met referenties.
export const STILL_MODEL_T2I = "fal-ai/nano-banana-pro";
export const STILL_MODEL_EDIT = "fal-ai/nano-banana-pro/edit";
export const STILL_PRICE = 0.15; // per beeld (1K/2K zelfde prijs)
export type Engine = "veo" | "kling";
export const ENGINES: Record<Engine, { endpoint: string; label: string; perSec: number; durations: number[] }> = {
  veo: { endpoint: "fal-ai/veo3.1/image-to-video", label: "Veo 3.1 · 1080p · most realistic", perSec: 0.4, durations: [4, 6, 8] },
  kling: { endpoint: "fal-ai/kling-video/v3/pro/image-to-video", label: "Kling 3 Pro · up to 10 sec", perSec: 0.168, durations: [3, 5, 8, 10] },
};
export const DEFAULT_ENGINE: Engine = "veo";
export const engineOf = (e?: string): Engine => (e === "kling" ? "kling" : "veo");
export const fitDuration = (engine: Engine, s: number) => {
  const d = ENGINES[engine].durations;
  return d.includes(s) ? s : d.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a));
};
export const STUDIO_DURATIONS = [3, 4, 5, 6, 8, 10];
export const MUSIC_MODEL = "fal-ai/stable-audio-25/text-to-audio";
export const MUSIC_PRICE = 0.2;

// Stijl per film: elk met vaste stijl-prompts. Standaard fotorealistisch.
export type FilmStyle = "realistic" | "animated3d" | "anime" | "cartoon" | "noir";
export const STYLES: Record<FilmStyle, { label: string; still: string; motion: string; negative: string; engine: Engine }> = {
  realistic: {
    label: "Photorealistic",
    still: "Photorealistic film still from a high-budget feature film, shot on ARRI Alexa 35 with anamorphic lenses, 16:9, motivated practical lighting, realistic proportions and anatomy, rich tactile texture (visible skin pores and fine lines, fabric weave, worn and scratched materials, dust in the air), true-to-life colors, subtle film grain, shallow depth of field. Deliberate real-world imperfections: slightly asymmetrical faces, small blemishes, freckles or scars, messy flyaway hair, creased and stained clothing, dirt and wear, uneven practical lighting, slight lens flaws (soft edges, flare, chromatic aberration). No smooth, perfect AI look. Not CGI, not a render, not illustrated, no plastic skin, no text, no watermark.",
    motion: "Photorealistic live-action footage, natural human motion and expressions with irregular, unpredictable timing (small hesitations, uneven pauses), imperfect handheld framing, slight focus breathing and natural lens flare.",
    negative: "cartoon, anime, CGI, 3D render, plastic skin, waxy faces, distorted or morphing faces, extra fingers, warped hands, text, subtitles, captions, watermark, logo, flicker, low quality, blurry",
    engine: "veo",
  },
  animated3d: {
    label: "3D animation",
    still: "Still from a high-end 3D animated feature film: appealing stylized characters with expressive faces, soft global illumination, rich saturated colors, richly detailed materials and surface textures (fabric, skin, wood, metal), cinematic composition, 16:9. No text, no watermark.",
    motion: "High-end 3D animated feature film, smooth expressive character animation.",
    negative: "photorealistic, live action, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality, blurry",
    engine: "kling",
  },
  anime: {
    label: "Anime",
    still: "Still from a hand-drawn Japanese anime feature film: clean line art, cel shading, detailed textured painted backgrounds, dramatic cinematic lighting, 16:9. No text, no watermark.",
    motion: "Hand-drawn anime animation, fluid character motion, consistent line art.",
    negative: "photorealistic, 3D render, live action, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality",
    engine: "kling",
  },
  cartoon: {
    label: "2D cartoon",
    still: "Classic 2D hand-drawn cartoon still: bold clean outlines, flat vibrant colors, simple shapes, playful exaggerated expressions, 16:9. No text, no watermark.",
    motion: "Classic 2D cartoon animation, bouncy exaggerated motion, consistent outlines.",
    negative: "photorealistic, 3D render, live action, text, subtitles, watermark, logo, flicker, low quality",
    engine: "kling",
  },
  noir: {
    label: "Film noir (B&W)",
    still: "Black-and-white film noir still, photorealistic, high-contrast chiaroscuro lighting, hard shadows through blinds, smoke, 1940s wardrobe and setting, tactile textures of skin, wool and wet streets, 35mm grain, imperfect faces and worn clothing, 16:9. No color, no text, no watermark.",
    motion: "Black-and-white film noir footage, photorealistic, moody slow camera moves.",
    negative: "color, cartoon, anime, CGI, plastic skin, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality",
    engine: "veo",
  },
};
export const styleOf = (s?: string): FilmStyle => (s && s in STYLES ? (s as FilmStyle) : "realistic");

// Regie-assistent (LLM via fal.ai OpenRouter). Eerste model dat werkt wordt gebruikt.
export const DIRECTOR_MODELS = ["anthropic/claude-sonnet-5.5", "anthropic/claude-sonnet-5", "anthropic/claude-sonnet-4.6"];
export const DIRECTOR_PRICE = 0.06; // ruwe schatting per plan (vragen ≈ de helft)
