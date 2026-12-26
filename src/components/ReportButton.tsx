"use client";

import { useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { REPORT_REASONS } from "@/lib/legal";

// Melden van een film (ook zonder account). Snelle verwijderprocedure: zie /terms.
export default function ReportButton({ videoId }: { videoId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function send() {
    setBusy(true); setMsg("");
    const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
    const r = await fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json", ...(data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}) },
      body: JSON.stringify({ video_id: videoId, reason, details, email }),
    });
    const j = await r.json().catch(() => ({ error: "Something went wrong." }));
    setBusy(false);
    if (!r.ok) return setMsg(j.error);
    setMsg(j.hidden ? "Thanks. The film is offline while we check it." : "Thanks. We’ll look at it as soon as possible.");
    setReason("");
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-xs text-neutral-500 underline hover:text-neutral-300">⚑ Report</button>;
  return (
    <div className="mt-3 w-full rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-sm">
      <div className="flex items-center justify-between">
        <p className="font-bold">Report this film</p>
        <button onClick={() => setOpen(false)} aria-label="Close" className="text-neutral-400">✕</button>
      </div>
      {msg && !reason ? <p className="mt-2 text-emerald-400">{msg}</p> : (
        <>
          <div className="mt-2 space-y-1">
            {REPORT_REASONS.map((r) => (
              <label key={r.id} className="flex items-center gap-2">
                <input type="radio" name="reason" checked={reason === r.id} onChange={() => setReason(r.id)} /> {r.label}
              </label>
            ))}
          </div>
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={150} rows={2} placeholder="What’s wrong? (optional)"
            className="mt-2 w-full rounded bg-neutral-800 px-3 py-2 outline-none" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} maxLength={45} type="email" placeholder="Your email, if we may contact you (optional)"
            className="mt-2 w-full rounded bg-neutral-800 px-3 py-2 outline-none" />
          <button onClick={send} disabled={!reason || busy} className="mt-2 rounded bg-white px-4 py-1.5 font-bold text-black disabled:opacity-40">{busy ? "Sending…" : "Send report"}</button>
          {msg && <p className="mt-2 text-rose-400">{msg}</p>}
          <p className="mt-2 text-xs text-neutral-500">How we handle reports: <Link href="/terms" className="underline">terms</Link>, section 8.</p>
        </>
      )}
    </div>
  );
}
