<template>
  <section class="booking-shell">
    <p v-if="errorMessage" class="mt-6 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
      {{ errorMessage }}
    </p>

    <div>
      <header class="pt-8 lg:pt-12">
        <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.selectDate.heading") }}</h1>
        <p class="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-neutral-400">
          <span v-if="duration">{{ duration }} {{ t("bookingFlow.common.minutes") }}</span>
          <span v-if="duration && selectedEmployee" aria-hidden="true">·</span>
          <span v-if="selectedEmployee">{{ t("bookingFlow.selectDate.withEmployee", { name: employeeDisplayName(selectedEmployee) }) }}</span>
          <NuxtLink v-if="canChangeBarber" :to="barberStepPath" class="ml-1 text-gold-500 hover:text-gold-400">
            {{ t("bookingFlow.selectDate.changeEmployee") }}
          </NuxtLink>
        </p>
      </header>

      <!-- Woche -->
      <div class="mt-8 flex items-center justify-between gap-3">
        <p class="text-[13px] font-medium text-neutral-400" aria-live="polite">{{ weekLabel }}</p>
        <div class="flex gap-1">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center border border-white/[0.1] text-neutral-300 hover:border-white/25 disabled:pointer-events-none disabled:opacity-30"
            :disabled="appointmentWeek <= 0 || loadingSlots"
            :aria-label="t('bookingFlow.selectDate.prevWeek')"
            @click="changeWeek(-1)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center border border-white/[0.1] text-neutral-300 hover:border-white/25 disabled:pointer-events-none disabled:opacity-30"
            :disabled="loadingSlots"
            :aria-label="t('bookingFlow.selectDate.nextWeek')"
            @click="changeWeek(1)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>

      <!-- Tage -->
      <div v-if="loadingSlots" class="mt-2.5 grid grid-cols-7 gap-1.5" aria-busy="true">
        <span class="sr-only">{{ t("bookingFlow.selectDate.loadingSlots") }}</span>
        <div v-for="n in 7" :key="n" class="h-16 animate-pulse bg-white/[0.04]" />
      </div>
      <div
        v-else-if="availability.length"
        class="mt-2.5 grid gap-1.5"
        :style="{ gridTemplateColumns: `repeat(${availability.length}, minmax(0, 1fr))` }"
        role="group"
        :aria-label="t('bookingFlow.selectDate.dayLabel')"
      >
        <button
          v-for="day in availability"
          :key="day.date"
          type="button"
          class="flex h-16 flex-col items-center justify-center gap-0.5 border transition-colors disabled:cursor-not-allowed disabled:border-transparent disabled:opacity-30"
          :class="
            selectedDay === day.date
              ? 'border-gold-500 bg-gold-600/[0.12] text-white'
              : 'border-white/[0.1] bg-white/[0.015] text-neutral-100 hover:border-white/25'
          "
          :disabled="!day.times.length"
          :aria-pressed="selectedDay === day.date"
          :aria-label="formatDateLong(day.date)"
          @click="selectDay(day.date)"
        >
          <span class="text-[11px]" :class="selectedDay === day.date ? 'text-gold-500' : 'text-neutral-500'">{{ formatWeekday(day.date) }}</span>
          <span class="text-base font-medium tabular-nums">{{ formatDayNumber(day.date) }}</span>
        </button>
      </div>

      <!-- Zeiten -->
      <template v-if="!loadingSlots">
        <div v-if="selectedDayTimes.length" class="mt-8">
          <h2 class="text-[15px] font-medium text-white">{{ formatDateLong(selectedDay) }}</h2>

          <div v-for="part in dayParts" :key="part.key" class="mt-5">
            <h3 class="mb-2 text-[13px] font-medium text-neutral-400">{{ part.label }}</h3>
            <div class="grid grid-cols-4 gap-2 sm:grid-cols-5">
              <button
                v-for="slot in part.times"
                :key="slot.value"
                type="button"
                class="flex h-[52px] flex-col items-center justify-center border text-[15px] tabular-nums transition-colors"
                :class="
                  isSelected(selectedDay, slot.value)
                    ? 'border-gold-500 bg-gold-600 text-white'
                    : slot.fee
                      ? 'border-gold-500/30 bg-gold-600/[0.05] text-neutral-100 hover:border-gold-500/60'
                      : 'border-white/[0.1] bg-white/[0.015] text-neutral-100 hover:border-white/25'
                "
                :aria-pressed="isSelected(selectedDay, slot.value)"
                :aria-label="slotLabel(slot)"
                @click="selectSlot(selectedDay, slot.value)"
              >
                <span class="leading-none">{{ normalizeTime(slot.value) }}</span>
                <span
                  v-if="slot.fee"
                  class="mt-1 text-[11px] leading-none font-medium"
                  :class="isSelected(selectedDay, slot.value) ? 'text-white/85' : 'text-gold-500'"
                >+{{ slot.fee.price }}</span>
              </button>
            </div>
          </div>
        </div>

        <div v-else-if="!hasSlots" class="mt-8 border border-white/[0.1] px-5 py-8 text-center">
          <p class="text-[15px] font-medium text-white">{{ t("bookingFlow.selectDate.noSlotsTitle") }}</p>
          <p class="mt-1 text-sm text-neutral-400">{{ t("bookingFlow.selectDate.noSlots") }}</p>
          <button
            type="button"
            class="mt-5 inline-flex h-10 items-center justify-center border border-white/15 px-4 text-sm text-neutral-100 hover:border-white/30"
            @click="changeWeek(1)"
          >
            {{ t("bookingFlow.selectDate.nextWeekSuggestion") }}
          </button>
        </div>
      </template>

      <BookingBar
        :summary="barSummary"
        :total="summary.state.value.services.length ? summary.total.value : null"
        :cta="t('bookingFlow.selectService.nextCta')"
        :disabled="!selectedDate || !selectedTime"
        :loading="checkoutLoading"
        @next="goCustomerStep"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { AvailabilityResponse, AvailabilityDay, StaffEmployee } from "~/types/booking";
