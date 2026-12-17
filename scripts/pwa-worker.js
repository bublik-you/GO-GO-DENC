// The Vite build inserts the exact static asset list and integrity hashes.
const scope = self.registration.scope;
const prefix = "wind-shell:" + scope + ":";
const version = prefix + "__REVISION__";
const absolute = path => new URL(path, scope).href;
const shell = new Map(__SHELL__.map(([path, integrity]) => [absolute(path), integrity]));

self.addEventListener("install", event => {
  // A partial, redirected, or mixed-version deployment must not replace the
  // working version. The browser verifies each static response with SRI.
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    Array.from(shell, ([url, integrity]) => new Request(url, {
      cache: "reload", credentials: "omit", redirect: "error", integrity,
    })),
  )).catch(async error => {
    await caches.delete(version);
    throw error;
  }));
});

self.addEventListener("message", event => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== version);
    // Keep the preceding build's lazy chunks while other tabs may still need them.
    await Promise.all(old.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization") || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (!url.href.startsWith(scope)) return;
  if (request.mode === "navigate") {
    url.search = "";
    if (url.href === scope) url.href = absolute("index.html");
  }
  if (shell.has(url.href)) {
    event.respondWith(caches.open(version).then(cache => cache.match(url.href))
      .then(response => response || fetch(request)));
  } else if (url.href.startsWith(absolute("assets/")) && !url.search && ["script", "style", "font", "image"].includes(request.destination)) {
    event.respondWith((async () => {
      for (const key of await caches.keys()) {
        if (!key.startsWith(prefix) || key === version) continue;
        const previous = await (await caches.open(key)).match(request);
        if (previous) return previous;
      }
      return fetch(request);
    })());
  }
});
