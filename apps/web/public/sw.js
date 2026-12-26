// Offline support: keep the app and its price list so a saved plan opens in a store with no signal.
// Plain JS (not bundled). Bump VERSION to drop old caches. Never caches /api (live supplier prices).
const VERSION = "shp-v1";
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  // Pages: try the network so updates arrive, fall back to the saved app.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => (copy(req, res), res))
        .catch(() => caches.match(req).then((r) => r || caches.match("./"))),
    );
    return;
  }
  // Everything else: show what's saved at once, refresh it in the background.
  event.respondWith(
    caches.match(req).then((saved) => {
      const fresh = fetch(req)
        .then((res) => (copy(req, res), res))
        .catch(() => saved);
      return saved || fresh;
    }),
  );
});

function copy(req, res) {
  if (!res || !res.ok) return;
  const clone = res.clone();
  caches.open(VERSION).then((c) => c.put(req, clone));
}
