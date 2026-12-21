const CACHE_NAME = "unnati-shell-v5";
const PRECACHE_URLS = [
  "/",
  "/pulse",
  "/blueprint",
  "/trends",
  "/me",
  "/me/reminders",
  "/calm",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
        ),
      ),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API or auth routes.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/login")) {
    return;
  }

  // Instant cache-first shell with background refresh for /pulse cold notification taps.
  if (request.mode === "navigate" && url.pathname === "/pulse") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match("/pulse");
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              void cache.put("/pulse", response.clone());
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const live = await networkPromise;
        return live || caches.match("/");
      }),
    );
    return;
  }

  // Network-first for other navigations so auth sessions stay fresh.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(request).then((cached) => cached || caches.match("/")),
      ),
    );
    return;
  }

  // Cache-first for static assets.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

// Web Push notification handler (single clean replaceable banner)
self.addEventListener("push", (event) => {
  let payload = {
    title: "Mood Check",
    body: "3-second check-in: how are you feeling right now?",
    url: "/pulse",
    tag: "unnati-mood-check",
    renotify: true,
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const tag = payload.tag || "unnati-mood-check";
  const title = payload.title || "Mood Check";

  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag,
      renotify: true,
      requireInteraction: false,
      data: { url: payload.url || "/pulse" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || "/pulse";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        const existing = clientList.find((c) =>
          c.url.startsWith(self.location.origin),
        );
        if (existing) {
          if ("navigate" in existing && existing.url !== targetUrl) {
            try {
              await existing.navigate(targetUrl);
            } catch {
              // Still attempt focus below if navigation fails
            }
          }
          if ("focus" in existing) {
            return existing.focus();
          }
          return existing;
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
