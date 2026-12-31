"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

// Laatste vangnet als zelfs de layout crasht (eigen <html>, geen globale styles).
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; digest?: string } | null;
    track("error", { target: `global ${e?.digest ?? e?.message ?? "unknown"}` }).catch(() => {});
  }, [error]);
  return (
    <html lang="en">
      <body style={{ background: "#0B0B0E", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", paddingTop: 96 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900 }}>Something went wrong</h1>
        <p style={{ color: "#a3a3a3" }}>Seedreel hit a snag. Please try again.</p>
        <button onClick={() => retry()} style={{ marginTop: 24, background: "#C6FF3D", color: "#000", fontWeight: 700, border: 0, borderRadius: 6, padding: "10px 20px", cursor: "pointer" }}>
          Try again
        </button>
        <p style={{ marginTop: 16 }}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- volledige herlaadbeurt is hier juist de bedoeling */}
          <a href="/" style={{ color: "#a3a3a3" }}>Go to Home</a>
        </p>
      </body>
    </html>
  );
}
