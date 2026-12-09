"use client";

import Link from "next/link";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { acceptedTerms, TERMS_VERSION } from "@/lib/legal";

// Voor de Studio: eerst akkoord met de huidige gebruiksvoorwaarden (vastgelegd met tijd, versie en IP-hash).
export default function TermsGate() {
  const { user } = useUser();
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (!user || done || acceptedTerms(user)) return null;

  async function accept() {
    setBusy(true);
    const sb = getSupabase()!;
    const { error } = await sb.auth.updateUser({ data: { terms_version: TERMS_VERSION, terms_at: new Date().toISOString() } });
    if (!error) {
      const { data } = await sb.auth.getSession();
      await fetch("/api/legal", { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token}` } }).catch(() => null);
      setDone(true);
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl bg-neutral-900 p-6">
        <h2 className="text-xl font-black">Before you start</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-neutral-300">
          <li>You are responsible for everything you make and upload.</li>
          <li>Only use faces of yourself or of adults who gave permission. No children, no famous people.</li>
          <li>Romantic or suggestive scenes are fine. Explicit sex, nudity or abuse is not: 1st time a warning, 2nd an official warning, 3rd your account is blocked. Anything sexual with minors or real faces blocks you right away.</li>
        </ul>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>I am 18 or older and I agree to the <Link href="/terms" target="_blank" className="underline">terms of use</Link> and the <Link href="/privacy" target="_blank" className="underline">privacy statement</Link>.</span>
        </label>
        <button onClick={accept} disabled={!ok || busy} className="mt-4 w-full rounded bg-rose-600 py-2 font-bold disabled:opacity-40">
          {busy ? "One moment…" : "Agree and continue"}
        </button>
      </div>
    </div>
  );
}
