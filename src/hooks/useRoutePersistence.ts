import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const STORAGE_KEY = "last_visited_route";
export const ONE_HOUR_MS = 60 * 60 * 1000;

export interface SavedRoute {
  path: string;
  timestamp: number;
}

export const EXCLUDED_ROUTES = [
  "/login",
  "/signup",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
  "/auth/v1/callback",
  "/banned",
  "/verify-account",
  "/teacher",
  "/parent-report",
  "/no-internet",
  "/security-warning",
  "/download",
  "/offline",
  "/secret-room",
  "/dev-monitor",
];

export function isExcludedRoute(pathname: string): boolean {
  return EXCLUDED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  );
}

function saveRoute(path: string): void {
  try {
    const entry: SavedRoute = { path, timestamp: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // localStorage may be full or disabled — fail silently
  }
}

export function loadSavedRoute(): SavedRoute | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedRoute;
  } catch {
    return null;
  }
}

export function clearSavedRoute(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Hook that persists the current route to localStorage on every navigation
 * (excluding auth/public routes).
 *
 * Restoration is done synchronously in AppContent during render
 * (via loadSavedRoute + <Navigate>) so it fires before any splash/default route.
 */
export function useRoutePersistence() {
  const location = useLocation();

  // ---- Track every route change ----
  useEffect(() => {
    if (isExcludedRoute(location.pathname)) return;

    const fullPath = location.pathname + location.search;
    saveRoute(fullPath);
  }, [location.pathname, location.search]);
}
