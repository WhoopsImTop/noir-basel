<template>
  <div
    class="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-white/[0.08] bg-[#0a0a0a]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-lg lg:mx-0 lg:border-t-0 lg:bg-transparent lg:px-0 lg:pt-6 lg:pb-10 lg:backdrop-blur-none"
  >
    <!-- Übersicht (nur Handy, am Desktop steht sie links) -->
    <div
      v-if="withSummary"
      class="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] lg:hidden"
      :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
    >
      <div class="overflow-hidden">
        <div id="booking-bar-summary" class="max-h-[50vh] overflow-y-auto pt-1 pb-4">
          <BookingSummary />
        </div>
      </div>
    </div>

    <div class="flex items-center gap-4">
      <button
        v-if="withSummary"
        type="button"
        class="min-w-0 flex-1 text-left lg:hidden"
        :aria-expanded="open"
        aria-controls="booking-bar-summary"
        @click="open = !open"
      >
        <span class="flex items-center gap-1.5 text-xs text-neutral-400">
          <span class="truncate">{{ summary }}</span>
          <svg class="shrink-0 transition-transform lg:hidden" :class="open ? 'rotate-180' : ''" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
        </span>
        <span v-if="total != null" class="block text-lg font-semibold tabular-nums text-white">
          <span v-if="fromPrice" class="text-sm font-normal text-neutral-400">{{ t("bookingFlow.selectService.priceFrom") }} </span>{{ formatPrice(shown) }}
        </span>
      </button>
      <div v-else class="min-w-0 flex-1 lg:hidden">
        <p class="truncate text-xs text-neutral-400">{{ summary }}</p>
        <p v-if="total != null" class="text-lg font-semibold tabular-nums text-white">{{ formatPrice(shown) }}</p>
      </div>

      <button
        :type="type"
        :form="form"
        class="inline-flex h-12 min-w-[128px] shrink-0 items-center justify-center gap-2 bg-gold-600 px-6 text-[15px] font-medium text-white hover:bg-gold-500 disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-neutral-500 lg:w-full"
        :disabled="disabled || loading"
        @click="emit('next')"
      >
        <span
          v-if="loading"
          class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
          aria-hidden="true"
        />
        {{ cta }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Leiste am unteren Rand der Buchungsschritte: Zusammenfassung, Betrag und der eine Button,
 * der weiterführt. Am Handy klappt ein Tipp auf den Betrag die Bestellübersicht auf.
 */
const props = withDefaults(
  defineProps<{
    summary: string;
    cta: string;
    total?: number | null;
    fromPrice?: boolean;
    disabled?: boolean;
    loading?: boolean;
    type?: "button" | "submit";
    form?: string;
    withSummary?: boolean;
  }>(),
  { total: null, fromPrice: false, disabled: false, loading: false, type: "button", form: undefined, withSummary: true },
);

const emit = defineEmits<{ next: [] }>();

const { t, locale } = useI18n();
const open = ref(false);

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), {
    style: "currency",
    currency: "CHF",
    maximumFractionDigits: 0,
  }).format(price);

/** Betrag zählt kurz zum neuen Wert. */
const shown = ref(props.total ?? 0);
let frame = 0;

watch(
  () => props.total,
  (target) => {
    if (target == null || !import.meta.client) return;
    cancelAnimationFrame(frame);
    const from = shown.value;
    if (from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.value = target;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / 350);
      shown.value = Math.round(from + (target - from) * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  },
);

onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>
