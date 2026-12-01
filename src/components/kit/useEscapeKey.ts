import { useEffect } from 'react';

/**
 * Calls `onEscape` when the Escape key is pressed while `active` is true.
 * Shared by popups that close on Esc. Pass a stable callback (like an
 * `onClose` prop) so the listener is only re-attached when it changes.
 */
export function useEscapeKey(
  active: boolean,
  onEscape: () => void,
  { preventDefault = false }: { preventDefault?: boolean } = {}
) {
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (preventDefault) e.preventDefault();
        onEscape();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onEscape, preventDefault]);
}
