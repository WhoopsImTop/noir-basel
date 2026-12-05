<template>
  <div>
    <header class="pt-8 lg:pt-12">
      <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.selectService.heading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">
        <template v-if="greeting">{{ greeting }}. </template>{{ t("bookingFlow.selectService.intro") }}
      </p>
    </header>

    <slot name="intro" />
    <slot name="employee" />

    <div v-if="services.length > 0">
      <section v-for="group in serviceGroups" :key="group.key" class="mt-8">
        <h2 class="mb-2 text-[13px] font-medium text-neutral-400">{{ group.label }}</h2>
        <ul class="divide-y divide-white/[0.08] border border-white/[0.1] bg-white/[0.015]">
          <li v-for="service in group.services" :key="service.id">
            <button
              type="button"
              class="booking-row flex w-full items-start gap-3.5 px-4 py-3.5 text-left"
              :class="isSelected(service.id) ? 'is-selected bg-gold-600/[0.07]' : 'hover:bg-white/[0.03]'"
              :aria-pressed="isSelected(service.id)"
              @click="toggle(service.id)"
            >
              <span
                class="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center border transition-colors duration-150"
                :class="isSelected(service.id) ? 'border-gold-500 bg-gold-500' : 'border-neutral-600'"
                aria-hidden="true"
              >
                <svg viewBox="0 0 12 12" class="h-3 w-3"><path class="booking-check" :class="{ on: isSelected(service.id) }" d="M2.5 6.2l2.4 2.3L9.5 3.8" /></svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[15px] font-medium leading-snug text-neutral-100">{{ service.name }}</span>
                <span class="mt-0.5 block text-[13px] leading-snug text-neutral-500">
                  {{ service.step || "?" }} {{ t("bookingFlow.common.minutes") }}<template v-if="service.description"> · {{ service.description }}</template>
                </span>
              </span>
              <span class="shrink-0 text-[15px] tabular-nums text-neutral-100">
                <template v-if="showFromPrice(service)">
                  <span class="text-xs text-neutral-500">{{ t("bookingFlow.selectService.priceFrom") }}</span>
                  {{ formatPrice(service.min_price!) }}
                </template>
                <PriceDisplay
                  v-else
                  :price="service.price"
                  :old-price="service.old_price ?? undefined"
                  :locale="locale"
                  price-class="text-[15px] text-neutral-100"
                  compare-class="text-xs text-neutral-500"
                />
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
    <div v-else-if="loading" class="mt-8 divide-y divide-white/[0.06] border border-white/[0.08]" aria-busy="true">
      <span class="sr-only">{{ t("bookingFlow.selectService.loadingData") }}</span>
      <div v-for="n in 5" :key="n" class="flex items-center gap-3.5 px-4 py-4">
        <div class="h-[18px] w-[18px] animate-pulse bg-white/[0.06]" />
        <div class="h-3.5 flex-1 animate-pulse bg-white/[0.06]" />
        <div class="h-3.5 w-14 animate-pulse bg-white/[0.06]" />
      </div>
    </div>
    <p v-else class="py-10 text-center text-sm text-neutral-400">
      {{ t("bookingFlow.selectService.noServicesForEmployee") }}
    </p>

    <p class="mt-6 text-xs leading-relaxed text-neutral-500">{{ t("bookingFlow.selectService.disclaimer") }}</p>

    <BookingBar
      :summary="summary"
      :total="chosen.length ? total : null"
      :from-price="hasFromPrice"
      :cta="t('bookingFlow.selectService.nextCta')"
      :disabled="selectedIds.length === 0"
      @next="next"
    />

    <!-- Ergänzungen: Sheet von unten, nichts ist vorausgewählt -->
    <Teleport to="body">
      <Transition name="booking-fade">
        <div v-if="sheetOpen" class="fixed inset-0 z-[10001] bg-black/60" aria-hidden="true" @click="closeSheet" />
      </Transition>
      <Transition name="booking-sheet" @after-enter="trap.activate()">
        <div
          v-if="sheetOpen"
          ref="sheetEl"
          class="fixed inset-x-0 bottom-0 z-[10002] mx-auto max-h-[88vh] max-w-[700px] overflow-y-auto border-t border-white/10 bg-[#111] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.6)] outline-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-upsell-title"
          tabindex="-1"
          @keydown.esc="closeSheet"
        >
          <div class="mx-auto mb-5 h-1 w-9 bg-neutral-700" aria-hidden="true" />
          <h2 id="booking-upsell-title" class="text-xl font-medium tracking-tight text-neutral-100">{{ t("bookingFlow.upsell.heading") }}</h2>
          <p class="mt-1 text-sm text-neutral-400">{{ t("bookingFlow.upsell.oftenWith", { name: baseSelectionNames }) }}</p>

          <ul class="mt-5 flex flex-col gap-2">
            <li v-for="(offer, index) in upsellOffers" :key="offer.id" class="booking-rise" :style="{ '--i': index }">
              <button
                type="button"
                class="booking-option grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border px-4 py-3.5 text-left"
                :class="isSelected(offer.id) ? 'border-gold-500 bg-gold-600/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'"
                :aria-pressed="isSelected(offer.id)"
                @click="toggle(offer.id)"
              >
                <span class="min-w-0">
                  <span class="block text-[15px] font-medium text-neutral-100">{{ offer.name }}</span>
                  <span class="mt-0.5 block text-[13px] leading-snug text-neutral-400">
                    {{ t("bookingFlow.upsell.extraMinutes", { n: offer.step || "?" }) }}<template v-if="offer.description"> · {{ offer.description }}</template>
                  </span>
                </span>
                <span
                  class="inline-flex h-9 items-center gap-1.5 border px-3 text-sm tabular-nums whitespace-nowrap transition-colors"
                  :class="isSelected(offer.id) ? 'border-gold-500 bg-gold-500 text-white' : 'border-white/15 text-neutral-200'"
                >
                  <svg viewBox="0 0 12 12" class="h-3 w-3 transition-transform duration-300" :class="isSelected(offer.id) ? 'rotate-45' : ''" aria-hidden="true">
                    <path d="M6 1.5v9M1.5 6h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                  </svg>
                  <template v-if="showFromPrice(offer)">{{ t("bookingFlow.selectService.priceFrom") }} </template>{{ formatPrice(priceOf(offer)) }}
                </span>
              </button>
            </li>
          </ul>

          <button
            type="button"
            class="mt-6 inline-flex h-12 w-full items-center justify-center bg-gold-600 px-6 text-sm font-medium text-white hover:bg-gold-500 active:scale-[0.99]"
            @click="continueFromSheet"
          >
            {{ addedExtras ? t("bookingFlow.upsell.continueWith", { price: formatTotal }) : t("bookingFlow.upsell.skip") }}
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import type { Service, StaffEmployee } from "~/types/booking";

