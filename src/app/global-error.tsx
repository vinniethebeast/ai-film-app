"use client";

// Laatste vangnet als zelfs de layout crasht (eigen <html>, geen globale styles).
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#0B0B0E", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", paddingTop: 96 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900 }}>Something went wrong</h1>
        <p style={{ color: "#a3a3a3" }}>Seedreel hit a snag. Please try again.</p>
        <button onClick={() => retry()} style={{ marginTop: 24, background: "#C6FF3D", color: "#000", fontWeight: 700, border: 0, borderRadius: 6, padding: "10px 20px", cursor: "pointer" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
