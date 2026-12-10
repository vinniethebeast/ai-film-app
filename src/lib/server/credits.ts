import "server-only";
import Stripe from "stripe";
import { admin } from "./admin";

export const stripeReady = () => Boolean(process.env.STRIPE_SECRET_KEY);
export const stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY!);

// Saldo = gekochte credits min alles wat in de Studio is uitgegeven (cost_usd van je films).
// null = creditsysteem nog niet ingesteld (tabel ontbreekt).
export async function creditBalance(userId: string): Promise<number | null> {
  const db = admin();
  const [{ data: led, error }, { data: vids }] = await Promise.all([
    db.from("credit_ledger").select("usd").eq("user_id", userId),
    db.from("videos").select("cost_usd").eq("user_id", userId),
  ]);
  if (error) return null;
  if (!led?.length) return 0;
  const bought = led.reduce((t, r) => t + Number(r.usd), 0);
  const spent = (vids ?? []).reduce((t, v) => t + Number(v.cost_usd || 0), 0);
  return Number((bought - spent).toFixed(2));
}
