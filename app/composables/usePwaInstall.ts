const DISMISS_KEY = "admin_pwa_install_dismissed";

/** Das Event lässt sich nicht in reaktivem State halten — daher modulweit. */
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenerRegistered = false;

export const usePwaInstall = () => {
  const hasPrompt = useState("pwa-install-prompt", () => false);
  const isStandalone = useState("pwa-standalone", () => false);
  const dismissed = useState("pwa-install-dismissed", () => false);

  const syncStandalone = () => {
    if (!import.meta.client) return;
    isStandalone.value =
      window.matchMedia("(display-mode: standalone)").matches ||
      !!(window.navigator as Navigator & { standalone?: boolean }).standalone;
  };

  const registerListener = () => {
    if (!import.meta.client || listenerRegistered) return;
    listenerRegistered = true;

    syncStandalone();
    dismissed.value = localStorage.getItem(DISMISS_KEY) === "1";

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredPrompt = event;
      hasPrompt.value = true;
    });

    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      hasPrompt.value = false;
      syncStandalone();
    });
  };

  /** Auf iOS gibt es kein Install-Event — dort bleibt nur die Anleitung. */
  const canInstall = computed(() => !isStandalone.value);
  const showInstallHint = computed(() => canInstall.value && !dismissed.value);

  const dismiss = () => {
    dismissed.value = true;
    if (import.meta.client) {
      localStorage.setItem(DISMISS_KEY, "1");
    }
  };

  const install = async (): Promise<{ prompted: boolean }> => {
    if (!deferredPrompt) {
      return { prompted: false };
    }

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    hasPrompt.value = false;
    if (choice.outcome === "accepted") {
      dismiss();
    }
    return { prompted: true };
  };

  return {
    hasPrompt,
    isStandalone,
    canInstall,
    showInstallHint,
    registerListener,
    syncStandalone,
    dismiss,
    install,
  };
};
