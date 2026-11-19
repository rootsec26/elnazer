/// <reference types="vite/client" />

interface AlNazirDesktopBridge {
  platform: string;
  version: string;
  startAuth: () => Promise<{ ok: boolean }>;
  authStatus: () => Promise<{ pending: boolean; error: string | null }>;
  reload: () => Promise<{ ok: boolean }>;
}

interface Window {
  alNazirDesktop?: AlNazirDesktopBridge;
}
