// localStorage-backed notification preferences for the chat app.
// All access is best-effort — storage may be unavailable (private mode).

const K_SOUND = "chat-sound-enabled";
const K_PROMPT = "chat-notif-prompt-dismissed";
const K_MUTED = "chat-muted-groups";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* best-effort */
  }
}

export function soundEnabled(): boolean {
  return read(K_SOUND) !== "0";
}

export function setSoundEnabled(enabled: boolean): void {
  write(K_SOUND, enabled ? "1" : "0");
}

export function promptDismissed(): boolean {
  return read(K_PROMPT) === "1";
}

export function dismissPrompt(): void {
  write(K_PROMPT, "1");
}

export function mutedGroupIds(): Set<string> {
  const raw = read(K_MUTED);
  if (!raw) return new Set();
  try {
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function setGroupMuted(groupId: string, muted: boolean): void {
  const set = mutedGroupIds();
  if (muted) set.add(groupId);
  else set.delete(groupId);
  write(K_MUTED, JSON.stringify([...set]));
}

export type PermissionState = "granted" | "denied" | "default" | "unsupported";

export function notificationPermission(): PermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (notificationPermission() === "unsupported") return "unsupported";
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return notificationPermission();
  }
}
