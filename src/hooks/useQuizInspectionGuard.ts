import { useEffect } from 'react';

export function useQuizInspectionGuard(isActive: boolean) {
  useEffect(() => {
    if (!isActive) return;

    const originalHook = (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;

    if (originalHook) {
      (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        ...originalHook,
        inject: () => {},
        onCommitFiberRoot: () => {},
        onCommitFiberUnmount: () => {},
        supportsFiber: false,
        supportsFlight: false,
        renderers: new Map(),
      };
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const msg = 'You have an active quiz in progress. Are you sure you want to leave?';
      e.preventDefault();
      e.returnValue = msg;
      return msg;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);

      if (originalHook) {
        (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = originalHook;
      }
    };
  }, [isActive]);
}
