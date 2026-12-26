import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import { queryClient } from "./lib/queryClient";
import "./index.css";
import "./lib/performance";
import { initPwaInstallPrompt } from "./lib/pwaInstall";
import { initInternalTelemetry } from "./lib/errorTelemetry";

// Global error handlers to catch all errors
window.addEventListener('error', (event) => {
  console.error('Global error caught:', event.error);
  console.error('Error message:', event.message);
  console.error('Error filename:', event.filename);
  console.error('Error line:', event.lineno);
  console.error('Error column:', event.colno);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
});

// In development, unregister any stale service workers so HMR stays clean.
// In production, vite-plugin-pwa injects the registerSW script and /sw.js is
// generated from src/sw.ts during `vite build`.
if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister();
      if (import.meta.env.DEV) {
        console.log("Unregistered service worker:", registration);
      }
    }
  });
}

initPwaInstallPrompt();
initInternalTelemetry();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
