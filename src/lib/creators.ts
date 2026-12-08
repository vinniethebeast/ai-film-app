// Wie mag films maken (AI kost geld). Komma-gescheiden Supabase user-id's.
// Openzetten voor iedereen: zet NEXT_PUBLIC_CREATOR_IDS op "*" in Vercel.
const raw = process.env.NEXT_PUBLIC_CREATOR_IDS || "7422ca1f-696f-46e9-a5e7-2cefc8f4e686";
const ids = raw.split(",").map((s) => s.trim());

export const canCreate = (userId?: string | null) => Boolean(userId) && (ids.includes("*") || ids.includes(userId!));
export const ADMIN_ID = "7422ca1f-696f-46e9-a5e7-2cefc8f4e686";
