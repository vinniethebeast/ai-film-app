import type { MetadataRoute } from "next";

// Maakt Seedreel installeerbaar als app (beginscherm / bureaublad), zonder adresbalk.
export default function manifest(): MetadataRoute.Manifest {
  const icon = (src: string, sizes: string, purpose: "any" | "maskable") => ({ src, sizes, type: "image/png", purpose });
  return {
    id: "/",
    name: "Seedreel",
    short_name: "Seedreel",
    description: "Watch, rate and support AI films from new creators.",
    // ref=app: app-gebruik zichtbaar als bron in /groei
    start_url: "/?ref=app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0B0B0E",
    theme_color: "#0B0B0E",
    categories: ["entertainment", "video"],
    icons: [
      icon("/icons/icon-192.png", "192x192", "any"),
      icon("/icons/icon-512.png", "512x512", "any"),
      icon("/icons/icon-maskable-192.png", "192x192", "maskable"),
      icon("/icons/icon-maskable-512.png", "512x512", "maskable"),
    ],
    shortcuts: [
      { name: "Studio", url: "/studio", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Episode Challenge", url: "/challenge", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My list", url: "/mijn-lijst", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
