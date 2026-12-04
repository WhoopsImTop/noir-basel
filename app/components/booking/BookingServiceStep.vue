<template>
  <div class="border border-neutral-800 bg-[#0A0A0A]/85 p-4">
    <!-- Schritt 1a: Leistungen wählen -->
    <template v-if="phase === 'select'">
      <h2 class="text-lg font-semibold text-neutral-200">{{ t("bookingFlow.selectService.heading") }}</h2>
      <p class="mt-2 text-sm text-neutral-400">{{ t("bookingFlow.selectService.intro") }}</p>
      <slot name="employee" />
      <hr class="mt-3 mb-4 border-neutral-800" />

      <div v-if="services.length > 0" class="mt-2 flex flex-col gap-2">
        <details
          v-for="group in serviceGroups"
          :key="group.key"
          class="border border-neutral-800 bg-[#0A0A0A]/35"
          :open="initiallyOpen.has(group.key)"
        >
          <summary class="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-neutral-200 marker:content-none">
            <span>{{ group.label }}</span>
            <span class="tabular-nums text-[11px]" :class="group.selectedCount ? 'text-gold-500' : 'text-neutral-500'">
              {{ group.selectedCount ? `${group.selectedCount} / ${group.services.length}` : group.services.length }}
            </span>
          </summary>
          <div class="border-t border-neutral-800 px-2 pb-2">
            <div
              v-for="(service, index) in group.services"
              :key="service.id"
              class="flex flex-col"
              :class="index !== 0 ? 'border-t border-neutral-800/80' : ''"
            >
              <label
                class="flex cursor-pointer items-center justify-between gap-3 px-2 py-4 transition-colors"
                :class="isSelected(service.id) ? 'bg-neutral-900/70' : 'hover:bg-neutral-900/40'"
              >
                <div class="flex min-w-0 flex-1 items-start gap-4">
                  <input v-model="selectedIds" type="checkbox" class="mt-1 h-4 w-4 shrink-0 accent-gold-600" :value="service.id" />
                  <div class="min-w-0">
                    <h3 class="text-base font-semibold text-neutral-100">{{ service.name }}</h3>
                    <p v-if="service.description" class="text-sm text-neutral-400">{{ service.description }}</p>
                    <span class="mt-1 block text-xs text-neutral-500">
                      {{ service.step || "?" }} {{ t("bookingFlow.common.minutes") }}
                    </span>
                  </div>
                </div>
                <div class="flex shrink-0 flex-col items-end gap-1">
                  <span v-if="showFromPrice(service)" class="flex items-baseline gap-1 text-sm text-neutral-200">
                    <span class="text-xs text-neutral-400">{{ t("bookingFlow.selectService.priceFrom") }}</span>
                    <PriceDisplay :price="service.min_price!" :locale="locale" price-class="text-sm text-neutral-200" />
                  </span>
                  <PriceDisplay
                    v-else
                    :price="service.price"
                    :old-price="service.old_price ?? undefined"
                    :locale="locale"
                    price-class="text-sm text-neutral-200"
                    compare-class="text-xs text-neutral-400"
                  />
                </div>
              </label>
            </div>
          </div>
        </details>
      </div>
      <div v-else-if="loading" class="mt-4 flex flex-col items-center justify-center py-8 text-center">
        <img src="/loading.svg" alt="" class="h-8 w-8 animate-spin" width="32" height="32" />
        <p class="mt-4 text-sm text-neutral-400">{{ t("bookingFlow.selectService.loadingData") }}</p>
      </div>
      <p v-else class="py-8 text-center text-sm text-neutral-400">
        {{ t("bookingFlow.selectService.noServicesForEmployee") }}
      </p>

      <hr class="my-4 border-neutral-800" />
      <p v-if="priceHint" class="text-sm text-neutral-400">{{ priceHint }}</p>
      <p class="text-sm text-neutral-400" :class="priceHint ? 'mt-3' : ''">{{ t("bookingFlow.selectService.disclaimer") }}</p>
    </template>

    <!-- Schritt 1b: Zusatzleistungen (Upselling) -->
    <template v-else>
      <button
        type="button"
        class="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-neutral-400 hover:text-neutral-200"
        @click="phase = 'select'"
      >
        <img src="/arrow-left.svg" alt="" class="h-3.5 w-3.5" width="14" height="14" />
        {{ t("bookingFlow.upsell.back") }}
      </button>
      <h2 class="text-lg font-semibold text-neutral-200">{{ t("bookingFlow.upsell.heading") }}</h2>
      <p class="mt-2 text-sm text-neutral-400">{{ t("bookingFlow.upsell.intro") }}</p>

      <p class="mt-4 text-[11px] uppercase tracking-[0.14em] text-neutral-500">{{ t("bookingFlow.upsell.selection") }}</p>
      <p class="mt-1 text-sm text-neutral-200">{{ baseSelectionNames }}</p>

      <ul class="mt-4 flex flex-col gap-2">
        <li v-for="offer in upsellOffers" :key="offer.id">
          <button
            type="button"
            class="flex w-full items-center gap-4 border px-3 py-3.5 text-left transition-colors"
            :class="isSelected(offer.id) ? 'border-gold-600 bg-gold-600/10' : 'border-neutral-800 bg-[#0A0A0A]/60 hover:border-neutral-600'"
            :aria-pressed="isSelected(offer.id)"
            @click="toggle(offer.id)"
          >
            <div class="min-w-0 flex-1">
              <p class="text-base font-semibold text-neutral-100">{{ offer.name }}</p>
              <p v-if="offer.description" class="mt-0.5 text-sm text-neutral-400">{{ offer.description }}</p>
              <p class="mt-1 text-xs text-neutral-500">
                {{ t("bookingFlow.upsell.extraMinutes", { n: offer.step || "?" }) }} ·
                <template v-if="showFromPrice(offer)">{{ t("bookingFlow.selectService.priceFrom") }} </template>+{{
                  formatPrice(priceOf(offer))
                }}
              </p>
            </div>
            <span
              class="shrink-0 border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em]"
              :class="isSelected(offer.id) ? 'border-gold-600 bg-gold-600 text-white' : 'border-neutral-500 text-neutral-200'"
            >
              {{ isSelected(offer.id) ? `✓ ${t("bookingFlow.upsell.added")}` : `+ ${t("bookingFlow.upsell.add")}` }}
            </span>
          </button>
        </li>
      </ul>
      <hr class="my-4 border-neutral-800" />
    </template>

    <button
      type="button"
      id="booking-step1-next"
      :disabled="selectedIds.length === 0"
      :class="
        selectedIds.length === 0
          ? 'mt-4 block w-full cursor-not-allowed bg-neutral-600 px-4 py-3 text-sm font-medium text-neutral-200'
          : 'mt-4 block w-full bg-gold-600 px-4 py-3 text-sm font-medium text-white hover:bg-gold-500'
      "
      @click="next"
    >
      {{ phase === "upsell" ? t("bookingFlow.upsell.continue") : t("bookingFlow.selectService.nextCta") }}
      <span v-if="selectedIds.length" class="ml-1 font-normal text-white/80">· {{ summary }}</span>
    </button>
    <button
      v-if="phase === 'upsell' && !addedExtras"
      type="button"
      class="mt-2 block w-full px-4 py-2.5 text-sm text-neutral-400 hover:text-neutral-200"
      @click="emit('continue', selectedIds)"
    >
      {{ t("bookingFlow.upsell.skip") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { Service, StaffEmployee } from "~/types/booking";

const props = withDefaults(
  defineProps<{
    services: Service[];
    loading?: boolean;
    priceHint?: string;
    /** Barber steht fest (Team-Link): Liste ist schon auf seine Leistungen und Preise gefiltert. */
    lockedEmployee?: StaffEmployee | null;
    initialSelection?: number[];
  }>(),
  { loading: false, priceHint: "", lockedEmployee: null, initialSelection: () => [] },
);

const emit = defineEmits<{ continue: [serviceIds: number[]] }>();

const { t, locale } = useI18n();

const phase = ref<"select" | "upsell">("select");
const selectedIds = ref<number[]>([...props.initialSelection]);
const baseSelection = ref<number[]>([]);
const upsellOffers = ref<Service[]>([]);

watch(
  () => props.initialSelection,
  (ids) => {
    if (ids.length && !selectedIds.value.length) selectedIds.value = [...ids];
  },
);

const byId = computed(() => new Map(props.services.map((service) => [service.id, service])));
const isSelected = (id: number) => selectedIds.value.includes(id);
const toggle = (id: number) => {
  selectedIds.value = isSelected(id) ? selectedIds.value.filter((entry) => entry !== id) : [...selectedIds.value, id];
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
      const selectedCount = services.filter((service) => isSelected(service.id)).length;
      return { ...group, services, selectedCount, hasSelection: selectedCount > 0 };
    });
});

