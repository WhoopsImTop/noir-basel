<template>
  <section class="booking-shell pt-10 pb-14 lg:pt-16">
    <header>
      <span class="booking-done flex h-10 w-10 items-center justify-center bg-gold-600 text-white" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <h1 class="mt-5 text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.success.heading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">
        {{ firstName ? t("bookingFlow.success.thanks", { name: firstName }) : t("bookingFlow.success.intro") }}
        <template v-if="email"> {{ t("bookingFlow.success.emailSent", { email }) }}</template>
      </p>
    </header>

    <!-- Beleg -->
    <article v-if="booking" class="mt-8 border border-white/[0.1] bg-white/[0.015]" :aria-label="t('bookingFlow.success.ticketLabel')">
      <dl class="divide-y divide-white/[0.08] px-5 text-sm">
        <div class="flex items-baseline justify-between gap-4 py-3">
          <dt class="text-neutral-500">{{ t("bookingFlow.success.labelDate") }}</dt>
          <dd class="text-right text-neutral-100">{{ displayDate }}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-4 py-3">
          <dt class="text-neutral-500">{{ t("bookingFlow.success.labelTime") }}</dt>
          <dd class="text-right tabular-nums text-neutral-100">{{ displayTime }}<template v-if="minutes"> · {{ minutes }} {{ t("bookingFlow.common.minutes") }}</template></dd>
        </div>
        <div v-if="displayEmployee" class="flex items-center justify-between gap-4 py-3">
          <dt class="text-neutral-500">{{ t("bookingFlow.steps.barber") }}</dt>
          <dd class="flex items-center gap-2.5 text-neutral-100">
            <img v-if="employeePhoto" :src="employeePhoto" alt="" class="h-6 w-6 object-cover object-top" />
            {{ displayEmployee }}
          </dd>
        </div>
        <div class="flex items-baseline justify-between gap-4 py-3">
          <dt class="text-neutral-500">{{ t("bookingFlow.success.labelLocation") }}</dt>
          <dd class="text-right text-neutral-100">{{ t("pages.legalFooter.addressLine2") }}, {{ t("pages.legalFooter.addressLine3") }}</dd>
        </div>
      </dl>

      <div v-if="lines.length || total != null" class="border-t border-white/[0.1] px-5 py-4 text-sm">
        <ul class="space-y-2">
          <li
            v-for="(line, index) in lines"
            :key="index"
            class="flex items-baseline justify-between gap-4"
            :class="line.type === 'time_fee' ? 'text-gold-500' : line.price < 0 ? 'text-green-300' : 'text-neutral-300'"
          >
            <span class="min-w-0">{{ line.name }}</span>
            <span class="shrink-0 tabular-nums">{{ line.type === "time_fee" ? "+" : "" }}{{ formatPrice(line.price) }}</span>
          </li>
        </ul>
        <p v-if="total != null" class="mt-3 flex items-baseline justify-between gap-4 border-t border-white/[0.08] pt-3">
          <span class="font-medium text-white">{{ t("bookingFlow.customer.checkoutTotal") }}</span>
          <span class="text-lg font-semibold tabular-nums text-white">{{ formatPrice(total) }}</span>
        </p>
        <template v-if="depositPaid">
          <p class="mt-3 flex items-baseline justify-between gap-4 text-green-300">
            <span>{{ t("bookingFlow.deposit.paidLine") }}</span>
            <span class="shrink-0 tabular-nums">−{{ formatPrice(depositPaid) }}</span>
          </p>
          <p v-if="total != null" class="mt-1 flex items-baseline justify-between gap-4 text-neutral-200">
            <span>{{ t("bookingFlow.deposit.restLine") }}</span>
            <span class="shrink-0 tabular-nums">{{ formatPrice(Math.max(0, total - depositPaid)) }}</span>
          </p>
        </template>
        <p v-else class="mt-1 text-xs text-neutral-500">{{ t("bookingFlow.common.cashPaymentOnly") }}</p>
      </div>
    </article>

    <div v-if="booking" class="mt-6 grid gap-2 sm:grid-cols-2">
      <a
        :href="calendarHref"
        download="noir-basel-termin.ics"
        class="inline-flex h-12 items-center justify-center gap-2.5 bg-gold-600 px-5 text-[15px] font-medium text-white hover:bg-gold-500"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" /><path d="M3.5 10h17M8 3v4M16 3v4M12 13.5v4M10 15.5h4" /></svg>
        {{ t("bookingFlow.success.addToCalendar") }}
      </a>
      <a
        :href="mapsHref"
        target="_blank"
        rel="noopener"
        class="inline-flex h-12 items-center justify-center gap-2.5 border border-white/15 px-5 text-[15px] text-neutral-100 hover:border-white/30"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
        {{ t("bookingFlow.success.route") }}
      </a>
    </div>

    <p v-if="booking" class="mt-5 text-xs text-neutral-500">{{ t("bookingFlow.success.addressNotice") }}</p>

    <NuxtLink :to="localePath('/')" class="mt-8 inline-flex text-sm text-neutral-400 hover:text-white">
      {{ t("bookingFlow.success.homeCta") }}
    </NuxtLink>
  </section>
