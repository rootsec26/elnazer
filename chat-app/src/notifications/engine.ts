// Alert pipeline: decides whether an incoming event deserves a sound and/or
// a system notification, then delivers it.
//
// Rules (phase 1):
//  - sound plays for every alert when soundEnabled() (debounced in sound.ts)
//  - per-group local mute silences BOTH sound and notification for regular
//    messages — mentions (@الكل / @user) always break through
//  - system Notification requires permission === "granted"; we prefer the
//    service worker so notificationclick works even with the app closed

import { playNotifySound } from "./sound";
import { mutedGroupIds, notificationPermission, soundEnabled } from "./prefs";
import { buildOpenUrl, type ChatDeepLink } from "./deeplink";

export interface IncomingNotice {
  kind: "group" | "dm" | "dm-request" | "mention";
  title: string;
  body?: string;
  link: ChatDeepLink;
  /** Group id for mute checks — ignored for dm/mention kinds. */
  groupId?: string | null;
}

const TAG_PREFIX = "al-nazir-chat";

async function showViaServiceWorker(title: string, body: string, url: string, tag: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, {
      body,
      icon: "/chat/icons/icon-192x192.png",
      badge: "/chat/icons/icon-192x192.png",
      tag,
      data: { url },
    });
    return true;
  } catch {
    return false;
  }
}

function showViaNotificationApi(title: string, body: string, url: string, tag: string): void {
  try {
    const n = new Notification(title, {
      body,
      icon: "/chat/icons/icon-192x192.png",
      tag,
    });
    n.onclick = () => {
      window.focus();
      // Reuse the deep-link router: parse ?open= back into a route request.
      try {
        const params = new URL(url, window.location.origin).searchParams;
        const open = params.get("open");
        if (open?.startsWith("g:")) {
          window.dispatchEvent(
            new CustomEvent("al-nazir-chat-open", {
              detail: { type: "group", slug: decodeURIComponent(open.slice(2)) },
            })
          );
        } else if (open?.startsWith("d:")) {
          window.dispatchEvent(
            new CustomEvent("al-nazir-chat-open", {
              detail: { type: "dm", conversationId: open.slice(2) },
            })
          );
        }
      } catch {
        /* ignore */
      }
      n.close();
    };
  } catch {
    /* notifications unsupported */
  }
}

export async function dispatchNotice(notice: IncomingNotice): Promise<void> {
  // Per-group mute: regular group messages only. Mentions always notify.
  const isGroupMessage = notice.kind === "group" && notice.groupId;
  if (isGroupMessage && notice.kind !== "mention" && mutedGroupIds().has(notice.groupId!)) {
    return;
  }

  if (soundEnabled()) playNotifySound();

  if (notificationPermission() !== "granted") return;

  const url = buildOpenUrl(notice.link);
  const scopeId =
    notice.groupId ??
    (notice.link.type === "dm" ? notice.link.conversationId : notice.link.type);
  const tag = `${TAG_PREFIX}-${notice.kind}-${scopeId}`;
  const shown = await showViaServiceWorker(notice.title, notice.body ?? "", url, tag);
  if (!shown) showViaNotificationApi(notice.title, notice.body ?? "", url, tag);
}
