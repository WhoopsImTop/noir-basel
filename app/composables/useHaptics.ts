type HapticPattern = "tap" | "success" | "warning" | "error";

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  success: [12, 40, 12],
  warning: [20, 60, 20],
  error: [30, 60, 30, 60, 30],
};

/**
 * Kurzes Vibrations-Feedback, wo die Plattform es unterstützt (Android/Chrome).
 * iOS ignoriert `navigator.vibrate` — dort bleibt es geräuschlos ohne Fehler.
 */
export const useHaptics = () => {
  const vibrate = (pattern: HapticPattern = "tap") => {
    if (!import.meta.client) return;
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Ohne vorherige Interaktion blockiert der Browser die Vibration (und meldet es in der Konsole).
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;

    try {
      navigator.vibrate(PATTERNS[pattern]);
    } catch {
      // Vibration ist reines Extra — Fehler dürfen den Flow nie unterbrechen.
    }
  };

  return { vibrate };
};