const props = withDefaults(
  defineProps<{
    services: Service[];
    loading?: boolean;
    /** Barber steht fest (Team-Link): Liste ist schon auf seine Leistungen und Preise gefiltert. */
    lockedEmployee?: StaffEmployee | null;
    initialSelection?: number[];
    /** Vorname wiederkehrender Kund:innen (für die Begrüssung). */
    name?: string | null;
  }>(),
  { loading: false, lockedEmployee: null, initialSelection: () => [], name: null },
);

const emit = defineEmits<{ continue: [serviceIds: number[]] }>();

const { t, locale } = useI18n();

const selectedIds = ref<number[]>([]);
const baseSelection = ref<number[]>([]);
const upsellOffers = ref<Service[]>([]);
const sheetOpen = ref(false);
const sheetEl = ref<HTMLElement | null>(null);
const trap = useFocusTrap(sheetEl);
const scrollLock = useBodyScrollLock();

const byId = computed(() => new Map(props.services.map((service) => [service.id, service])));

/** Vorauswahl (z. B. nach "Zurück") erst übernehmen, wenn die Leistungen geladen sind. */
watch(
  [() => props.initialSelection, byId],
  ([ids, map]) => {
    if (selectedIds.value.length || !ids.length || !map.size) return;
    selectedIds.value = ids.filter((id) => map.has(id));
  },
  { immediate: true },
);

const { vibrate } = useHaptics();

/** Erst im Browser setzen: Beim Vorrendern wäre die Tageszeit die des Builds. */
const greetingBase = ref("");
const greeting = computed(() =>
  greetingBase.value ? (props.name ? `${greetingBase.value}, ${props.name}` : greetingBase.value) : "",
);

const isSelected = (id: number) => selectedIds.value.includes(id);
const toggle = (id: number) => {
  selectedIds.value = isSelected(id) ? selectedIds.value.filter((entry) => entry !== id) : [...selectedIds.value, id];
  vibrate("tap");
};

const showFromPrice = (service: Service) =>
  !props.lockedEmployee && !!service.has_employee_prices && service.min_price != null;
const priceOf = (service: Service) => (showFromPrice(service) ? service.min_price! : service.price);

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(price);

const serviceGroups = computed(() => {
  const groups = new Map<string, { key: string; label: string; sortOrder: number; services: Service[] }>();
  for (const service of props.services) {
    const categoryId = service.category?.id ?? service.category_id ?? null;
    const key = categoryId ? `cat-${categoryId}` : "uncategorized";
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        label: service.category?.name ?? t("bookingFlow.selectService.uncategorized"),
        sortOrder: service.category?.sort_order ?? 9999,
        services: [],
      });
    }
    groups.get(key)!.services.push(service);
  }
  return [...groups.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((group) => {
      const services = [...group.services].sort((a, b) => a.price - b.price);
      return { ...group, services };
    });
});

onMounted(() => {
  greetingBase.value = t(greetingKey());
});

