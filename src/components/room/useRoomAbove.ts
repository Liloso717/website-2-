/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, type RefObject } from 'react';

/** Tells the house how many pixels of a phone's screen are left above a panel, as it opens, grows and shrinks. Null on wide screens, where panels go at the side, unless this one's at the bottom of those as well */
export function useRoomAbove(panelRef: RefObject<HTMLElement | null>, onRoom?: (room: number | null) => void, atBottom = false) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !onRoom) return;
    const measure = () => onRoom(atBottom || window.innerWidth < 640 ? panel.getBoundingClientRect().top : null);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(panel);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [panelRef, onRoom, atBottom]);
}
