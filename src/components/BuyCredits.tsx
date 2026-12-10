"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { PACKS } from "@/lib/credits";

// Studio-credits kopen (Stripe). Laat ook het saldo zien.
type State = { balance: number | null; free: boolean; admin?: boolean; payments: boolean };

async function auth() {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  return { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` };
}

export function useCredits() {
  const [s, setS] = useState<State | null>(null);
  useEffect(() => {
    auth().then((h) => fetch("/api/credits", { headers: h })).then((r) => r.json()).then((d) => !d.error && setS(d)).catch(() => {});
  }, []);
  return s;
}

export default function BuyCredits({ back = "/studio", compact }: { back?: string; compact?: boolean }) {
  const s = useCredits();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [paid] = useState(() => typeof window !== "undefined" && new URLSearchParams(location.search).get("paid") === "1");
  if (!s || (s.free && !s.admin)) return null;

  const buy = async (pack: string) => {
    setErr("");
    setBusy(pack);
    try {
      const r = await fetch("/api/credits", { method: "POST", headers: await auth(), body: JSON.stringify({ pack, back }) }).then((x) => x.json());
      if (r.error) throw new Error(r.error);
      window.location.assign(r.url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment failed.");
      setBusy("");
    }
  };

  return (
    <section className={`rounded-xl bg-neutral-900 ${compact ? "p-4" : "p-5"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">Studio credit{s.admin ? " (test the payment here)" : ""}</h2>
        <p className="text-sm">Balance: <b className="text-[#C6FF3D]">${(s.balance ?? 0).toFixed(2)}</b></p>
      </div>
      {paid && <p className="mt-2 rounded bg-[#C6FF3D]/10 p-2 text-sm text-[#C6FF3D]">Thanks! Your credit is added within a minute. Refresh if you don’t see it yet.</p>}
      {!s.payments ? (
        <p className="mt-2 text-sm text-neutral-400">Buying credit opens soon.</p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {PACKS.map((p) => (
            <button key={p.id} onClick={() => buy(p.id)} disabled={busy !== ""}
              className="rounded-lg border border-neutral-700 p-3 text-left hover:border-[#C6FF3D] disabled:opacity-50">
              <p className="text-xs text-neutral-400">{p.label}</p>
              <p className="text-xl font-black">€{p.eur}</p>
              <p className="text-sm text-[#C6FF3D]">${p.usd} credit</p>
              <p className="text-xs text-neutral-500">{busy === p.id ? "Opening checkout…" : p.note}</p>
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
      <p className="mt-2 text-xs text-neutral-500">Pay with iDEAL, card and more. Credit never expires. You only pay for what the AI makes.</p>
    </section>
  );
}
