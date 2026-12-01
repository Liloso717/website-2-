
export interface WidgetPosition {
  x: number;
  y: number;
}

export function loadSavedWidgetPos(storageKey: string): WidgetPosition | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WidgetPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function clampWidgetPos(
  x: number,
  y: number,
  width: number,
  height: number,
  margin = 10
): WidgetPosition {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, x))),
    y: Math.round(Math.min(maxY, Math.max(margin, y))),
  };
}

export function isInteractiveDragTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, [role="slider"], [data-ipod-wheel], [data-ipod-screen]'
    )
  );
}
