<template>
  <div class="booking-app flex min-h-[100dvh] flex-col bg-[#0a0a0a]">
    <header class="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0a0a0a]/90 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
      <div class="mx-auto grid h-14 max-w-[1080px] grid-cols-[44px_1fr_44px] items-center px-2 lg:px-6">
        <NuxtLink
          v-if="ready && back"
          :to="back"
          class="flex h-11 w-11 items-center justify-center text-neutral-400 hover:text-white"
          :aria-label="t('bookingFlow.steps.back')"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </NuxtLink>
        <span v-else />

        <NuxtLink :to="localePath('/')" class="justify-self-center text-white" :aria-label="t('header.homeAria')">
          <noir-logo class="h-3.5 w-auto" />
        </NuxtLink>

        <NuxtLink
          :to="localePath('/')"
          class="flex h-11 w-11 items-center justify-center text-neutral-500 hover:text-white"
          :aria-label="t('bookingFlow.shell.close')"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </NuxtLink>
      </div>
      <div
        v-if="step <= 4"
        class="h-px bg-transparent"
        role="progressbar"
        :aria-valuenow="step"
        aria-valuemin="1"
        aria-valuemax="4"
        :aria-label="t('bookingFlow.steps.progress', { current: step, total: 4 })"
      >
        <div
          class="h-full origin-left bg-gold-500 transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          :style="{ transform: `scaleX(${step / 4})` }"
        />
      </div>
    </header>

    <div
      class="mx-auto w-full max-w-[1080px] flex-1 lg:grid lg:px-6"
      :class="showSummary ? 'lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-20' : ''"
    >
      <!-- Bestellübersicht (Desktop) -->
      <aside v-if="showSummary" class="hidden lg:block">
        <div class="sticky top-[calc(57px+env(safe-area-inset-top))] pt-12 pb-12">
          <BookingSummary hero />
        </div>
      </aside>

      <main class="relative w-full min-w-0 px-4 lg:px-0" :class="showSummary ? 'lg:max-w-[520px]' : 'mx-auto max-w-[560px]'" :style="transitionStyle">
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Oberfläche der Online-Buchung im Stil eines Checkouts: schlanke Kopfleiste, am Desktop
 * links die Bestellübersicht und rechts der aktuelle Schritt. Kein Website-Menü, kein Footer.
 */
const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();
const { back } = useBookingShell();
/** Schritt aus den Seiten-Metadaten (1–4, 5 = Bestätigung). */
const step = computed(() => Number(route.meta.bookingStep ?? 1));
const showSummary = computed(() => step.value <= 4);
/** "Zurück" erst im Browser zeigen – sein Ziel setzt die Seite nach dem Vorrendern. */
const ready = ref(false);
const { transitionStyle } = useNavDirection();

onMounted(() => {
  ready.value = true;
  document.documentElement.classList.remove("admin-shell");
  document.body.style.overflow = "";
});
</script>
