<template>
  <section class="booking-shell pt-10 pb-14 lg:pt-16" aria-live="polite">
    <!-- Zahlung wird geprüft (Rückkehr von Stripe, Webhook evtl. noch unterwegs) -->
    <template v-if="view === 'checking'">
      <span class="flex h-10 w-10 items-center justify-center border border-white/15" aria-hidden="true">
        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
      </span>
      <h1 class="mt-5 text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.deposit.checkingHeading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">{{ t("bookingFlow.deposit.checkingText") }}</p>
    </template>

    <!-- Reserviert, aber (noch) nicht bezahlt -->
    <template v-else-if="view === 'open' && deposit">
      <h1 class="text-[22px] font-semibold tracking-tight text-white">
        {{ cancelledAtStripe ? t("bookingFlow.deposit.openHeadingCancelled") : t("bookingFlow.deposit.openHeading") }}
      </h1>
      <p class="mt-1 text-sm text-neutral-400">
        {{ t("bookingFlow.deposit.openText", { amount: formatPrice(deposit.amount), time: holdUntil }) }}
      </p>

      <article class="mt-8 border border-white/[0.1] bg-white/[0.015]">
        <dl class="divide-y divide-white/[0.08] px-5 text-sm">
          <div class="flex items-baseline justify-between gap-4 py-3">
            <dt class="text-neutral-500">{{ t("bookingFlow.success.labelDate") }}</dt>
            <dd class="text-right text-neutral-100">{{ displayDate }}</dd>
          </div>
          <div class="flex items-baseline justify-between gap-4 py-3">
            <dt class="text-neutral-500">{{ t("bookingFlow.success.labelTime") }}</dt>
            <dd class="text-right tabular-nums text-neutral-100">{{ deposit.appointment.time }}</dd>
          </div>
          <div v-if="deposit.appointment.services.length" class="flex items-baseline justify-between gap-4 py-3">
            <dt class="text-neutral-500">{{ t("bookingFlow.cancellation.labelServices") }}</dt>
            <dd class="text-right text-neutral-100">{{ deposit.appointment.services.join(", ") }}</dd>
          </div>
          <div class="flex items-baseline justify-between gap-4 py-3">
            <dt class="text-neutral-500">{{ t("bookingFlow.deposit.title") }}</dt>
            <dd class="text-right font-medium tabular-nums text-white">{{ formatPrice(deposit.amount) }}</dd>
          </div>
        </dl>
      </article>

      <p v-if="actionError" class="mt-4 border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-100">{{ actionError }}</p>

      <div class="mt-6 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          class="inline-flex h-12 items-center justify-center bg-gold-600 px-5 text-[15px] font-medium text-white hover:bg-gold-500 disabled:opacity-60"
          :disabled="busy"
          @click="payNow"
        >
          {{ busy === "pay" ? t("bookingFlow.deposit.redirecting") : t("bookingFlow.deposit.payNow", { amount: formatPrice(deposit.amount) }) }}
        </button>
        <button
          type="button"
          class="inline-flex h-12 items-center justify-center border border-white/15 px-5 text-[15px] text-neutral-100 hover:border-white/30 disabled:opacity-60"
          :disabled="busy"
          @click="release"
        >
          {{ busy === "release" ? t("bookingFlow.deposit.releasing") : t("bookingFlow.deposit.release") }}
        </button>
      </div>
      <button
        v-if="!cancelledAtStripe"
        type="button"
        class="mt-4 text-sm text-neutral-400 underline underline-offset-4 hover:text-white"
        :disabled="busy"
        @click="startChecking"
      >
        {{ t("bookingFlow.deposit.checkAgain") }}
      </button>
    </template>

    <!-- Nicht bezahlt, Termin freigegeben -->
    <template v-else-if="view === 'expired'">
      <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.deposit.expiredHeading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">{{ released ? t("bookingFlow.deposit.releasedText") : t("bookingFlow.deposit.expiredText") }}</p>
      <NuxtLink
        :to="localePath('/online-booking')"
        class="mt-8 inline-flex h-12 items-center justify-center bg-gold-600 px-5 text-[15px] font-medium text-white hover:bg-gold-500"
      >
        {{ t("bookingFlow.deposit.bookAgain") }}
      </NuxtLink>
    </template>

    <!-- Link ungültig / Server nicht erreichbar -->
    <template v-else>
      <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.deposit.errorHeading") }}</h1>
      <p class="mt-1 text-sm text-neutral-400">{{ loadError || t("bookingFlow.deposit.errorText") }}</p>
      <button
        v-if="token"
        type="button"
        class="mt-8 inline-flex h-12 items-center justify-center border border-white/15 px-5 text-[15px] text-neutral-100 hover:border-white/30"
        @click="startChecking"
      >
        {{ t("bookingFlow.deposit.checkAgain") }}
      </button>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { DepositState } from "~/types/booking";
