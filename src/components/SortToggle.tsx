"use client";

export type SortMode = "nieuw" | "best";

export default function SortToggle({ value, onChange }: { value: SortMode; onChange: (m: SortMode) => void }) {
  const b = (m: SortMode, label: string) => (
    <button
      onClick={() => onChange(m)}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${value === m ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex gap-2">
      {b("nieuw", "Nieuwste eerst")}
      {b("best", "Best beoordeeld")}
    </div>
  );
}