const chosen = computed(() =>
  selectedIds.value.map((id) => byId.value.get(id)).filter((service): service is Service => !!service),
);
const minutes = computed(() => chosen.value.reduce((sum, service) => sum + (Number(service.step) || 0), 0));
const total = computed(() => chosen.value.reduce((sum, service) => sum + priceOf(service), 0));
const hasFromPrice = computed(() => chosen.value.some(showFromPrice));
const formatTotal = computed(() =>
  hasFromPrice.value ? `${t("bookingFlow.selectService.priceFrom")} ${formatPrice(total.value)}` : formatPrice(total.value),
);

/** Auswahl in die Bestellübersicht übernehmen. */
const bookingSummary = useBookingSummary();
watch(
  [chosen, () => props.loading],
  ([list, loading]) => {
    if (loading && !list.length) return;
    bookingSummary.setServices(
      list.map((service) => ({
        key: String(service.id),
        name: service.name,
        price: priceOf(service),
        minutes: Number(service.step) || 0,
        fromPrice: showFromPrice(service),
      })),
    );
  },
  { immediate: true },
);

const summary = computed(() =>
  selectedIds.value.length
    ? t("bookingFlow.selectService.selectedSummary", { n: selectedIds.value.length, minutes: minutes.value }, selectedIds.value.length)
    : t("bookingFlow.selectService.noneSelected"),
);

/** Gibt es jemanden, der alle diese Leistungen anbietet? Ohne Angaben im Zweifel ja. */
const someoneOffersAll = (ids: number[]) => {
  if (props.lockedEmployee) return true;
  const sets = ids.map((id) => byId.value.get(id)?.employee_ids);
  if (sets.some((set) => !set || set.length === 0)) return true;
  return sets[0]!.some((employeeId) => sets.every((set) => set!.includes(employeeId)));
};

/** Vorschläge aus den Zusatzleistungen der gewählten Leistungen (Reihenfolge wie im Admin). */
const suggestions = computed(() => {
  const picked = new Set(selectedIds.value);
  const ids: number[] = [];
  for (const id of selectedIds.value) {
    for (const addonId of byId.value.get(id)?.addon_ids ?? []) {
      if (!picked.has(addonId) && !ids.includes(addonId) && byId.value.has(addonId)) ids.push(addonId);
    }
  }
  return ids
    .filter((addonId) => someoneOffersAll([...selectedIds.value, addonId]))
    .slice(0, 3)
    .map((addonId) => byId.value.get(addonId)!);
});

const addedExtras = computed(() => upsellOffers.value.some((offer) => isSelected(offer.id)));

const baseSelectionNames = computed(() =>
  baseSelection.value
    .map((id) => byId.value.get(id)?.name)
    .filter(Boolean)
    .join(", "),
);

const openSheet = () => {
  baseSelection.value = [...selectedIds.value];
  upsellOffers.value = suggestions.value;
  sheetOpen.value = true;
  scrollLock.lock();
};

const closeSheet = () => {
  if (!sheetOpen.value) return;
  sheetOpen.value = false;
  scrollLock.unlock();
  trap.deactivate();
};

const next = () => {
  if (!selectedIds.value.length) return;
  if (suggestions.value.length) {
    openSheet();
    return;
  }
  emit("continue", selectedIds.value);
};

const continueFromSheet = () => {
  const ids = [...selectedIds.value];
  vibrate("tap");
  closeSheet();
  emit("continue", ids);
};
</script>

<style scoped>
.booking-row.is-selected {
  box-shadow: inset 2px 0 0 var(--color-gold-500);
}

.booking-option {
  transition:
    border-color 200ms cubic-bezier(0.2, 0.8, 0.2, 1),
    background-color 200ms cubic-bezier(0.2, 0.8, 0.2, 1),
    transform 150ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.booking-option:active,
.booking-row:active {
  transform: scale(0.995);
}
.booking-row {
  transition:
    background-color 150ms ease,
    transform 150ms ease;
}

.booking-check {
  fill: none;
  stroke: #fff;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 16;
  stroke-dashoffset: 16;
  transition: stroke-dashoffset 260ms cubic-bezier(0.2, 0.8, 0.2, 1) 60ms;
}
.booking-check.on {
  stroke-dashoffset: 0;
}

.booking-fade-enter-active,
.booking-fade-leave-active {
  transition: opacity 300ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.booking-fade-enter-from,
.booking-fade-leave-to {
  opacity: 0;
}

.booking-sheet-enter-active,
.booking-sheet-leave-active {
  transition: transform 380ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.booking-sheet-enter-from,
.booking-sheet-leave-to {
  transform: translateY(102%);
}

.booking-sheet-enter-active .booking-rise {
  animation: booking-rise 340ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(120ms + var(--i, 0) * 50ms);
}
@keyframes booking-rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .booking-option,
  .booking-check,
  .booking-fade-enter-active,
  .booking-fade-leave-active,
  .booking-sheet-enter-active,
  .booking-sheet-leave-active {
    transition-duration: 1ms;
  }
  .booking-sheet-enter-active .booking-rise {
    animation: none;
  }
}
</style>
