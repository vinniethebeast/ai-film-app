"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

async function call(method: "GET" | "PUT", body?: unknown) {
  const { data } = await getSupabase()!.auth.getSession();
  const r = await fetch("/api/admin/director", {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json().catch(() => ({ error: "Something went wrong." }));
}

// Beheerder: de vaste instructies van de regie-assistent zelf aanpassen (gelden voor iedereen in de Studio).
export default function DirectorRulesAdmin() {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState("");
  const [def, setDef] = useState("");
  const [custom, setCustom] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || def) return;
    call("GET").then((j) => {
      if (j.error) return setMsg(j.error);
      setRules(j.rules); setDef(j.default); setCustom(j.custom);
    });
  }, [open, def]);

  async function save(reset = false) {
    setBusy(true); setMsg("");
    const j = await call("PUT", reset ? { reset: true } : { rules });
    setBusy(false);
    if (j.error) return setMsg(j.error);
    if (reset) setRules(def);
    setCustom(!reset && rules !== def);
    setMsg("✓ Saved. The director uses this from the next message (within a minute).");
  }

  return (
    <section className="mt-6 rounded-lg bg-neutral-900 p-5">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <h2 className="font-bold">🎬 Director instructions</h2>
        <span className="text-sm text-neutral-400">{open ? "Hide" : "Edit"}</span>
      </button>
      {open && (
        <div className="mt-3">
          <p className="text-sm text-neutral-400">
            The fixed rules the director assistant follows for every maker. Write in any language. {custom ? "You’re using your own version." : "This is the standard version."}
          </p>
          <textarea value={rules} onChange={(e) => setRules(e.target.value)} rows={18} maxLength={30000}
            className="mt-3 w-full rounded bg-neutral-800 p-3 font-mono text-xs leading-relaxed outline-none ring-rose-500 focus:ring-2" />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button onClick={() => save()} disabled={busy || !rules} className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40">
              {busy ? "Saving…" : "Save"}
            </button>
            <button onClick={() => save(true)} disabled={busy} className="text-sm text-neutral-400 underline">Back to standard</button>
            {msg && <span className="text-sm text-emerald-400">{msg}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
