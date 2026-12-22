import type { MetadataRoute } from "next";

// Maakt Seedreel installeerbaar als app (beginscherm / bureaublad), zonder adresbalk.
export default function manifest(): MetadataRoute.Manifest {
  const icon = (src: string, sizes: string, purpose: "any" | "maskable") => ({ src, sizes, type: "image/png", purpose });
  return {
    id: "/",
    name: "Seedreel",
    short_name: "Seedreel",
    description: "Watch AI films and series, or create and post your own. Win Film of the Week.",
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
    // Delen vanuit de galerij/CapCut op je telefoon: "Seedreel" verschijnt in het deelmenu (sw.js vangt dit op).
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: { title: "title", files: [{ name: "video", accept: ["video/*"] }] },
    },
    shortcuts: [
      { name: "Create a video", short_name: "Create", url: "/studio?ref=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Post a video", short_name: "Post", url: "/upload?ref=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Search", url: "/search", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My list", url: "/mijn-lijst", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
