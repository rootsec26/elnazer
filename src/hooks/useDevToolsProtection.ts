/**
 * DevTools Protection Hook - NEUTERED
 *
 * This hook previously blocked right-click, F12, Ctrl+Shift+I, and used
 * debugger statements to detect DevTools. All of that has been removed
 * to allow normal browser functionality.
 */
export function useDevToolsProtection(
  _onDevToolsOpen?: () => void,
  _onRightClick?: (e: MouseEvent) => void
) {
  // No-op: all browser protections removed
  return {
    disableSelection: () => {},
    enableSelection: () => {},
  };
}
