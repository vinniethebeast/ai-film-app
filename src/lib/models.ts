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
    model: "MiniMax H3",
    endpoint: "minimax/h3/image-to-video", // zonder beeld = tekst-naar-video
    pricePerSec: 0.06,
    durations: [5, 6, 8, 10],
    blurb: "Best value: top-10 quality for a fraction of the price",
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
export const PORTRAIT_MODEL = "google/nano-banana-3";

export const MAX_SCENES = 6;

export function falInput(q: Quality, prompt: string, seconds: number) {
  if (q === "snel") return { prompt, duration: seconds, resolution: "768P" };
  return { prompt, duration: String(seconds), aspect_ratio: "16:9", generate_audio: true };
}

export const costUsd = (q: Quality, secs: number[]) => secs.reduce((t, s) => t + s * MODELS[q].pricePerSec, 0);
export const euro = (usd: number) => `$${usd.toFixed(2)}`;

// Studio-stappen. Gekozen op prijs-kwaliteit (onderzoek 9 dec 2026, Artificial Analysis-ranglijsten + fal-prijzen):
// - Stills: Nano Banana 3 (edit-ranglijst #5, ~$0.06 per 2K-beeld) > Nano Banana Pro (ouder, $0.15).
// - Animatie: MiniMax H3 (image-to-video top 10, $0.06/s 768P, geluid inbegrepen) als standaard;
//   Kling 4.0 ($0.157/s 720p, tot 30s per shot) als premium. Veo 3.1 ($0.40/s) staat op uitfaseren bij fal.
export const STILL_MODEL_T2I = "google/nano-banana-3";
export const STILL_MODEL_EDIT = "google/nano-banana-3/edit";
export const STILL_PRICE = 0.06; // per 2K-beeld (token-prijs, ruim geschat)
export type Engine = "h3" | "kling4";
export const ENGINES: Record<Engine, { endpoint: string; label: string; perSec: number; durations: number[] }> = {
  h3: { endpoint: "minimax/h3/image-to-video", label: "MiniMax H3 · best value", perSec: 0.06, durations: [5, 6, 8, 10] },
  kling4: { endpoint: "kling/v4/image-to-video", label: "Kling 4.0 · premium, long shots", perSec: 0.157, durations: [3, 5, 8, 10, 15] },
};
export const DEFAULT_ENGINE: Engine = "h3";
// Oude scènes (veo / kling 3) gaan naar het nieuwe equivalent.
export const engineOf = (e?: string): Engine => (e === "kling4" || e === "kling" ? "kling4" : "h3");
export const fitDuration = (engine: Engine, s: number) => {
  const d = ENGINES[engine].durations;
  return d.includes(s) ? s : d.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a));
};
// fal-input per engine. Het beeldformaat (16:9 of 9:16) volgt uit de still.
export function animateInput(engine: Engine, still: string, prompt: string, seconds: number) {
  return engine === "kling4"
    ? { start_image_url: still, prompt, duration: seconds, resolution: "720p" }
    : { image_url: still, prompt, duration: seconds, resolution: "768P", prompt_expansion_mode: "disabled" };
}
export type Format = "16:9" | "9:16";
export const formatOf = (f?: string): Format => (f === "9:16" ? "9:16" : "16:9");

// Bewegingsprompt volgens best practice voor image-to-video: het beeld bepaalt al hoe alles eruitziet,
// dus de prompt beschrijft alleen wat er gebeurt: één duidelijke actie, de camerabeweging, dialoog en geluid.
export const MOTION_GUIDE =
  "The first frame is the exact starting image: keep every face, outfit, prop and the lighting identical to it. The described action is the main event (one clear action, real-time speed); everything else stays subtly alive. One continuous shot, no cuts. Characters speak only the quoted lines, with matching lip-sync. Natural ambient sound that fits the location. No on-screen text, subtitles or logos.";
export const STUDIO_DURATIONS = [3, 4, 5, 6, 8, 10];
// Vaste stemmen per personage (MiniMax Speech 2.8 HD, $0.10 per 1.000 tekens) en lipsync op een still
// (H3 Max Lip Sync: beeld + stem → pratend gezicht, $0.08/s 768P, minimaal 5 sec audio). Onderzoek 9 dec 2026:
// de ingebouwde stem van een videomodel kan per clip anders klinken; makers gebruiken vaste TTS-stemmen.
export const TTS_MODEL = "fal-ai/minimax/speech-2.8-hd";
export const TTS_PRICE_PER_CHAR = 0.0001;
export const LIPSYNC_MODEL = "minimax/h3-max/lip-sync/image-to-video";
export const LIPSYNC_PER_SEC = 0.08;
export const VOICES: { id: string; label: string }[] = [
  { id: "Wise_Woman", label: "Wise woman" },
  { id: "Calm_Woman", label: "Calm woman" },
  { id: "Inspirational_girl", label: "Young woman, warm" },
  { id: "Lively_Girl", label: "Young woman, lively" },
  { id: "Sweet_Girl_2", label: "Girl, soft" },
  { id: "Abbess", label: "Older woman, solemn" },
  { id: "Deep_Voice_Man", label: "Man, deep" },
  { id: "Determined_Man", label: "Man, determined" },
  { id: "Patient_Man", label: "Man, patient" },
  { id: "Elegant_Man", label: "Man, elegant" },
  { id: "Imposing_Manner", label: "Man, imposing" },
  { id: "Casual_Guy", label: "Young man, casual" },
  { id: "Young_Knight", label: "Young man, brave" },
  { id: "Decent_Boy", label: "Boy" },
  { id: "Friendly_Person", label: "Neutral, friendly" },
];
export const voiceOf = (id?: string) => (VOICES.some((v) => v.id === id) ? id! : "Friendly_Person");

