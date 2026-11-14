import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { TelemetryLogger } from "../utils/telemetryLogger";

function pathToTitle(path: string): string {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return "Navigated to Home";
  const title = parts
    .map((p) => p.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(" / ");
  return `Navigated to ${title}`;
}

async function insertTelemetry(uid: string, event_type: string, event_title: string, context_meta: string) {
  if (!import.meta.env.DEV) return;
  TelemetryLogger.log(uid, event_type as any, event_title, context_meta);
  try {
    const { error } = await supabase
      .from("user_telemetry_logs")
      .insert({ user_id: uid, event_type, event_title, context_meta });
    if (error) {
      // silently ignore — telemetry is non-critical
    }
  } catch {
    // silently ignore all network/connection errors (ERR_CONNECTION_CLOSED, Failed to fetch, etc.)
  }
}

export function useSessionTracker() {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // Never log parent-report URLs — they contain a secret share token.
    if (location.pathname.startsWith("/parent-report")) return;
    const uid = user?.id;
    if (!uid) return;
    const path = location.pathname + location.search;
    insertTelemetry(uid, "ROUTE_CHANGE", pathToTitle(location.pathname), path);
  }, [user?.id, location.pathname, location.search]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const uid = user?.id;
    if (!uid) return;

    const handleVideoPlay = (e: Event) => {
      const video = e.target as HTMLVideoElement;
      if (!video) return;
      const title = video.title || video.closest("[data-video-title]")?.getAttribute("data-video-title") || "Unknown";
      insertTelemetry(uid, "VIDEO_PLAY", `Played: ${title}`, `@ ${Math.floor(video.currentTime)}s`);
    };

    const handleVideoPause = (e: Event) => {
      const video = e.target as HTMLVideoElement;
      if (!video) return;
      const title = video.title || "Unknown";
      insertTelemetry(uid, "VIDEO_PLAY", `Paused: ${title}`, `@ ${Math.floor(video.currentTime)}s`);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        insertTelemetry(uid, "TAB_BLUR", "Switched Browser Tab", "page became hidden");
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        insertTelemetry(uid, "PASTE_ATTEMPT", "Paste detected", `into ${target.tagName.toLowerCase()}`);
      }
    };

    document.addEventListener("play", handleVideoPlay, true);
    document.addEventListener("pause", handleVideoPause, true);
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("paste", handlePaste);

    return () => {
      document.removeEventListener("play", handleVideoPlay, true);
      document.removeEventListener("pause", handleVideoPause, true);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("paste", handlePaste);
    };
  }, [user?.id]);
}