import { isApiError } from "~/utils/api";

definePageMeta({ layout: "booking", bookingStep: 5, pageTransition: { name: "booking-step", mode: "out-in" } });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const route = useRoute();
const router = useRouter();
const api = useBookingApi();
useBookingShell().setBack(null);

const token = computed(() => String(route.query.token || ""));
/** Kund:in hat bei Stripe auf "Zurück" geklickt. */
const cancelledAtStripe = computed(() => route.query.cancelled === "1");

const view = ref<"checking" | "open" | "expired" | "error">("checking");
const deposit = ref<DepositState | null>(null);
const busy = ref<"pay" | "release" | null>(null);
const actionError = ref("");
const loadError = ref("");
const released = ref(false);

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), { style: "currency", currency: "CHF", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(price);

const displayDate = computed(() => {
  const value = deposit.value?.appointment.date;
  if (!value) return "—";
  return new Intl.DateTimeFormat(toBcp47Locale(locale.value), { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(`${value}T00:00:00`),
  );
});

const holdUntil = computed(() => {
  const value = deposit.value?.expires_at;
  if (!value) return "";
  return new Intl.DateTimeFormat(toBcp47Locale(locale.value), { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
});

/** Bestätigungsseite liest die Buchung aus localStorage – Anzahlung ergänzen bzw. Buchung neu aufbauen. */
const goToSuccess = async (state: DepositState) => {
  let stored: Record<string, unknown> = {};
  try {
    stored = JSON.parse(localStorage.getItem("booking") || "{}") ?? {};
  } catch {
    stored = {};
  }
  const sameBooking = Number(stored.id) === state.appointment.id;
  const booking = sameBooking
    ? stored
    : {
        id: state.appointment.id,
        date: state.appointment.date,
        time: state.appointment.time,
        employee: state.appointment.employee,
        summary: { services: state.appointment.services, minutes: state.appointment.minutes, total: state.total },
      };
  localStorage.setItem("booking", JSON.stringify({ ...booking, deposit_paid: state.amount }));
  await router.replace(localePath("/online-booking/success"));
};

const apply = async (state: DepositState) => {
  deposit.value = state;
  if (state.status === "paid") {
    await goToSuccess(state);
    return true;
  }
  if (state.status === "pending" && !state.appointment.cancelled) {
    view.value = "open";
    return false;
  }
  view.value = "expired";
  return true;
};

let pollTimer: ReturnType<typeof setTimeout> | null = null;
const stopPolling = () => {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
};

/**
 * Nach erfolgreicher Zahlung meldet Stripe sich manchmal erst ein paar Sekunden später –
 * deshalb kurz nachfragen, bevor "nicht bezahlt" angezeigt wird.
 */
const startChecking = async () => {
  if (!token.value) {
    view.value = "error";
    return;
  }
  stopPolling();
  actionError.value = "";
  loadError.value = "";
  view.value = "checking";
  const attempts = cancelledAtStripe.value ? 1 : 8;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const done = await apply(await api.getDeposit(token.value));
      if (done || attempt === attempts - 1) return;
      view.value = "checking";
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        view.value = "error";
        return;
      }
      if (attempt === attempts - 1) {
        loadError.value = isApiError(error) ? error.message : "";
        view.value = "error";
        return;
      }
    }
    await new Promise<void>((resolve) => {
      pollTimer = setTimeout(resolve, 2500);
    });
  }
};

const payNow = async () => {
  busy.value = "pay";
  actionError.value = "";
  try {
    const { checkout_url: url } = await api.resumeDeposit(token.value);
    window.location.assign(url);
  } catch (error) {
    busy.value = null;
    if (isApiError(error) && error.status === 409) {
      const state = error.payload as DepositState | null;
      if (state?.status) await apply(state);
      else view.value = "expired";
      return;
    }
    actionError.value = isApiError(error) ? error.message : t("bookingFlow.deposit.errorText");
  }
};

const release = async () => {
  busy.value = "release";
  actionError.value = "";
  try {
    const state = await api.releaseDeposit(token.value);
    released.value = state.status === "expired";
    await apply(state);
  } catch (error) {
    actionError.value = isApiError(error) ? error.message : t("bookingFlow.deposit.errorText");
  } finally {
    busy.value = null;
  }
};

onMounted(startChecking);
onBeforeUnmount(stopPolling);

useHead(() => ({
  title: t("bookingFlow.deposit.seoTitle"),
  meta: [{ name: "robots", content: "noindex" }],
}));
</script>
