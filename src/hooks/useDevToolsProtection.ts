import { useEffect, useCallback } from "react";

declare const process: any;

export function useDevToolsProtection(
  onDevToolsOpen?: () => void,
  onRightClick?: (e: MouseEvent) => void
) {
  // Disable right-click
  const handleContextMenu = useCallback((e: MouseEvent) => {
    e.preventDefault();
    if (onRightClick) {
      onRightClick(e);
    }
  }, [onRightClick]);

  // Detect DevTools
  const detectDevTools = useCallback(() => {
    const threshold = 160;
    
    const checkDevTools = () => {
      const widthThreshold = window.outerWidth - window.innerWidth > threshold;
      const heightThreshold = window.outerHeight - window.innerHeight > threshold;
      
      if (widthThreshold || heightThreshold) {
        if (onDevToolsOpen) {
          onDevToolsOpen();
        }
      }
    };

    // Check periodically
    const intervalId = setInterval(checkDevTools, 1000);

    // Detect debugger
    const debuggerCheck = () => {
      const start = performance.now();
      debugger;
      const end = performance.now();
      
      if (end - start > 100) {
        if (onDevToolsOpen) {
          onDevToolsOpen();
        }
      }
    };

    const debuggerIntervalId = setInterval(debuggerCheck, 2000);

    return () => {
      clearInterval(intervalId);
      clearInterval(debuggerIntervalId);
    };
  }, [onDevToolsOpen]);

  // Disable keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // F12
    if (e.key === "F12") {
      e.preventDefault();
      if (onDevToolsOpen) onDevToolsOpen();
      return false;
    }

    // Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C
    if (
      e.ctrlKey &&
      e.shiftKey &&
      (e.key === "I" || e.key === "J" || e.key === "C" || e.key === "i" || e.key === "j" || e.key === "c")
    ) {
      e.preventDefault();
      if (onDevToolsOpen) onDevToolsOpen();
      return false;
    }

    // Ctrl+U (View Source)
    if (e.ctrlKey && (e.key === "u" || e.key === "U")) {
      e.preventDefault();
      return false;
    }

    // Print Screen
    if (e.key === "PrintScreen") {
      e.preventDefault();
      navigator.clipboard.writeText("Screenshots are disabled on this platform.");
      return false;
    }
  }, [onDevToolsOpen]);

  useEffect(() => {
    // Wrap or modify the event listeners condition using process.env.NODE_ENV.
    // If process.env.NODE_ENV === 'development', the code should return early and NOT attach any event listeners.
    const isDevelopment =
      import.meta.env.DEV ||
      (typeof process !== "undefined" && process.env?.NODE_ENV === "development");

    if (isDevelopment) {
      return;
    }

    // Add event listeners
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("keydown", handleKeyDown, true);
    
    // Start DevTools detection
    const cleanUpDetection = detectDevTools();

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      if (cleanUpDetection) cleanUpDetection();
    };
  }, [handleContextMenu, handleKeyDown, detectDevTools]);

  return {
    disableSelection: () => {
      const isDevelopment =
        import.meta.env.DEV ||
        (typeof process !== "undefined" && process.env?.NODE_ENV === "development");

      if (isDevelopment) {
        return;
      }
      const style = document.body.style as any;
      style.userSelect = "none";
      style.webkitUserSelect = "none";
      style.msUserSelect = "none";
    },
    enableSelection: () => {
      const style = document.body.style as any;
      style.userSelect = "";
      style.webkitUserSelect = "";
      style.msUserSelect = "";
    },
  };
}
