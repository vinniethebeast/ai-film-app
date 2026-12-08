"use client";

import { useState } from "react";

// Knop met bevestigingsstap (geen browser-popup). Optioneel een vinkje, bv. "ook alles verbergen".
export default function ConfirmButton({
  label, question, confirmLabel = "Yes", onConfirm, option, className = "",
}: {
  label: string;
  question: string;
  confirmLabel?: string;
  onConfirm: (option: boolean) => Promise<string | null | void>;
  option?: { label: string; default?: boolean };
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [opt, setOpt] = useState(option?.default ?? false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={`text-xs text-rose-400 underline hover:text-rose-300 ${className}`}>
        {label}
      </button>
    );

  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded border border-rose-500/40 bg-rose-600/10 px-2 py-1 text-xs">
      <span>{question}</span>
      {option && (
        <label className="flex items-center gap-1 text-neutral-300">
          <input type="checkbox" checked={opt} onChange={(e) => setOpt(e.target.checked)} /> {option.label}
        </label>
      )}
      <button type="button" disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          const r = await onConfirm(opt);
          setBusy(false);
          if (r) setErr(r);
          else setOpen(false);
        }}
        className="rounded bg-rose-600 px-2 py-0.5 font-bold disabled:opacity-50">
        {busy ? "…" : confirmLabel}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-neutral-400 underline">Cancel</button>
      {err && <span className="text-rose-300">{err}</span>}
    </span>
  );
}
