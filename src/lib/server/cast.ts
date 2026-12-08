import "server-only";

export type Character = { name: string; look: string; voice: string | null; image_url: string | null; voice_only?: boolean };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const nameRe = (n: string, flags = "i") => new RegExp(`\\b${esc(n)}\\b`, flags);
const QUOTES = /("[^"]*"|“[^”]*”)/;

// Past fn alleen toe op tekst buiten aanhalingstekens (dialoog blijft ongemoeid).
export const outsideQuotes = (text: string, fn: (t: string) => string) =>
  text.split(QUOTES).map((part, i) => (i % 2 ? part : fn(part))).join("");

export const STYLE =
  "Natural cinematic acting and camera movement; characters stay in the scene and never pose for or stare into the camera.";


// Wie wordt genoemd (ook in dialoog) en wie is echt in beeld (naam buiten dialoog, niet "alleen stem").
export function castIn(prompt: string, cast: Character[]) {
  let outside = "";
  outsideQuotes(prompt, (t) => ((outside += ` ${t}`), t));
  const mentioned = cast.filter((c) => nameRe(c.name).test(prompt));
  const onScreen = mentioned.filter((c) => !c.voice_only && nameRe(c.name).test(outside));
  return { mentioned, onScreen };
}

export const voiceLine = (chars: Character[]) => {
  const v = chars.filter((c) => c.voice).map((c) => `${c.name}: ${c.voice}`);
  return v.length ? `Voices: ${v.join("; ")}.` : "";
};
