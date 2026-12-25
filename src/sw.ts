// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

const OFFLINE_URL = "/offline.html";
const PAGES_CACHE = "alnazir-pages-v2";
const IMAGES_CACHE = "alnazir-images-v2";
const FONTS_CACHE = "alnazir-fonts-v2";

// Never cache auth flows, API calls, downloads, or protected media through the
// navigation/runtime caches below. These requests stay network-only.
const NAVIGATION_DENYLIST = [
  /^\/api\//,
  /^\/auth\//,
  /^\/login(?:[/?#]|$)/,
  /^\/signup(?:[/?#]|$)/,
  /^\/reset-password(?:[/?#]|$)/,
  /^\/downloads\//,
  /^\/chat\//,
  /^\/\.well-known\//,
  /^\/parent-report(?:[/?#]|$)/,
  /\.(?:apk|mp4|webm|mov|m4v|zip)$/i,
];

const isDeniedNavigation = (url) =>
  NAVIGATION_DENYLIST.some((pattern) => pattern.test(url.pathname));

async function navigationHandler({ request }) {
  const url = new URL(request.url);
  if (isDeniedNavigation(url)) {
    return fetch(request);
  }

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      const cache = await caches.open(PAGES_CACHE);
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    const offline = await caches.match(OFFLINE_URL);
    if (offline) return offline;
    throw error;
  }
}

// Downloads and ranged requests must always go straight to the network —
// never cache them and never answer from a cache.
registerRoute(
  ({ url, request }) =>
    url.pathname.startsWith("/downloads/") ||
    url.pathname.startsWith("/chat/") ||
    url.pathname.startsWith("/.well-known/") ||
    request.headers.has("range"),
  async ({ request }) => fetch(request)
);

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
self.skipWaiting();
self.addEventListener("activate", () => self.clients.claim());

registerRoute(
  new NavigationRoute(navigationHandler, {
    denylist: NAVIGATION_DENYLIST,
  })
);

registerRoute(
  ({ request, url }) =>
    request.destination === "image" && url.origin === self.location.origin,
  new CacheFirst({
    cacheName: IMAGES_CACHE,
    plugins: [
      new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 30 * 24 * 60 * 60 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

registerRoute(
  ({ request, url }) =>
    request.destination === "font" ||
    url.hostname === "fonts.gstatic.com" ||
    url.hostname === "fonts.googleapis.com",
  new CacheFirst({
    cacheName: FONTS_CACHE,
    plugins: [
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 365 * 24 * 60 * 60 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// Notification support used by NotificationManager.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "NOTIFICATION_REQUEST") {
    const { title, body, icon, tag } = event.data.payload;

    self.registration.showNotification(title, {
      body: body,
      icon: icon || "/icon-192x192.png",
      badge: "/icon-192x192.png",
      tag: tag || "alnazir-notification",
      requireInteraction: false,
      silent: false,
      actions: [
        { action: "view", title: "عرض" },
        { action: "close", title: "إغلاق" },
      ],
    });
  }

  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "close") {
    return;
  }

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      const url = "/";

      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url === url && "focus" in client) {
          return client.focus();
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});

self.addEventListener("notificationclose", (event) => {
  console.log("Notification closed.", event);
});

self.addEventListener("push", (event) => {
  if (event.data) {
    const data = event.data.json();

    const options = {
      body: data.body || "إشعار جديد من منصة الناظر",
      icon: data.icon || "/icon-192x192.png",
      badge: "/icon-192x192.png",
      tag: data.tag || "alnazir-push",
      requireInteraction: data.requireInteraction || false,
      data: data.data || {},
      actions: [
        { action: "view", title: "عرض" },
        { action: "close", title: "إغلاق" },
      ],
    };

    event.waitUntil(
      self.registration.showNotification(data.title || "منصة الناظر", options)
    );
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "background-notification") {
    event.waitUntil(sendBackgroundNotification());
  }
});

async function sendBackgroundNotification() {
  try {
    console.log("Background notification sent");
  } catch (error) {
    console.error("Background notification failed:", error);
  }
}
