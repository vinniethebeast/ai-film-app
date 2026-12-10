import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { admin } from "@/lib/server/admin";
import { stripe } from "@/lib/server/credits";
import { packById } from "@/lib/credits";

// Stripe meldt een betaling: credits toevoegen (één keer per betaling, dankzij stripe_session uniek).
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== "paid") return NextResponse.json({ ok: true, waiting: true });
    const pack = packById(String(s.metadata?.pack));
    const userId = s.metadata?.user_id ?? s.client_reference_id;
    if (!pack || !userId) return NextResponse.json({ ok: true, ignored: true });
    const { error } = await admin().from("credit_ledger").insert({
      user_id: userId, usd: pack.usd, eur_paid: (s.amount_total ?? pack.eur * 100) / 100, reason: `purchase:${pack.id}`, stripe_session: s.id,
    });
    if (error && !error.message.includes("duplicate")) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
