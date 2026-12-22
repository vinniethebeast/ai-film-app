// Seedreel service worker: maakt de app installeerbaar en toont een offline-scherm zonder internet.
// Bewust minimaal: alleen hele-pagina-navigaties (eerst netwerk), nooit video's, API's of inlog cachen.
const CACHE = "seedreel-v3";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k !== SHARED).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Gedeelde video (deelmenu telefoon): bestand even in de cache zetten en de uploadpagina openen.
const SHARED = "seedreel-share";
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith((async () => {
      try {
        const form = await event.request.formData();
        const file = form.get("video");
        if (file && typeof file !== "string") {
          const c = await caches.open(SHARED);
          await c.put("/shared-video", new Response(file, { headers: { "Content-Type": file.type || "video/mp4", "X-Name": encodeURIComponent(file.name || "video.mp4") } }));
          return Response.redirect("/upload?shared=1", 303);
        }
      } catch {}
      return Response.redirect("/upload", 303);
    })());
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith((async () => {
    try {
      const preloaded = await event.preloadResponse;
      if (preloaded) return preloaded;
      return await fetch(event.request);
    } catch {
      return (await caches.match(OFFLINE)) || Response.error();
    }
  })());
});

// Meldingen: nieuwe aflevering of film van iets dat je volgt.
self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(self.registration.showNotification(d.title || "Seedreel", {
    body: d.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if ("focus" in c) {
        await c.focus();
        if ("navigate" in c) return c.navigate(url);
      }
    }
    return self.clients.openWindow(url);
  })());
});
