// Vaste kleur per maker (zelfde naam = zelfde kleur), zodat initialen-avatars van elkaar te onderscheiden zijn.
const COLORS = ["#e11d48", "#7c3aed", "#2563eb", "#0891b2", "#059669", "#d97706", "#db2777", "#4f46e5"];

export function avatarColor(key: string | null | undefined) {
  const s = key || "?";
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}
