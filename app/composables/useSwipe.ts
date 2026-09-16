interface SwipeOptions {
  /** Mindeststrecke in px, bevor eine Geste als Swipe zählt. */
  threshold?: number;
  onLeft?: () => void;
  onRight?: () => void;
  onProgress?: (delta: number) => void;
}

/**
 * Horizontale Wisch-Gesten für Kalender-Navigation. Vertikales Scrollen behält
 * Vorrang: sobald die Y-Bewegung dominiert, wird die Geste verworfen.
 */
export const useSwipe = (target: Ref<HTMLElement | null>, options: SwipeOptions = {}) => {
  const threshold = options.threshold ?? 56;

  let startX = 0;
  let startY = 0;
  let pointerId: number | null = null;
  let abandoned = false;

  const reset = () => {
    pointerId = null;
    abandoned = false;
    options.onProgress?.(0);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    abandoned = false;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId || abandoned) return;

    const deltaX = event.clientX - startX;
    const deltaY = event.clientY - startY;

    if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 12) {
      abandoned = true;
      options.onProgress?.(0);
      return;
    }

    options.onProgress?.(deltaX);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;

    const deltaX = event.clientX - startX;
    if (!abandoned && Math.abs(deltaX) >= threshold) {
      if (deltaX < 0) {
        options.onLeft?.();
      } else {
        options.onRight?.();
      }
    }
    reset();
  };

  const onPointerCancel = () => reset();

  onMounted(() => {
    const element = target.value;
    if (!element) return;
    element.addEventListener("pointerdown", onPointerDown, { passive: true });
    element.addEventListener("pointermove", onPointerMove, { passive: true });
    element.addEventListener("pointerup", onPointerUp, { passive: true });
    element.addEventListener("pointercancel", onPointerCancel, { passive: true });
  });

  onUnmounted(() => {
    const element = target.value;
    if (!element) return;
    element.removeEventListener("pointerdown", onPointerDown);
    element.removeEventListener("pointermove", onPointerMove);
    element.removeEventListener("pointerup", onPointerUp);
    element.removeEventListener("pointercancel", onPointerCancel);
  });
};
