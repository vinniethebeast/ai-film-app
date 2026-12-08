"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Mode = "hidden" | "prompt" | "ios" | "inapp";

// Registreert de service worker en toont "Install app": op Android/desktop de echte installatie,
// op iPhone/iPad een korte uitleg (Deel → Zet op beginscherm). Verborgen als de app al geïnstalleerd is.
export default function InstallApp() {
  const [mode, setMode] = useState<Mode>("hidden");
  const [open, setOpen] = useState(false);
  const evt = useRef<InstallEvent | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // In de browser binnen Instagram/TikTok/Facebook kun je niets op je beginscherm zetten.
    const inApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|Snapchat|Line\//i.test(ua);
    const first = setTimeout(() => {
      if (ios) setMode(inApp ? "inapp" : "ios");
    }, 0);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      evt.current = e as InstallEvent;
      setMode("prompt");
    };
    const onInstalled = () => {
      evt.current = null;
      setMode("hidden");
      track("install");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(first);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  async function click() {
    if (mode === "prompt" && evt.current) {
      track("install_prompt");
      await evt.current.prompt();
      await evt.current.userChoice;
      // Geïnstalleerd: "appinstalled" volgt. Weggeklikt: de browser biedt het later zelf opnieuw aan.
      evt.current = null;
      setMode("hidden");
      return;
    }
    if (!open) track("install_help");
    setOpen(!open);
  }

  if (mode === "hidden") return null;

  return (
    <div ref={box} className="relative">
      <button onClick={click} className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-neutral-100 hover:border-[#C6FF3D] hover:text-[#C6FF3D]">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
        <span className="hidden sm:inline">Install app</span>
        <span className="sm:hidden">App</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-white/10 bg-neutral-900 p-4 text-sm shadow-2xl">
          <p className="font-bold">Get Seedreel on your home screen</p>
          {mode === "inapp" ? (
            <p className="mt-2 text-neutral-300">
              First open this page in Safari: tap <b>⋯</b> (top right) and choose <b>Open in browser</b>. Then tap Share and <b>Add to Home Screen</b>.
            </p>
          ) : (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-neutral-300">
              <li>
                Tap the <b>Share</b> button{" "}
                <svg viewBox="0 0 24 24" className="inline h-4 w-4 align-[-2px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="share icon">
                  <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1" />
                </svg>{" "}
                in Safari.
              </li>
              <li>Choose <b>Add to Home Screen</b>.</li>
              <li>Tap <b>Add</b>. Seedreel now opens full screen, like an app.</li>
            </ol>
          )}
          <button onClick={() => setOpen(false)} className="mt-3 text-xs text-neutral-400 underline">Close</button>
        </div>
      )}
    </div>
  );
}