export const MUSIC_MODEL = "fal-ai/stable-audio-25/text-to-audio";
export const MUSIC_PRICE = 0.2;

// Stijl per film: elk met vaste stijl-prompts. Standaard fotorealistisch.
export type FilmStyle = "realistic" | "animated3d" | "anime" | "cartoon" | "noir";
export const STYLES: Record<FilmStyle, { label: string; still: string; motion: string; negative: string; engine: Engine }> = {
  realistic: {
    label: "Photorealistic",
    // Huid/haar/kleding-details alleen voor mensen: anders krijgen robots en wezens een mensengezicht en kleren (Victor 12-10).
    still: "Photorealistic film still from a high-budget feature film, shot on ARRI Alexa 35 with anamorphic lenses, motivated practical lighting, realistic proportions, rich tactile texture (worn and scratched materials, dust in the air), true-to-life colors, subtle film grain, shallow depth of field. Deliberate real-world imperfections: dirt and wear, uneven practical lighting, slight lens flaws (soft edges, flare, chromatic aberration). Only for human characters, if there are any: realistic anatomy, visible skin pores and fine lines, fabric weave, slightly asymmetrical faces, small blemishes, freckles or scars, messy flyaway hair, creased and stained clothing, no plastic skin. Robots, machines, creatures and objects look exactly as described, with no human skin, hair or clothing unless the description says so. No smooth, perfect AI look. Not CGI, not a render, not illustrated, no text, no watermark.",
    motion: "Photorealistic live-action footage, natural human motion and expressions with irregular, unpredictable timing (small hesitations, uneven pauses), imperfect handheld framing, slight focus breathing and natural lens flare.",
    negative: "cartoon, anime, CGI, 3D render, plastic skin, waxy faces, distorted or morphing faces, extra fingers, warped hands, text, subtitles, captions, watermark, logo, flicker, low quality, blurry",
    engine: "h3",
  },
  animated3d: {
    label: "3D animation",
    still: "Still from a high-end 3D animated feature film: appealing stylized characters with expressive faces, soft global illumination, rich saturated colors, richly detailed materials and surface textures (fabric, skin, wood, metal), cinematic composition. No text, no watermark.",
    motion: "High-end 3D animated feature film, smooth expressive character animation.",
    negative: "photorealistic, live action, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality, blurry",
    engine: "h3",
  },
  anime: {
    label: "Anime",
    still: "Still from a hand-drawn Japanese anime feature film: clean line art, cel shading, detailed textured painted backgrounds, dramatic cinematic lighting. No text, no watermark.",
    motion: "Hand-drawn anime animation, fluid character motion, consistent line art.",
    negative: "photorealistic, 3D render, live action, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality",
    engine: "h3",
  },
  cartoon: {
    label: "2D cartoon",
    still: "Classic 2D hand-drawn cartoon still: bold clean outlines, flat vibrant colors, simple shapes, playful exaggerated expressions. No text, no watermark.",
    motion: "Classic 2D cartoon animation, bouncy exaggerated motion, consistent outlines.",
    negative: "photorealistic, 3D render, live action, text, subtitles, watermark, logo, flicker, low quality",
    engine: "h3",
  },
  noir: {
    label: "Film noir (B&W)",
    still: "Black-and-white film noir still, photorealistic, high-contrast chiaroscuro lighting, hard shadows through blinds, smoke, 1940s wardrobe and setting, tactile textures of skin, wool and wet streets, 35mm grain, imperfect faces and worn clothing. No color, no text, no watermark.",
    motion: "Black-and-white film noir footage, photorealistic, moody slow camera moves.",
    negative: "color, cartoon, anime, CGI, plastic skin, distorted faces, extra fingers, text, subtitles, watermark, logo, flicker, low quality",
    engine: "h3",
  },
};
export const styleOf = (s?: string): FilmStyle => (s && s in STYLES ? (s as FilmStyle) : "realistic");

// Regie-assistent (LLM via fal.ai OpenRouter). Eerste model dat werkt wordt gebruikt.
export const DIRECTOR_MODELS = ["anthropic/claude-sonnet-5.5", "anthropic/claude-sonnet-5", "anthropic/claude-sonnet-4.6"];
export const DIRECTOR_PRICE = 0.06; // ruwe schatting per plan (vragen ≈ de helft)
export const CHAT_PRICE = 0.02; // schatting per chatbericht met de regisseur (echt meestal 1-3 cent)
// Eigen personage uit een foto: foto-check (klein Claude-model met beeld) + Nano Banana 3 edit naar een nette castingfoto.
export const PHOTO_CHECK_MODELS = ["anthropic/claude-haiku-5.5", "anthropic/claude-haiku-4.5", "anthropic/claude-sonnet-5.5"];
export const PORTRAIT_PRICE = 0.07;
