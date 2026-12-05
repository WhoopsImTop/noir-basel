<template>
  <section class="booking-shell pb-12">
    <p v-if="errorMessage" class="mt-6 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
      {{ errorMessage }}
    </p>

    <header class="pt-8 lg:pt-12">
      <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.selectBarber.heading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">{{ t("bookingFlow.selectBarber.intro") }}</p>
    </header>

    <div v-if="loading" class="mt-8 divide-y divide-white/[0.06] border border-white/[0.08]" aria-busy="true">
      <span class="sr-only">{{ t("bookingFlow.selectBarber.loading") }}</span>
      <div v-for="n in 3" :key="n" class="flex items-center gap-3.5 px-4 py-3">
        <div class="h-11 w-11 animate-pulse bg-white/[0.06]" />
        <div class="h-3.5 w-32 animate-pulse bg-white/[0.06]" />
      </div>
    </div>

    <ul v-else-if="employees.length" class="mt-8 divide-y divide-white/[0.08] border border-white/[0.1] bg-white/[0.015]">
      <li v-for="employee in employees" :key="employee.id">
        <button
          type="button"
          class="booking-row group flex w-full items-center gap-3.5 px-4 py-3 text-left"
          :class="pickedId === employee.id ? 'is-selected bg-gold-600/[0.07]' : 'hover:bg-white/[0.03]'"
          @click="goWithEmployee(employee.id)"
        >
          <span class="block h-11 w-11 shrink-0 overflow-hidden bg-neutral-900">
            <img
              v-if="employee.photo_url"
              :src="employee.photo_url"
              :alt="displayName(employee)"
              class="h-full w-full object-cover object-top"
              loading="lazy"
              decoding="async"
            />
            <span v-else class="flex h-full w-full items-center justify-center text-sm font-medium text-neutral-500" aria-hidden="true">
              {{ displayName(employee).charAt(0) }}
            </span>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[15px] font-medium text-neutral-100">{{ displayName(employee) }}</span>
            <span v-if="showPrices && employee.price_total != null" class="block text-[13px] tabular-nums text-neutral-500">
              {{ formatPrice(employee.price_total) }}
            </span>
          </span>
          <span
            class="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors"
            :class="pickedId === employee.id ? 'border-gold-500 bg-gold-500' : 'border-neutral-600 group-hover:border-neutral-400'"
            aria-hidden="true"
          >
            <span v-if="pickedId === employee.id" class="h-1.5 w-1.5 rounded-full bg-white" />
          </span>
        </button>
      </li>
      <li v-if="employees.length > 1">
        <button
          type="button"
          class="booking-row group flex w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-white/[0.03]"
          @click="goRandom"
        >
          <span class="flex h-11 w-11 shrink-0 items-center justify-center bg-neutral-900 text-neutral-400" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[15px] font-medium text-neutral-100">{{ t("bookingFlow.selectBarber.randomCta") }}</span>
            <span class="block text-[13px] text-neutral-500">{{ t("bookingFlow.selectBarber.randomHint") }}</span>
          </span>
          <span class="h-[18px] w-[18px] shrink-0 rounded-full border border-neutral-600 group-hover:border-neutral-400" aria-hidden="true" />
        </button>
      </li>
    </ul>

    <p v-else class="py-10 text-center text-sm text-neutral-400">
      {{ t("bookingFlow.selectBarber.empty") }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { StaffEmployee } from "~/types/booking";
import { isApiError, parseCsvNumbers, toCsv } from "~/utils/api";

definePageMeta({ layout: "booking", bookingStep: 2, pageTransition: { name: "booking-step", mode: "out-in" } });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const api = useBookingApi();
const route = useRoute();
const router = useRouter();

const serviceIds = computed(() => parseCsvNumbers(String(route.params.service || "")));
const employees = ref<StaffEmployee[]>([]);
const loading = ref(true);
const errorMessage = ref("");
const navigating = ref(false);
/** Kurz markieren, dann weiter – man sieht, was gewählt wurde. */
const pickedId = ref<number | null>(null);

const servicesStepPath = computed(() => ({
  path: localePath("/online-booking"),
  query: { services: toCsv(serviceIds.value) },
}));

const { setBack, barberChoice } = useBookingShell();
watchEffect(() => setBack(servicesStepPath.value));
const { vibrate } = useHaptics();
const bookingSummary = useBookingSummary();

const employeeIdFromQuery = computed(() => {
  const raw = Number(route.query.employee);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
});

const displayName = (employee: StaffEmployee) =>
  employee.staff_name || employee.display_name || employee.name || "";

/** Preise nur zeigen, wenn sie sich je Mitarbeiter unterscheiden (Mitarbeiterpreise). */
const showPrices = computed(
  () => new Set(employees.value.map((employee) => employee.price_total).filter((price) => price != null)).size > 1,
);

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), {
    style: "currency",
    currency: "CHF",
    maximumFractionDigits: 0,
  }).format(price);

