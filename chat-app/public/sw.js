// Al-Nazir Chat service worker — notification foundation.
//
// Phase 1 scope: receive Web Push payloads (when the backend starts sending
// them) and route notification clicks back into the right conversation.
// Until push is wired server-side, showNotification() calls from the page
// also flow through here so clicks behave identically.

const ICON = "/chat/icons/icon-192x192.png";
const DEFAULT_URL = "/chat/";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function noticeData(event) {
  try {
    return event.data ? event.data.json() : {};
  } catch {
    return { title: "الناظر شات", body: event.data ? event.data.text() : "" };
  }
}

self.addEventListener("push", (event) => {
  const data = noticeData(event);
  const title = data.title || "الناظر شات";
  const options = {
    body: data.body || "",
    icon: data.icon || ICON,
    badge: ICON,
    tag: data.tag || "al-nazir-chat",
    renotify: false,
    data: { url: data.url || DEFAULT_URL },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || DEFAULT_URL;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const chatClient = clientList.find((c) => c.url.includes("/chat/"));
        if (chatClient) {
          return chatClient.focus().then((client) => {
            client.postMessage({ type: "al-nazir-chat-open-url", url });
            return client;
          });
        }
        return self.clients.openWindow(url);
      })
  );
});