</template>

<script setup lang="ts">
import type { Appointment } from "~/types/booking";

definePageMeta({ layout: "booking", bookingStep: 5, pageTransition: { name: "booking-step", mode: "out-in" } });

/** Was die Angaben-Seite zusätzlich mitgibt (siehe `summary` beim Speichern). */
type SuccessBooking = Appointment & {
  /** Online bezahlte Anzahlung (von der Zahlungsseite gesetzt). */
  deposit_paid?: number;
  summary?: {
    firstName?: string;
    services?: string[];
    minutes?: number;
    total?: number;
    items?: Array<{ name: string; price: number; type?: string }>;
  };
};

const { t, locale } = useI18n();
const localePath = useLocalePath();
useBookingShell().setBack(null);
const { vibrate } = useHaptics();
const bookingSummary = useBookingSummary();

const booking = ref<SuccessBooking | null>(null);

const firstName = computed(
  () => booking.value?.summary?.firstName || (booking.value?.name || booking.value?.customer?.name || "").split(" ")[0] || "",
);
const email = computed(() => booking.value?.email || booking.value?.customer?.email || "");
const services = computed(() => booking.value?.summary?.services ?? booking.value?.services?.map((service) => service.name) ?? []);
const minutes = computed(() => booking.value?.summary?.minutes || 0);
const total = computed(() => booking.value?.summary?.total ?? null);
const depositPaid = computed(() => Number(booking.value?.deposit_paid) || 0);
/** Positionen wie im Checkout: Leistungen, Aufpreis, Rabatt. */
const lines = computed(() => booking.value?.summary?.items ?? []);

const displayDate = computed(() => {
  const value = booking.value?.date;
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(toBcp47Locale(locale.value), { weekday: "long", day: "numeric", month: "long" }).format(parsed);
});
const displayTime = computed(() => String(booking.value?.time || "—").slice(0, 5));
const displayEmployee = computed(() => {
  const employee = booking.value?.employee;
  if (!employee) return "";
  return employee.staff_name || employee.display_name || employee.name || "";
});
const employeePhoto = computed(() => booking.value?.employee?.photo_url || "");

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(price);

const address = computed(
  () => `${t("bookingFlow.success.locationName")}, ${t("pages.legalFooter.addressLine2")}, ${t("pages.legalFooter.addressLine3")}`,
);

const mapsHref = computed(
  () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.value)}`,
);

/**
 * Kalendereintrag (.ics) in Basler Zeit (Europe/Zurich), damit der Termin auch auf Geräten
 * in anderen Zeitzonen richtig steht. Dauer aus den Leistungen, sonst eine Stunde.
 */
const calendarHref = computed(() => {
  const value = booking.value;
  if (!value?.date || !value.time) return "#";
  const [year, month, day] = String(value.date).split("-").map(Number);
  const [hour, minute] = String(value.time).slice(0, 5).split(":").map(Number);
  if (!year || !month || !day || hour == null || minute == null || Number.isNaN(hour) || Number.isNaN(minute)) return "#";
  // Wanduhr-Rechnung in UTC-Feldern: unabhängig von der Zeitzone des Geräts
  const start = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const end = new Date(start.getTime() + (minutes.value || 60) * 60000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`;
  const escape = (text: string) => text.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const title = services.value.length ? `NOIR BASEL · ${services.value.join(" + ")}` : "NOIR BASEL";
  const description = displayEmployee.value ? t("bookingFlow.welcomeBack.withEmployee", { name: displayEmployee.value }) : "";
  const now = new Date();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NOIR BASEL//Online-Buchung//DE",
    "CALSCALE:GREGORIAN",
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Zurich",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:noir-${value.id ?? stamp(start)}@noir-basel`,
    `DTSTAMP:${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`,
    `DTSTART;TZID=Europe/Zurich:${stamp(start)}`,
    `DTEND;TZID=Europe/Zurich:${stamp(end)}`,
    `SUMMARY:${escape(title)}`,
    `LOCATION:${escape(address.value)}`,
    description ? `DESCRIPTION:${escape(description)}` : "",
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
});

onMounted(() => {
  bookingSummary.reset();
  const raw = localStorage.getItem("booking");
  if (raw) {
    try {
      booking.value = JSON.parse(raw);
      vibrate("success");
    } catch {
      booking.value = null;
    }
  }
});

onBeforeUnmount(() => {
  localStorage.removeItem("booking");
});

useHead(() => ({
  title: t("bookingFlow.success.seoTitle"),
  htmlAttrs: {
    lang: toBcp47Locale(locale.value),
  },
  meta: [
    { name: "description", content: t("bookingFlow.success.seoDescription") },
    { property: "og:title", content: t("bookingFlow.success.seoTitle") },
    { property: "og:description", content: t("bookingFlow.success.seoDescription") },
  ],
}));
</script>

<style scoped>
.booking-done {
  animation: done-pop 360ms cubic-bezier(0.2, 0.8, 0.2, 1) 60ms backwards;
}

@keyframes done-pop {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}

@media (prefers-reduced-motion: reduce) {
  .booking-done {
    animation: none;
  }
}
</style>