const datePath = () =>
  localePath(`/online-booking/date-${toCsv(serviceIds.value)}`);

/**
 * Eigene Wahl: kurz markieren und mit push weiter (Browser-Zurück führt hierher zurück).
 * Automatisch übersprungen (nur ein Barber, Link mit Barber): replace, sonst Schleife beim Zurück.
 */
const goWithEmployee = async (employeeId: number, mode: "pick" | "random" | "skip" = "pick") => {
  if (navigating.value || !serviceIds.value.length) return;
  navigating.value = true;
  if (mode !== "skip") vibrate("tap");
  const picked = employees.value.find((employee) => employee.id === employeeId);
  if (picked) {
    bookingSummary.setEmployee({ id: picked.id, name: displayName(picked), photo: picked.photo_url });
  }
  if (mode === "pick") {
    pickedId.value = employeeId;
    await new Promise((resolve) => setTimeout(resolve, 220));
  }
  const target = { path: datePath(), query: { employee: String(employeeId) } };
  try {
    // Abgebrochene Navigation (Guard, gleiche Route): Liste wieder bedienbar machen.
    const failure = await (mode === "skip" ? router.replace(target) : router.push(target));
    if (failure) {
      navigating.value = false;
      pickedId.value = null;
    }
  } catch {
    navigating.value = false;
    pickedId.value = null;
  }
};

const goRandom = async () => {
  if (!employees.value.length) return;
  const pick = employees.value[Math.floor(Math.random() * employees.value.length)];
  if (pick) await goWithEmployee(pick.id, "random");
};

const loadAndMaybeSkip = async () => {
  if (!serviceIds.value.length) {
    errorMessage.value = t("bookingFlow.selectBarber.errorNoServices");
    loading.value = false;
    return;
  }

  if (employeeIdFromQuery.value) {
    await goWithEmployee(employeeIdFromQuery.value, "skip");
    return;
  }

  loading.value = true;
  errorMessage.value = "";
  try {
    const response = await api.getPublicEmployees(serviceIds.value);
    employees.value = response.employees || [];
    barberChoice.value = employees.value.length > 1;

    if (employees.value.length <= 1) {
      const only = employees.value[0];
      if (only) {
        await goWithEmployee(only.id, "skip");
        return;
      }
      // No eligible staff: still allow date step (backend will suggest / error)
      await router.replace({
        path: localePath(`/online-booking/date-${toCsv(serviceIds.value)}`),
      });
      return;
    }
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.selectBarber.errorLoad");
    employees.value = [];
  } finally {
    loading.value = false;
  }
};

onMounted(loadAndMaybeSkip);

useHead(() => ({
  title: t("bookingFlow.selectBarber.seoTitle"),
  htmlAttrs: {
    lang: toBcp47Locale(locale.value),
  },
  meta: [
    { name: "description", content: t("bookingFlow.selectBarber.seoDescription") },
    { property: "og:title", content: t("bookingFlow.selectBarber.seoTitle") },
    { property: "og:description", content: t("bookingFlow.selectBarber.seoDescription") },
  ],
}));
</script>


<style scoped>
.booking-row {
  transition: background-color 150ms ease;
}
.booking-row.is-selected {
  box-shadow: inset 2px 0 0 var(--color-gold-500);
}
</style>
