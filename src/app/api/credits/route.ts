import { NextResponse, connection } from "next/server";
import { userFromRequest } from "@/lib/server/admin";
import { creditBalance, stripe, stripeReady } from "@/lib/server/credits";
import { packById } from "@/lib/credits";
import { ADMIN_ID, canCreate } from "@/lib/creators";
import { SITE_URL } from "@/lib/site";

// Saldo ophalen.
export async function GET(req: Request) {
  await connection();
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  return NextResponse.json({ balance: await creditBalance(user.id), free: canCreate(user.id), admin: user.id === ADMIN_ID, payments: stripeReady() });
}

// Credits kopen: Stripe Checkout (iDEAL, kaart, enz.). Credits komen erbij via de webhook.
export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!stripeReady()) return NextResponse.json({ error: "Payments open soon." }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const pack = packById(String(b.pack));
  if (!pack) return NextResponse.json({ error: "Unknown pack." }, { status: 400 });
  const back = typeof b.back === "string" && b.back.startsWith("/") ? b.back : "/studio";
  const s = await stripe().checkout.sessions.create({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: pack.eur * 100, product_data: { name: `Seedreel Studio credit · $${pack.usd}`, description: pack.note } } }],
    customer_email: user.email ?? undefined,
    client_reference_id: user.id,
    metadata: { user_id: user.id, pack: pack.id, usd: String(pack.usd) },
    success_url: `${SITE_URL}${back}${back.includes("?") ? "&" : "?"}paid=1`,
    cancel_url: `${SITE_URL}${back}`,
  });
  return NextResponse.json({ url: s.url });
}