/**
 * Kategorien mit Vorauswahl (oder die einzige) beim Laden aufklappen – nur einmal, sonst klappt
 * eine Kategorie zu, sobald man darin das letzte Häkchen entfernt.
 */
const initiallyOpen = ref(new Set<string>());
let groupsInitialized = false;
watch(
  serviceGroups,
  (groups) => {
    if (!groups.length || groupsInitialized) return;
    groupsInitialized = true;
    initiallyOpen.value = new Set(
      groups.filter((group) => group.hasSelection || groups.length === 1).map((group) => group.key),
    );
  },
  { immediate: true },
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
  const chosen = new Set(selectedIds.value);
  const ids: number[] = [];
  for (const id of selectedIds.value) {
    for (const addonId of byId.value.get(id)?.addon_ids ?? []) {
      if (!chosen.has(addonId) && !ids.includes(addonId) && byId.value.has(addonId)) ids.push(addonId);
    }
  }
  return ids
    .filter((addonId) => someoneOffersAll([...selectedIds.value, addonId]))
    .slice(0, 4)
    .map((addonId) => byId.value.get(addonId)!);
});

const addedExtras = computed(() => upsellOffers.value.some((offer) => isSelected(offer.id)));

const baseSelectionNames = computed(() =>
  baseSelection.value
    .map((id) => byId.value.get(id)?.name)
    .filter(Boolean)
    .join(" · "),
);

const summary = computed(() => {
  const chosen = selectedIds.value.map((id) => byId.value.get(id)).filter((service): service is Service => !!service);
  const minutes = chosen.reduce((sum, service) => sum + (Number(service.step) || 0), 0);
  const total = chosen.reduce((sum, service) => sum + priceOf(service), 0);
  const price = chosen.some(showFromPrice) ? `${t("bookingFlow.selectService.priceFrom")} ${formatPrice(total)}` : formatPrice(total);
  return t("bookingFlow.selectService.summary", { minutes, price });
});

const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

const next = () => {
  if (!selectedIds.value.length) return;
  if (phase.value === "select" && suggestions.value.length) {
    baseSelection.value = [...selectedIds.value];
    upsellOffers.value = suggestions.value;
    phase.value = "upsell";
    scrollTop();
    return;
  }
  emit("continue", selectedIds.value);
};
</script>

<style scoped>
details > summary {
  list-style: none;
}

details summary::-webkit-details-marker {
  display: none;
}
</style>
