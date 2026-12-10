// Studio-credits: wat je koopt (euro) en wat je krijgt (Studio-tegoed in dollars, zoals de prijzen in de Studio).
// De Studio-prijzen bevatten al de marge (src/lib/pricing.ts); de euro dekt Stripe-kosten en wisselkoers.
export const PACKS = [
  { id: "s", eur: 10, usd: 10, label: "Starter", note: "±1 minute of film" },
  { id: "m", eur: 25, usd: 26, label: "Creator", note: "±3 minutes of film" },
  { id: "l", eur: 50, usd: 54, label: "Studio", note: "a full 5-min episode" },
] as const;
export type PackId = (typeof PACKS)[number]["id"];
export const packById = (id: string) => PACKS.find((p) => p.id === id);
