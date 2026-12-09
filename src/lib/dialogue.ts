// Dialoog uit een bewegingsprompt halen: `Mara whispers: "Someone's here."` → { name: "Mara", line: "Someone's here." }
// Gebruikt voor vaste stemmen, lipsync, voice-over en ondertitels in social clips.
export type Dialogue = { name: string; line: string; offscreen: boolean };

export function dialogueOf(prompt: string | undefined | null): Dialogue | null {
  if (!prompt) return null;
  const m = prompt.match(/([A-Z][\w-]*)(\s*\((?:V\.?O\.?|O\.?S\.?|voice[- ]over|off[- ]screen)\))?[^".:\n]{0,40}:\s*[“"]([^"”]{1,300})[”"]/);
  if (!m) return null;
  const offscreen = Boolean(m[2]) || /\b(voice[- ]over|off[- ]screen|V\.O\.)\b/i.test(prompt);
  return { name: m[1], line: m[3].trim(), offscreen };
}
