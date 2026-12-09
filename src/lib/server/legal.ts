import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { admin } from "./admin";
import { acceptedTerms } from "@/lib/legal";

// IP-adres alleen als hash (bewijs dat het van hetzelfde apparaat kwam, zonder het IP zelf op te slaan).
export function ipHash(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${ip}|${process.env.SUPABASE_SECRET_KEY?.slice(-12) ?? "seedreel"}`).digest("hex").slice(0, 32);
}

// Logboek in de events-tabel (bestaat al, geen extra SQL nodig).
export async function logEvent(e: { type: string; user_id?: string | null; target?: string; ref?: string; anon_id?: string; path?: string; platform?: string }) {
  const { error } = await admin().from("events").insert({
    type: e.type.slice(0, 30), user_id: e.user_id ?? null, target: e.target?.slice(0, 80), ref: e.ref?.slice(0, 40),
    anon_id: e.anon_id?.slice(0, 40), path: e.path?.slice(0, 200), platform: e.platform?.slice(0, 20),
  });
  if (error) console.error("event", e.type, error.message);
}

// Studio-acties alleen na akkoord met de huidige voorwaarden.
export function termsGate(user: Parameters<typeof acceptedTerms>[0]) {
  return acceptedTerms(user) ? null : NextResponse.json({ error: "Accept the terms first (reload the page)." }, { status: 403 });
}
