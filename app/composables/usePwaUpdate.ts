interface PwaState {
  needRefresh?: boolean;
  updateServiceWorker?: (reloadPage?: boolean) => Promise<void>;
}

/**
 * Der Service Worker läuft mit registerType "prompt" — ohne Zustimmung wird
 * nichts nachgeladen. Hier liegt der Zustand für den Hinweis in der Shell.
 */
export const usePwaUpdate = () => {
  const nuxtApp = useNuxtApp();
  const applying = ref(false);

  const pwa = computed<PwaState | null>(() => (nuxtApp.$pwa as PwaState | undefined) ?? null);
  const needsUpdate = computed(() => !!pwa.value?.needRefresh);

  const applyUpdate = async () => {
    if (applying.value) return;
    applying.value = true;
    try {
      await pwa.value?.updateServiceWorker?.(true);
    } finally {
      applying.value = false;
    }
  };

  return { needsUpdate, applying, applyUpdate };
};
