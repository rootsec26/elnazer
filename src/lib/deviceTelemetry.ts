import { supabase } from "./supabase";
import { getSessionId } from "./session";

/**
 * Device & Session Telemetry — records ONE row per (user, browser tab
 * session) into public.user_session_telemetry so the local Owner
 * Monitor can show device/OS/browser usage and flag shared accounts.
 *
 * Privacy / perf rules:
 *   - Runs once per tab session per user (sessionStorage flag), never
 *     on route changes — a single upsert, fire-and-forget.
 *   - No hardcoded identifiers; user_id always comes from the session.
 *   - All failures are swallowed — telemetry must never break the app.
 */

const DONE_PREFIX = "dt_recorded_";

type DeviceType = "Mobile" | "Tablet" | "Desktop";

function detectDeviceType(ua: string): DeviceType {
  const isIPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPad|Tablet/i.test(ua) || isIPadOS) return "Tablet";
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return "Tablet";
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) return "Mobile";
  return "Desktop";
}

function detectOS(ua: string): string {
  if (/Windows NT/i.test(ua)) return "Windows";
  if (/Android/i.test(ua)) return "Android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "Other";
}

function detectBrowser(ua: string): string {
  if (/Edg(e|A|iOS)?\//i.test(ua)) return "Edge";
  if (/OPR\/|Opera/i.test(ua)) return "Opera";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Chrome\/|CriOS\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua) && /Version\//i.test(ua)) return "Safari";
  if (/SamsungBrowser\//i.test(ua)) return "Samsung Internet";
  return "Other";
}

export async function recordDeviceTelemetry(userId: string): Promise<void> {
  try {
    if (!userId || typeof sessionStorage === "undefined") return;

    const doneKey = `${DONE_PREFIX}${userId}`;
    // Set the flag synchronously BEFORE the await so React StrictMode's
    // double-effect invocation can't fire two upserts.
    if (sessionStorage.getItem(doneKey)) return;
    sessionStorage.setItem(doneKey, "1");

    const ua = navigator.userAgent || "";
    const { width, height } = window.screen;

    await supabase.from("user_session_telemetry").upsert(
      {
        user_id: userId,
        session_key: getSessionId(),
        device_type: detectDeviceType(ua),
        os_name: detectOS(ua),
        browser_name: detectBrowser(ua),
        screen_resolution: `${width}x${height}`,
        user_agent: ua.slice(0, 500),
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "user_id,session_key" }
    );
  } catch {
    // Telemetry is best-effort — never surface errors to the user.
  }
}