import { isApiError, parseCsvNumbers, toCsv } from "~/utils/api";

definePageMeta({ layout: "booking", bookingStep: 3, pageTransition: { name: "booking-step", mode: "out-in" } });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const api = useBookingApi();
const route = useRoute();
const router = useRouter();
const summary = useBookingSummary();
const timeFees = useTimeFees();
const { vibrate } = useHaptics();

const serviceIds = computed(() => parseCsvNumbers(String(route.params.service || "")));
const appointmentWeek = ref(0);
const availability = ref<AvailabilityDay[]>([]);
const cart = ref<NonNullable<AvailabilityResponse["cart"]>>([]);
const employees = ref<StaffEmployee[]>([]);
const selectedEmployeeId = ref<number | null>(null);
const selectedDay = ref("");
const selectedDate = ref("");
const selectedTime = ref("");
const errorMessage = ref("");
const loadingSlots = ref(true);
const checkoutLoading = ref(false);

const numberLocale = computed(() => toBcp47Locale(locale.value));

const selectedEmployee = computed(() => employees.value.find((e) => e.id === selectedEmployeeId.value) ?? null);
const { setBack, teamEmployee, barberChoice } = useBookingShell();
/** Buchung über den Link eines Stylisten: Barber steht fest, Zurück führt zu seinen Leistungen. */
const teamLink = computed(() => teamEmployee.value != null && teamEmployee.value === Number(route.query.employee));
/** Auch bevor die Verfügbarkeit geladen ist: wer eben gewählt hat, kommt zur Stylist-Wahl zurück. */
const canChangeBarber = computed(() => !teamLink.value && (barberChoice.value || employees.value.length > 1));
const barberStepPath = computed(() => localePath(`/online-booking/barber-${route.params.service}`));

/** Zurück zur Barber-Wahl, wenn es eine gibt – sonst zur Leistungswahl (mit Vorauswahl). */
const backPath = computed(() => {
  const services = toCsv(serviceIds.value);
  if (teamLink.value) {
    return { path: localePath("/online-booking/services"), query: { employee: String(teamEmployee.value), services } };
  }
  return canChangeBarber.value ? barberStepPath.value : { path: localePath("/online-booking"), query: { services } };
});
watchEffect(() => setBack(backPath.value));

/** Dauer für die Aufpreis-Regel (Late Booker zählt auch bei Überschneidung). */
const duration = computed(
  () => cart.value.reduce((sum, item) => sum + (Number(item.step) || 0), 0) || summary.minutes.value,
);

const normalizeTime = (time: string) => (time.length >= 5 ? time.slice(0, 5) : time);
const feeFor = (time: string) => timeFeeFor(timeFees.rules.value, normalizeTime(time), duration.value);

