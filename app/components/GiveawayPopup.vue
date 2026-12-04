<template>
  <Teleport to="body">
    <Transition name="giveaway">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-10050 flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
        @click.self="close"
      >
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="giveaway-title"
          tabindex="-1"
          class="premium-panel relative flex max-h-[calc(100dvh-2.5rem)] w-full max-w-sm flex-col overflow-hidden border border-[#C0C0C0]/20 bg-[#0A0A0A] outline-none"
        >
          <button
            type="button"
            class="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80"
            :aria-label="t('giveaway.close')"
            @click="close"
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
            </svg>
          </button>

          <a
            :href="GIVEAWAY_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="block min-h-0 shrink overflow-hidden"
            tabindex="-1"
            @click="close"
          >
            <img
              src="/noir-basel-gewinnspiel.jpg"
              :alt="t('giveaway.imageAlt')"
              width="640"
              height="853"
              class="h-full max-h-[62dvh] w-full object-cover object-top"
            />
          </a>

          <div class="shrink-0 px-6 pb-6 pt-5 text-center">
            <p class="eyebrow">{{ t("giveaway.eyebrow") }}</p>
            <h2 id="giveaway-title" class="section-heading mt-3 text-2xl text-white">
              {{ t("giveaway.title") }}
            </h2>
            <p class="muted-copy mt-2 text-sm">{{ t("giveaway.description") }}</p>
            <a
              :href="GIVEAWAY_URL"
              target="_blank"
              rel="noopener noreferrer"
              class="mt-5 inline-flex min-h-11 w-full items-center justify-center bg-white px-8 py-3 text-xs font-medium uppercase tracking-[0.22em] text-[#0A0A0A] duration-500 ease-out hover:bg-[#C0C0C0]"
              @click="close"
            >
              {{ t("giveaway.cta") }}
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const GIVEAWAY_URL = "https://www.instagram.com/p/DghIWw9CBDb/?img_index=1";
/** Letzter Moment, in dem das Popup erscheint: 31.12.2026, 23:59:59 Schweizer Zeit (MEZ). */
const GIVEAWAY_END = Date.parse("2026-12-31T23:59:59+01:00");
const SESSION_KEY = "noir-giveaway-popup-seen";
const OPEN_DELAY_MS = 800;

const { t } = useI18n();
const isOpen = ref(false);
const panel = ref<HTMLElement | null>(null);
const { lock, unlock } = useBodyScrollLock();
const { activate, deactivate } = useFocusTrap(panel);
let openTimer: ReturnType<typeof setTimeout> | undefined;

// Die Seite wird statisch vorgerendert: Datum und Sitzung deshalb erst im Browser prüfen.
const alreadySeen = () => {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
};

const markSeen = () => {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // z. B. blockierter Storage: dann eben ohne Merker
  }
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};

const open = () => {
  if (Date.now() > GIVEAWAY_END || alreadySeen()) return;
  markSeen();
  isOpen.value = true;
  lock();
  document.addEventListener("keydown", onKeydown);
  activate();
};

function close() {
  if (!isOpen.value) return;
  isOpen.value = false;
  unlock();
  document.removeEventListener("keydown", onKeydown);
  deactivate();
}

onMounted(() => {
  if (Date.now() > GIVEAWAY_END || alreadySeen()) return;
  openTimer = setTimeout(open, OPEN_DELAY_MS);
});

onBeforeUnmount(() => {
  clearTimeout(openTimer);
  close();
});
</script>

<style scoped>
.giveaway-enter-active,
.giveaway-leave-active {
  transition: opacity 400ms ease;
}

.giveaway-enter-active > div,
.giveaway-leave-active > div {
  transition: transform 400ms ease;
}

.giveaway-enter-from,
.giveaway-leave-to {
  opacity: 0;
}

.giveaway-enter-from > div,
.giveaway-leave-to > div {
  transform: translateY(12px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .giveaway-enter-active,
  .giveaway-leave-active,
  .giveaway-enter-active > div,
  .giveaway-leave-active > div {
    transition: none;
  }
}
</style>
