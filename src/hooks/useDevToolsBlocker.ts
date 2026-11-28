import { useEffect } from 'react';

/**
 * Production-only React DevTools neutralizer.
 * Blocks React DevTools from inspecting component state, props, and hooks.
 * Applied globally in production builds to prevent reconnaissance.
 */
export function useDevToolsBlocker() {
  useEffect(() => {
    if (!import.meta.env.PROD) return;

    const win = window as any;
    const originalHook = win.__REACT_DEVTOOLS_GLOBAL_HOOK__;

    // Neutralize React DevTools hook entirely
    win.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      inject: () => {},
      onCommitFiberRoot: () => {},
      onCommitFiberUnmount: () => {},
      supportsFiber: false,
      supportsFlight: false,
      renderers: new Map(),
      renderer: null,
      sub: () => () => {},
      emit: () => {},
    };

    // Prevent DevTools from detecting React version
    try {
      Object.defineProperty(win.__REACT_DEVTOOLS_GLOBAL_HOOK__, 'length', {
        get: () => 0,
      });
    } catch { /* noop */ }

    return () => {
      if (originalHook) {
        win.__REACT_DEVTOOLS_GLOBAL_HOOK__ = originalHook;
      }
    };
  }, []);
}
