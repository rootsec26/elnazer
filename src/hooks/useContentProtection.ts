import { useEffect, useCallback } from 'react';

/**
 * Content Protection Hook
 * Disables right-click, text selection, and developer tool shortcuts
 * on sensitive media/quiz pages to protect proprietary content.
 *
 * This is a client-side deterrent only — it does not replace server-side security.
 */
export function useContentProtection(enabled: boolean = true) {
  const handleContextMenu = useCallback((e: MouseEvent) => {
    if (enabled) {
      e.preventDefault();
    }
  }, [enabled]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;

    // Block F12 (DevTools)
    if (e.key === 'F12' || e.code === 'F12') {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block Ctrl+Shift+I (DevTools)
    if (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block Ctrl+Shift+J (Console)
    if (e.ctrlKey && e.shiftKey && (e.key === 'J' || e.key === 'j')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block Ctrl+Shift+C (Element Inspector)
    if (e.ctrlKey && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block Ctrl+U (View Source)
    if (e.ctrlKey && (e.key === 'U' || e.key === 'u')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
  }, [enabled]);

  const handleSelectStart = useCallback((e: Event) => {
    if (enabled) {
      e.preventDefault();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    document.addEventListener('contextmenu', handleContextMenu, { capture: true });
    document.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('selectstart', handleSelectStart, { capture: true });

    // Apply CSS to prevent text selection
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('selectstart', handleSelectStart, { capture: true });
      document.body.style.userSelect = '';
      document.body.style.webkitUserSelect = '';
    };
  }, [enabled, handleContextMenu, handleKeyDown, handleSelectStart]);
}
