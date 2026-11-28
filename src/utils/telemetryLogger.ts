export type TelemetryEventType = "ROUTE_CHANGE" | "VIDEO_PLAY" | "QUIZ_START" | "TAB_BLUR" | "PASTE_ATTEMPT";

export interface TelemetryEvent {
  timestamp: string;
  event_type: TelemetryEventType;
  event_title: string;
  context_meta: string;
}

const STORAGE_PREFIX = "dev_telemetry_";
const MAX_EVENTS = 200;

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export const TelemetryLogger = {
  log(userId: string, event_type: TelemetryEventType, event_title: string, context_meta = "") {
    if (!import.meta.env.DEV) return;
    try {
      const key = storageKey(userId);
      const raw = localStorage.getItem(key);
      const events: TelemetryEvent[] = raw ? JSON.parse(raw) : [];
      events.push({ timestamp: new Date().toISOString(), event_type, event_title, context_meta });
      if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
      localStorage.setItem(key, JSON.stringify(events));
    } catch { /* noop */ }
  },

  getEvents(userId: string): TelemetryEvent[] {
    if (!import.meta.env.DEV) return [];
    try {
      const raw = localStorage.getItem(storageKey(userId));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  clear(userId: string) {
    if (!import.meta.env.DEV) return;
    try { localStorage.removeItem(storageKey(userId)); } catch { /* noop */ }
  },
};


