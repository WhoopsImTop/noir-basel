/**
 * Sperrt den Body-Scroll, solange mindestens ein Overlay offen ist.
 * Der Zähler ist nötig, weil sich Sheets stapeln können (z. B. MultiSelect über Booking-Sheet).
 */
let lockCount = 0;
let previousOverflow = "";
let previousPaddingRight = "";

const applyLock = () => {
  const { body } = document;
  previousOverflow = body.style.overflow;
  previousPaddingRight = body.style.paddingRight;

  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${scrollbarWidth}px`;
  }
};

const releaseLock = () => {
  const { body } = document;
  body.style.overflow = previousOverflow;
  body.style.paddingRight = previousPaddingRight;
};

export const useBodyScrollLock = () => {
  let holdsLock = false;

  const lock = () => {
    if (!import.meta.client || holdsLock) return;
    holdsLock = true;
    lockCount += 1;
    if (lockCount === 1) {
      applyLock();
    }
  };

  const unlock = () => {
    if (!import.meta.client || !holdsLock) return;
    holdsLock = false;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      releaseLock();
    }
  };

  onScopeDispose(unlock);

  return { lock, unlock };
};