const hasSlots = computed(() => availability.value.some((day) => day.times.length > 0));
const selectedDayTimes = computed(() => availability.value.find((day) => day.date === selectedDay.value)?.times ?? []);

type Slot = { value: string; fee: ReturnType<typeof feeFor> };

/** Zeiten des Tages nach Vormittag / Nachmittag / Abend, jeweils mit Aufpreis. */
const dayParts = computed(() => {
  const parts = [
    { key: "morning", label: t("bookingFlow.selectDate.morning"), times: [] as Slot[] },
    { key: "afternoon", label: t("bookingFlow.selectDate.afternoon"), times: [] as Slot[] },
    { key: "evening", label: t("bookingFlow.selectDate.evening"), times: [] as Slot[] },
  ];
  for (const value of selectedDayTimes.value) {
    const hour = Number(value.slice(0, 2));
    parts[hour < 12 ? 0 : hour < 17 ? 1 : 2]!.times.push({ value, fee: feeFor(value) });
  }
  return parts.filter((part) => part.times.length);
});

const toDate = (value: string) => new Date(`${value}T00:00:00`);
const formatPrice = (price: number) =>
  new Intl.NumberFormat(numberLocale.value, { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(price);
const formatWeekday = (value: string) =>
  toDate(value).toLocaleDateString(numberLocale.value, { weekday: "short" }).replace(".", "");
const formatDayNumber = (value: string) => toDate(value).getDate();
const formatDateLong = (value: string) =>
  toDate(value).toLocaleDateString(numberLocale.value, { weekday: "long", day: "numeric", month: "long" });
const formatDateShort = (value: string) =>
  toDate(value).toLocaleDateString(numberLocale.value, { weekday: "short", day: "numeric", month: "short" });

const slotLabel = (slot: Slot) =>
  slot.fee
    ? `${normalizeTime(slot.value)}, ${t(`bookingFlow.fees.${slot.fee.key}`)} +${formatPrice(slot.fee.price)}`
    : normalizeTime(slot.value);

const weekLabel = computed(() => {
  const first = availability.value[0]?.date;
  const last = availability.value[availability.value.length - 1]?.date;
  if (!first || !last) return "";
  return new Intl.DateTimeFormat(numberLocale.value, { day: "numeric", month: "long" }).formatRange(toDate(first), toDate(last));
});

const barSummary = computed(() =>
  selectedDate.value && selectedTime.value
    ? `${formatDateShort(selectedDate.value)} · ${normalizeTime(selectedTime.value)}`
    : t("bookingFlow.selectDate.pickTime"),
);

const isSelected = (date: string, time: string) =>
  selectedDate.value === date && normalizeTime(selectedTime.value) === normalizeTime(time);

const employeeDisplayName = (employee: StaffEmployee) => employee.staff_name || employee.display_name || employee.name || "";

const applyEmployeesFromAvailability = (response: AvailabilityResponse) => {
  const list = response.employees || [];
  employees.value = list;
  const stillValid = selectedEmployeeId.value != null && list.some((e) => e.id === selectedEmployeeId.value);
  if (!stillValid) {
    // Fallback wenn kein Barber-Schritt (z. B. Direktlink): Vorschlag vom Backend
    selectedEmployeeId.value = response.employee_id ?? response.suggested_employee_id ?? list[0]?.id ?? null;
  }
};

/** Gewählten Tag behalten, wenn er in der Woche liegt – sonst den ersten Tag mit freien Zeiten. */
const pickDefaultDay = () => {
  if (availability.value.some((day) => day.date === selectedDay.value && day.times.length)) return;
  selectedDay.value = availability.value.find((day) => day.times.length)?.date ?? "";
};

/** Übersicht ergänzen, falls die Seite direkt geöffnet wurde (Leistungen aus dem Warenkorb). */
const syncSummary = () => {
  const summaryKeys = summary.state.value.services.map((service) => service.key).sort().join();
  const pageKeys = serviceIds.value.map(String).sort().join();
  // Direkt geöffnet oder andere Leistungen als in der Übersicht: aus dem Warenkorb übernehmen.
  if (summaryKeys !== pageKeys && cart.value.length) {
    summary.setServices(
      cart.value.map((item, index) => ({
        key: String(serviceIds.value[index] ?? `cart-${index}`),
        name: item.name,
        price: Number(item.price) || 0,
        minutes: Number(item.step) || 0,
      })),
    );
  }
  const employee = selectedEmployee.value;
  if (employee) {
    summary.setEmployee({ id: employee.id, name: employeeDisplayName(employee), photo: employee.photo_url });
  }
};

const loadAvailability = async () => {
  if (!serviceIds.value.length) {
    errorMessage.value = t("bookingFlow.selectDate.errorNoServiceIds");
    loadingSlots.value = false;
    return;
  }
  errorMessage.value = "";
  loadingSlots.value = true;
  try {
    const response = await api.getAvailability(serviceIds.value, appointmentWeek.value, selectedEmployeeId.value);
    availability.value = response.dates || [];
    if (response.cart?.length) cart.value = response.cart;
    applyEmployeesFromAvailability(response);
    pickDefaultDay();
    syncSummary();
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.selectDate.errorLoadSlots");
    availability.value = [];
    employees.value = [];
  } finally {
    loadingSlots.value = false;
  }
};

const selectDay = (date: string) => {
  if (selectedDay.value !== date) vibrate("tap");
  selectedDay.value = date;
};

const changeWeek = (delta: number) => {
  appointmentWeek.value = Math.max(0, appointmentWeek.value + delta);
};

const selectSlot = async (date: string, time: string) => {
  vibrate("tap");
  errorMessage.value = "";
  selectedDate.value = date;
  selectedTime.value = time;
  // Aufpreis sofort zeigen, die Preisberechnung des Servers bestätigt ihn gleich danach.
  const fee = feeFor(time);
  summary.setSlot(
    date,
    normalizeTime(time),
    fee ? { ...fee, label: t(`bookingFlow.fees.${fee.key}`) } : null,
    appointmentWeek.value,
  );
  checkoutLoading.value = true;
  try {
    const response = await api.getCheckout(serviceIds.value, date, time, { employeeId: selectedEmployeeId.value });
    // Nur übernehmen, wenn in der Zwischenzeit kein anderer Slot gewählt wurde.
    if (!isSelected(date, time)) return;
    const items = response.items ?? [];
    summary.applyCheckout(items, response.total ?? items.reduce((sum, item) => sum + (item.price || 0), 0), response.discount ?? 0);
  } catch (error) {
    if (!isSelected(date, time)) return;
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.selectDate.errorCheckout");
  } finally {
    if (isSelected(date, time)) checkoutLoading.value = false;
  }
};

const goCustomerStep = async () => {
  if (!selectedDate.value || !selectedTime.value) return;
  const query = selectedEmployeeId.value ? { employee: String(selectedEmployeeId.value) } : {};
  await router.push({
    path: localePath(`/online-booking/booking-${route.params.service}_${selectedDate.value}_${normalizeTime(selectedTime.value)}`),
    query,
  });
};

/**
 * Zurück aus den Angaben: gewählte Zeit wieder markieren – aber nur, wenn sie noch frei ist
 * (anderer Barber, inzwischen vergeben). Sonst verwerfen, damit kein alter Preis stehen bleibt.
 */
const restoreSlot = () => {
  const { date, time } = summary.state.value;
  if (!date || !time) return;
  const day = availability.value.find((entry) => entry.date === date);
  if (!day?.times.some((value) => normalizeTime(value) === time)) {
    summary.clearSlot();
    return;
  }
  selectedDay.value = date;
  selectedDate.value = date;
  selectedTime.value = time;
};

/** Wochenwechsel lädt neu – erst nach dem ersten Laden, sonst doppelt. */
const initialLoadDone = ref(false);
watch(appointmentWeek, () => {
  if (initialLoadDone.value) loadAvailability();
});

onMounted(async () => {
  const queryEmployee = Number(route.query.employee);
  if (Number.isFinite(queryEmployee) && queryEmployee > 0) selectedEmployeeId.value = queryEmployee;
  // Woche der zuvor gewählten Zeit zeigen
  const previous = summary.state.value;
  if (previous.date && (!previous.employee || previous.employee.id === selectedEmployeeId.value)) {
    appointmentWeek.value = previous.week;
  }
  await Promise.all([timeFees.load(), loadAvailability()]);
  restoreSlot();
  initialLoadDone.value = true;
});

useHead(() => ({
  title: t("bookingFlow.selectDate.seoTitle"),
  htmlAttrs: { lang: toBcp47Locale(locale.value) },
  meta: [
    { name: "description", content: t("bookingFlow.selectDate.seoDescription") },
    { property: "og:title", content: t("bookingFlow.selectDate.seoTitle") },
    { property: "og:description", content: t("bookingFlow.selectDate.seoDescription") },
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
