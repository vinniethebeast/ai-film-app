import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Korte link-in-bio adressen per platform, zodat Groei ziet waar bezoekers vandaan komen.
  async redirects() {
    return [
      { source: "/tt", destination: "/links?ref=tiktok", permanent: false },
      { source: "/ig", destination: "/links?ref=instagram", permanent: false },
      { source: "/yt", destination: "/links?ref=youtube", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/@:handle", destination: "/m/:handle" }];
  },
  // Service worker (app): altijd de nieuwste versie ophalen.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
