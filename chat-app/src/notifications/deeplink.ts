// Deep links into the chat app, shared by:
//  - system notifications (click -> /chat/?open=...)
//  - the service worker (notificationclick -> postMessage / openWindow)
//  - in-app Notification fallback onclick
//
// Formats:
//   g:<group-slug>  -> open a community group chat
//   d:<conv-id>     -> open a DM conversation

export type ChatDeepLink =
  | { type: "group"; slug: string }
  | { type: "dm"; conversationId: string }
  | { type: "home" };

const OPEN_EVENT = "al-nazir-chat-open";

export function buildOpenUrl(link: ChatDeepLink): string {
  const base = `${window.location.origin}/chat/`;
  if (link.type === "home") return base;
  return link.type === "group"
    ? `${base}?open=g:${encodeURIComponent(link.slug)}`
    : `${base}?open=d:${link.conversationId}`;
}

export function parseOpenParam(search: string): ChatDeepLink | null {
  try {
    const raw = new URLSearchParams(search).get("open");
    if (!raw) return null;
    if (raw.startsWith("g:")) {
      const slug = decodeURIComponent(raw.slice(2));
      return slug ? { type: "group", slug } : null;
    }
    if (raw.startsWith("d:")) {
      const id = raw.slice(2);
      return id ? { type: "dm", conversationId: id } : null;
    }
    if (raw === "home") return { type: "home" };
  } catch {
    /* malformed */
  }
  return null;
}

// Ask the running app to navigate (used by the SW message path and by the
// in-app Notification fallback).
export function requestChatOpen(link: ChatDeepLink): void {
  window.dispatchEvent(new CustomEvent<ChatDeepLink>(OPEN_EVENT, { detail: link }));
}

export function onChatOpenRequest(handler: (link: ChatDeepLink) => void): () => void {
  const listener = (e: Event) => {
    const detail = (e as CustomEvent<ChatDeepLink>).detail;
    if (detail) handler(detail);
  };
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

// Service worker -> page messages (notificationclick when the app is open).
export function onSwMessage(handler: (data: unknown) => void): () => void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return () => {};
  const listener = (e: MessageEvent) => handler(e.data);
  navigator.serviceWorker.addEventListener("message", listener);
  return () => navigator.serviceWorker.removeEventListener("message", listener);
}
