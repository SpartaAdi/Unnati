/**
 * Lets the app open without waiting for the network, and shows the reminders.
 * One cache per version, each complete: all five addresses and every file they need.
 */
const PREFIX = "unnati-v2-";
const PAGES = ["/", "/today", "/growth", "/me", "/pulse"];
const FILES = "/_next/static/";
const PATIENCE_MS = 150;
const KEEP = 2;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(refresh());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(tidy().then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && PAGES.includes(url.pathname)) event.respondWith(page(event, url.pathname));
  else if (url.pathname.startsWith(FILES)) event.respondWith(file(request));
});

self.addEventListener("push", (event) => event.waitUntil(remind(event.data)));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openApp(event.notification.data?.path ?? "/today"));
});

/** The address a reminder may open. */
const DOORS = ["/pulse", "/today"];

async function remind(data) {
  const { title = "Unnati", body = "", open, stay } = read(data);
  // iPhone would keep the older banner next to the new one. If this fails, the new one still comes.
  const older = await self.registration.getNotifications().catch(() => []);
  older.forEach((banner) => banner.close());
  await self.registration.showNotification(title, {
    body,
    lang: "en",
    tag: "unnati",
    renotify: true,
    requireInteraction: stay === true,
    icon: "/icons/icon-192.png",
    data: { path: DOORS.includes(open) ? open : "/today" },
  });
}

/** A message that can't be read must still show something, or the phone stops delivering them. */
function read(data) {
  try {
    return data.json() ?? {};
  } catch {
    return {};
  }
}

/** An open window is asked to show the right place, so nothing in it is loaded again. */
async function openApp(path) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const app = windows.find((w) => w.focused) ?? windows.find((w) => w.visibilityState === "visible") ?? windows[0];
  if (!app) return self.clients.openWindow(path);
  await app.focus().catch(() => {});
  if (await answers(app, path)) return;
  await app.navigate(path).catch(() => self.clients.openWindow(path));
}

/** A page that is still loading, or that the phone has put away, can't answer. */
const ANSWER_MS = 3_000;
function answers(app, path) {
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => done(true);
    setTimeout(() => done(false), ANSWER_MS);
    app.postMessage({ open: path }, [port2]);
  });
}

/** The network if it is quick, otherwise the saved copy. A late reply still brings in a new version. */
async function page(event, path) {
  const saved = await find(path);
  const toCompare = saved?.clone(); // now, because the page will use up the original
  const network = fetch(event.request);
  event.waitUntil(network.then((reply) => learn(reply.clone(), toCompare)).catch(() => {}));
  if (!saved) return network;
  const patience = new Promise((done) => setTimeout(done, PATIENCE_MS));
  const quick = await Promise.race([network.catch(() => null), patience]);
  // A server in trouble should not replace a working page.
  return quick && quick.status < 500 ? quick : saved;
}

async function file(request) {
  return (await find(request)) ?? fetch(request);
}

async function versions() {
  return (await caches.keys()).filter((name) => name.startsWith(PREFIX)).reverse();
}

/** Newest version first. */
async function find(request) {
  for (const name of await versions()) {
    const hit = await (await caches.open(name)).match(request);
    if (hit) return hit;
  }
}

const usable = (reply) => reply.ok && !reply.redirected;

async function learn(reply, saved) {
  if (!usable(reply)) return;
  if (saved && (await reply.text()) === (await saved.text())) return;
  await refresh();
}

let refreshing = null;
function refresh() {
  refreshing ??= download().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function download() {
  const pages = await Promise.all(PAGES.map((path) => fetch(path, { cache: "no-store" })));
  if (!pages.every(usable)) return; // for example a preview that asks to log in to Vercel
  const texts = await Promise.all(pages.map((reply) => reply.clone().text()));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texts[0]));
  const name = PREFIX + Array.from(new Uint8Array(digest, 0, 8), (b) => b.toString(16).padStart(2, "0")).join("");

  const last = PAGES[PAGES.length - 1];
  const [newest] = await versions();
  if (newest === name && (await (await caches.open(name)).match(last))) return;
  await caches.delete(name); // incomplete, or an older version that is live again

  const files = new Set(texts.flatMap((text) => text.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []));
  const cache = await caches.open(name);
  try {
    await cache.addAll(files);
    // Pages go in after their files, so a page is never found without them.
    for (const [i, path] of PAGES.entries()) await cache.put(path, pages[i]);
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
  await tidy();
}

async function tidy() {
  const keep = new Set((await versions()).slice(0, KEEP));
  await Promise.all((await caches.keys()).filter((name) => !keep.has(name)).map((name) => caches.delete(name)));
}
