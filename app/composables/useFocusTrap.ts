const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Hält den Tastatur-Fokus innerhalb eines Overlays und gibt ihn beim Schliessen
 * an das auslösende Element zurück.
 */
export const useFocusTrap = (container: Ref<HTMLElement | null>) => {
  let lastActiveElement: HTMLElement | null = null;

  const focusables = () => {
    if (!container.value) return [];
    return Array.from(container.value.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) => element.offsetParent !== null || element === document.activeElement,
    );
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || !container.value) return;

    const items = focusables();
    if (items.length === 0) {
      event.preventDefault();
      container.value.focus();
      return;
    }

    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey && (active === first || !container.value.contains(active))) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const activate = async () => {
    if (!import.meta.client) return;
    lastActiveElement = document.activeElement as HTMLElement | null;
    document.addEventListener("keydown", onKeydown, true);
    await nextTick();
    const items = focusables();
    // Beim Öffnen auf dem Panel starten, damit kein Feld ungewollt die Tastatur aufzieht.
    (container.value ?? items[0])?.focus();
  };

  const deactivate = () => {
    if (!import.meta.client) return;
    document.removeEventListener("keydown", onKeydown, true);
    lastActiveElement?.focus?.();
    lastActiveElement = null;
  };

  onScopeDispose(() => {
    if (import.meta.client) {
      document.removeEventListener("keydown", onKeydown, true);
    }
  });

  return { activate, deactivate };
};
