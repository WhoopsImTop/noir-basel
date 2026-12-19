<template>
  <section class="booking-shell pb-4">
    <p v-if="errorMessage" class="mt-6 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
      {{ errorMessage }}
    </p>

    <form @submit.prevent="submitBooking">
      <header class="pt-8 lg:pt-12">
        <h1 class="text-[22px] font-semibold tracking-tight text-white">{{ t("bookingFlow.customer.title") }}</h1>
        <p class="mt-1 text-sm text-neutral-400">
          {{ t("bookingFlow.customer.appointmentLine", { date: formattedDate, time: shortTime }) }}
        </p>
      </header>

      <!-- Kontakt -->
      <div v-if="returning && !editingDetails" class="mt-8 border border-white/[0.1] bg-white/[0.015]">
        <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span class="text-sm font-medium text-neutral-100">{{ t("bookingFlow.customer.returningTitle") }}</span>
          <button
            type="button"
            class="text-xs text-neutral-400 underline underline-offset-4 hover:text-neutral-100"
            @click="editingDetails = true"
          >
            {{ t("bookingFlow.customer.returningEdit") }}
          </button>
        </div>
        <dl class="divide-y divide-white/10 px-4 text-sm">
          <div class="grid grid-cols-[76px_minmax(0,1fr)] gap-3 py-2.5">
            <dt class="text-neutral-500">{{ t("bookingFlow.customer.nameLabel") }}</dt>
            <dd class="text-neutral-100">{{ form.firstName }} {{ form.lastName }}</dd>
          </div>
          <div class="grid grid-cols-[76px_minmax(0,1fr)] gap-3 py-2.5">
            <dt class="text-neutral-500">{{ t("bookingFlow.customer.emailLabel") }}</dt>
            <dd class="break-all text-neutral-100">{{ form.email }}</dd>
          </div>
          <div class="grid grid-cols-[76px_minmax(0,1fr)] gap-3 py-2.5">
            <dt class="text-neutral-500">{{ t("bookingFlow.customer.phoneLabel") }}</dt>
            <dd class="tabular-nums text-neutral-100">{{ displayPhone }}</dd>
          </div>
        </dl>
        <p class="flex items-center gap-2 border-t border-white/10 px-4 py-2.5 text-xs text-neutral-500">
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2.5" y="6" width="9" height="6" rx="1" /><path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" /></svg>
          {{ t("bookingFlow.customer.returningHint") }}
        </p>
      </div>

      <div v-else class="mt-8 grid grid-cols-2 gap-x-3 gap-y-4">
        <label for="booking-first-name" class="col-span-1">
          <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.firstName") }}</span>
          <input
            id="booking-first-name"
            v-model.trim="form.firstName"
            type="text"
            name="given-name"
            autocomplete="given-name"
            class="booking-field"
            required
          />
        </label>
        <label for="booking-last-name" class="col-span-1">
          <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.lastName") }}</span>
          <input
            id="booking-last-name"
            v-model.trim="form.lastName"
            type="text"
            name="family-name"
            autocomplete="family-name"
            class="booking-field"
            required
          />
        </label>
        <label for="booking-email" class="col-span-2">
          <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.email") }}</span>
          <input
            id="booking-email"
            v-model.trim="form.email"
            type="email"
            name="email"
            autocomplete="email"
            inputmode="email"
            class="booking-field"
            :aria-invalid="emailTouched && form.email && !isEmailValid(form.email) ? 'true' : undefined"
            required
            @blur="emailTouched = true"
          />
          <span v-if="emailTouched && form.email && !isEmailValid(form.email)" class="mt-1.5 block text-xs text-red-300">
            {{ t("bookingFlow.customer.emailInvalidHint") }}
          </span>
        </label>
        <div class="col-span-2">
          <label for="booking-phone" class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.phone") }}</label>
          <div class="grid grid-cols-[96px_minmax(0,1fr)] gap-2">
            <select v-model="form.countryCode" class="booking-field" :aria-label="t('bookingFlow.customer.countryCodeLabel')">
              <option value="+41">+41 CH</option>
              <option value="+49">+49 DE</option>
              <option value="+33">+33 FR</option>
              <option value="+39">+39 IT</option>
              <option value="+43">+43 AT</option>
            </select>
            <input
              id="booking-phone"
              v-model.trim="form.phone"
              type="tel"
              name="phone"
              autocomplete="tel-national"
              inputmode="tel"
              placeholder="79 123 45 67"
              class="booking-field"
              :aria-invalid="phoneTouched && form.phone && !normalizedPhonePreview ? 'true' : undefined"
              required
              @blur="phoneTouched = true"
            />
          </div>
          <span v-if="phoneTouched && form.phone && !normalizedPhonePreview" class="mt-1.5 block text-xs text-red-300">
            {{ t("bookingFlow.customer.phoneInvalidHint") }}
          </span>
        </div>
      </div>

      <details class="group mt-4 border-y border-white/10">
        <summary class="flex cursor-pointer list-none items-center justify-between py-3 text-sm text-neutral-300 hover:text-neutral-100 [&::-webkit-details-marker]:hidden">
          {{ t("bookingFlow.customer.moreDetails") }}
          <svg class="text-neutral-500 transition-transform group-open:rotate-180" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </summary>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4 pb-4">
          <label for="booking-birthday" class="col-span-1">
            <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.birthday") }}</span>
            <input id="booking-birthday" v-model.trim="form.birthday" type="date" class="booking-field" />
          </label>
          <label for="booking-instagram" class="col-span-1">
            <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.instagram") }}</span>
            <input id="booking-instagram" v-model.trim="form.instagram" type="text" class="booking-field" />
          </label>
          <label for="booking-notes" class="col-span-2">
            <span class="text-[13px] font-medium text-neutral-300">{{ t("bookingFlow.customer.notes") }}</span>
            <textarea id="booking-notes" v-model.trim="form.notes" rows="3" class="booking-field" />
          </label>
        </div>
      </details>

      <!-- Übersicht -->
      <!-- Am Desktop steht die Übersicht links – hier bleibt nur der Gutschein. -->
      <h2 class="mt-8 mb-2.5 text-[13px] font-medium text-neutral-400 lg:sr-only">{{ t("bookingFlow.customer.checkoutTitle") }}</h2>
      <div class="border border-white/[0.1] bg-white/[0.015] px-4">
        <div v-if="checkoutLoading" class="space-y-2 py-4 lg:hidden" aria-busy="true">
          <span class="sr-only">{{ t("bookingFlow.customer.checkoutLoading") }}</span>
          <div class="h-4 w-3/4 animate-pulse bg-white/[0.05]" />
          <div class="h-4 w-1/2 animate-pulse bg-white/[0.05]" />
        </div>
        <ul v-else class="divide-y divide-white/10 lg:hidden">
          <li
            v-for="(item, index) in checkoutItems"
            :key="`${item.id ?? 'line'}-${index}`"
            class="flex items-baseline justify-between gap-3 py-2.5 text-sm"
            :class="item.price < 0 ? 'text-green-300' : item.type === 'time_fee' ? 'text-gold-500' : 'text-neutral-200'"
          >
            <span class="min-w-0 flex-1">{{ item.name }}</span>
            <span v-if="item.price < 0" class="shrink-0 tabular-nums">{{ formatPrice(item.price) }}</span>
            <span v-else-if="item.type === 'time_fee'" class="shrink-0 tabular-nums">+{{ formatPrice(item.price) }}</span>
            <PriceDisplay
              v-else
              :price="item.price"
              :old-price="item.old_price ?? undefined"
              :locale="locale"
              price-class="text-sm tabular-nums text-neutral-200"
              compare-class="text-xs text-neutral-500"
            />
          </li>
        </ul>

        <!-- Gutschein -->
        <div class="border-t border-white/10 py-3 lg:border-t-0">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-3 text-left text-sm text-neutral-400 hover:text-neutral-100"
            :aria-expanded="isVoucherOpen"
            @click="isVoucherOpen = !isVoucherOpen"
          >
            <span>{{ appliedVoucherCode ? appliedVoucherCode : t("bookingFlow.customer.voucherToggle") }}</span>
            <svg class="text-neutral-500 transition-transform" :class="isVoucherOpen ? 'rotate-180' : ''" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <div v-show="isVoucherOpen" class="mt-3">
            <div class="flex gap-2">
              <input
                v-model.trim="voucherCodeInput"
                type="text"
                class="booking-field !mt-0 min-w-0 flex-1 uppercase"
                :aria-label="t('bookingFlow.customer.voucherLabel')"
                :placeholder="t('bookingFlow.customer.voucherCodePlaceholder')"
                @keydown.enter.prevent="applyVoucher"
              />
              <button
                type="button"
                class="h-11 shrink-0 border border-white/15 px-4 text-sm text-neutral-100 hover:border-white/30 disabled:opacity-40"
                :disabled="voucherApplying || !voucherCodeInput"
                @click="applyVoucher"
              >
                {{ voucherApplying ? t("bookingFlow.customer.voucherApplying") : t("bookingFlow.customer.voucherApply") }}
              </button>
            </div>
            <p v-if="voucherMessage" class="mt-2 text-xs" :class="voucherValid ? 'text-green-300' : 'text-red-300'">
              {{ voucherMessage }}
            </p>
            <button
              v-if="appliedVoucherCode"
              type="button"
              class="mt-2 text-xs text-neutral-400 underline underline-offset-4 hover:text-neutral-200"
              @click="clearVoucher"
            >
              {{ t("bookingFlow.customer.voucherRemove") }}
            </button>
          </div>
        </div>

        <div v-if="checkoutSubtotal != null && !checkoutLoading" class="space-y-1.5 border-t border-white/10 py-3 text-sm lg:hidden">
          <p v-if="checkoutDiscount > 0" class="flex justify-between text-neutral-400">
            <span>{{ t("bookingFlow.customer.checkoutSubtotal") }}</span>
            <span class="tabular-nums">{{ formatPrice(checkoutSubtotal) }}</span>
          </p>
          <p v-if="checkoutDiscount > 0" class="flex justify-between text-green-300">
            <span>{{ t("bookingFlow.customer.checkoutDiscount") }}</span>
            <span class="tabular-nums">−{{ formatPrice(checkoutDiscount) }}</span>
          </p>
          <p class="flex items-baseline justify-between font-medium text-neutral-50">
            <span>{{ t("bookingFlow.customer.checkoutTotal") }}</span>
            <span class="tabular-nums">{{ formatPrice(checkoutTotal) }}</span>
          </p>
          <p v-if="!checkoutDeposit" class="text-xs text-neutral-500">{{ t("bookingFlow.common.cashPaymentOnly") }}</p>
        </div>
      </div>

      <!-- Anzahlung (Stripe): vor dem Absenden klar sagen, was online fällig wird. -->
      <div v-if="checkoutDeposit && !checkoutLoading" class="mt-4 border border-gold-600/40 bg-gold-600/[0.06] px-4 py-3.5 text-sm">
        <p class="flex items-baseline justify-between gap-3 font-medium text-neutral-50">
          <span>{{ t("bookingFlow.deposit.title") }}</span>
          <span class="tabular-nums">{{ formatPrice(checkoutDeposit.amount) }}</span>
        </p>
        <p class="mt-1.5 text-neutral-300">
          {{
            depositRest > 0
              ? t("bookingFlow.deposit.intro", { amount: formatPrice(checkoutDeposit.amount), rest: formatPrice(depositRest) })
              : t("bookingFlow.deposit.introFull", { amount: formatPrice(checkoutDeposit.amount) })
          }}
        </p>
        <p class="mt-1.5 text-xs text-neutral-400">
          {{ t("bookingFlow.deposit.policy", { hours: checkoutDeposit.refund_hours, minutes: checkoutDeposit.hold_minutes }) }}
        </p>
      </div>

      <!-- Einwilligungen -->
      <div class="mt-6 flex flex-col gap-3.5">
        <label class="flex cursor-pointer items-start gap-3" for="booking-legal">
          <input
            id="booking-legal"
            ref="legalInput"
            v-model="form.acceptedLegal"
            type="checkbox"
            class="mt-0.5 h-4 w-4 shrink-0 accent-gold-600"
            :aria-invalid="legalError ? 'true' : undefined"
            :aria-describedby="legalError ? 'booking-legal-error' : undefined"
          />
          <span class="text-sm text-neutral-300">
            {{ t("bookingFlow.customer.legalCheckbox") }}
            <span v-if="legalError" id="booking-legal-error" class="mt-1 block text-xs text-red-300">{{ t("bookingFlow.customer.errorLegal") }}</span>
          </span>
        </label>
        <label class="flex cursor-pointer items-start gap-3" for="booking-remember">
          <input id="booking-remember" v-model="form.remember" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-gold-600" />
          <span class="text-sm text-neutral-400">{{ t("bookingFlow.customer.rememberMe") }}</span>
        </label>
        <label class="flex cursor-pointer items-start gap-3" for="booking-newsletter">
          <input id="booking-newsletter" v-model="form.newsletterOptIn" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-gold-600" />
          <span class="text-sm text-neutral-400">{{ t("bookingFlow.customer.newsletterCheckbox") }}</span>
        </label>
      </div>

      <BookingBar
        type="submit"
        :summary="barSummary"
        :total="checkoutLoading ? null : checkoutTotal"
        :cta="submitLabel"
        :loading="isSubmitting"
      />
    </form>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutDeposit, CheckoutItem } from "~/types/booking";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { isApiError, parseCsvNumbers } from "~/utils/api";

definePageMeta({ layout: "booking", bookingStep: 4, pageTransition: { name: "booking-step", mode: "out-in" } });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const api = useBookingApi();
const router = useRouter();
const route = useRoute();

const serviceIds = computed(() => parseCsvNumbers(String(route.params.service || "")));
const date = computed(() => String(route.params.date || ""));
const time = computed(() => String(route.params.time || ""));
const employeeId = computed(() => {
  const raw = Number(route.query.employee);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
});
const formattedDate = computed(() => {
  const value = date.value;
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  const loc = toBcp47Locale(locale.value);
  return new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" }).format(parsed);
});

const shortTime = computed(() => time.value.slice(0, 5));
const barSummary = computed(() => {
  const value = date.value;
  const parsed = new Date(`${value}T00:00:00`);
  const day = Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(toBcp47Locale(locale.value), { weekday: "short", day: "numeric", month: "short" });
  return `${day} · ${shortTime.value}`;
});

const datePath = computed(() => ({
  path: localePath(`/online-booking/date-${route.params.service}`),
  query: employeeId.value ? { employee: String(employeeId.value) } : {},
}));

const { setBack } = useBookingShell();
watchEffect(() => setBack(datePath.value));
const { vibrate } = useHaptics();
const summary = useBookingSummary();

/** Fehlerhinweise erst nach Verlassen des Felds, nicht schon beim ersten Buchstaben. */
const emailTouched = ref(false);
const phoneTouched = ref(false);

const legalError = ref(false);
const legalInput = ref<HTMLInputElement | null>(null);

const isSubmitting = ref(false);
const errorMessage = ref("");
const checkoutLoading = ref(true);
const checkoutItems = ref<CheckoutItem[]>([]);
const checkoutSubtotal = ref<number | null>(null);
const checkoutDiscount = ref(0);
const checkoutTotal = ref(0);
/** Online fällige Anzahlung laut Server (null = keine). */
const checkoutDeposit = ref<CheckoutDeposit | null>(null);
const depositRest = computed(() => Math.max(0, checkoutTotal.value - (checkoutDeposit.value?.amount ?? 0)));
const submitLabel = computed(() => {
  if (isSubmitting.value) return t("bookingFlow.customer.submitting");
  if (checkoutDeposit.value) return t("bookingFlow.deposit.submit", { amount: formatPrice(checkoutDeposit.value.amount) });
  return t("bookingFlow.customer.submit");
});
const voucherCodeInput = ref("");
const appliedVoucherCode = ref("");
const voucherApplying = ref(false);
const voucherMessage = ref("");
const voucherValid = ref(false);
const isVoucherOpen = ref(false);

const numberLocale = computed(() => toBcp47Locale(locale.value));

const form = reactive({
  firstName: "",
  lastName: "",
  email: "",
  countryCode: "+41",
  phone: "",
  birthday: "",
  instagram: "",
  notes: "",
  acceptedLegal: false,
  /** Freiwillig, standardmässig aus (Einwilligung muss aktiv erfolgen). */
  newsletterOptIn: false,
  /** Kontaktangaben nur in diesem Browser speichern (nichts geht zusätzlich an den Server). */
  remember: true,
});

watch(
  () => form.acceptedLegal,
  (accepted) => {
    if (accepted) legalError.value = false;
  },
);

// ---------------------------------------------------------------- Wiederkehrende Kund:innen

const bookingProfile = useBookingProfile();
/** Angaben vom letzten Mal auf diesem Gerät → kompakte Zusammenfassung statt Formular. */
const returning = ref(false);
const editingDetails = ref(false);

const displayPhone = computed(() =>
  form.phone.trim().startsWith("+") || form.phone.trim().startsWith("00") ? form.phone : `${form.countryCode} ${form.phone}`,
);

const applySavedProfile = () => {
  bookingProfile.load();
  const saved = bookingProfile.profile.value;
  if (!saved) return false;
  form.firstName = saved.firstName;
  form.lastName = saved.lastName;
  form.email = saved.email;
  form.countryCode = saved.countryCode || "+41";
  form.phone = saved.phone;
  returning.value = !!(saved.firstName && saved.email && saved.phone);
  return true;
};

/** Gebuchte Leistungen aus der Preisübersicht (ohne Zuschläge und Rabatte). */
const serviceLines = computed(() =>
  checkoutItems.value.filter(
    (item) => (item.type ?? "service") === "service" && item.id != null && serviceIds.value.includes(Number(item.id)),
  ),
);

const rememberBooking = (booking: { employee?: { staff_name?: string | null; display_name?: string | null; name?: string | null } | null } | null) => {
  if (!form.remember) {
    bookingProfile.forget();
    return;
  }
  const serviceNames = checkoutItems.value
    .filter((item) => (item.type ?? "service") === "service" && item.id != null && serviceIds.value.includes(Number(item.id)))
    .map((item) => item.name);
  const employee = booking?.employee;
  bookingProfile.save(
    {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      countryCode: form.countryCode,
      phone: form.phone,
    },
    {
      serviceIds: serviceIds.value,
      serviceNames,
      employeeId: employeeId.value,
      employeeName: employee?.staff_name || employee?.display_name || employee?.name || null,
      date: date.value,
    },
  );
};

/**
 * Gültige Mobilnummer im internationalen Format (E.164) oder null. Eingefügte Nummern mit
 * Vorwahl (+41 …, 0041 …) werden direkt geparst, sonst gilt die gewählte Ländervorwahl.
 */
const parseMobilePhone = (countryCode: string, phone: string) => {
  const compact = phone.replace(/[\s\-().\/]+/g, "");
  if (!compact) return null;
  const international = compact.startsWith("+") ? compact : compact.startsWith("00") ? `+${compact.slice(2)}` : null;
  const parsed = parsePhoneNumberFromString(international ?? `${countryCode}${compact}`);
  if (!parsed?.isValid() || parsed.getType() !== "MOBILE") return null;
  return parsed.number;
};

const normalizedPhonePreview = computed(() => parseMobilePhone(form.countryCode, form.phone));

const formatPrice = (price: number) =>
  new Intl.NumberFormat(numberLocale.value, { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(price);

const applyCheckoutResponse = (response: {
  items: CheckoutItem[];
  subtotal?: number;
  discount?: number;
  total?: number;
  deposit?: CheckoutDeposit | null;
}) => {
  checkoutItems.value = response.items ?? [];
  checkoutDeposit.value = response.deposit ?? null;
  checkoutSubtotal.value =
    response.subtotal ??
    checkoutItems.value.filter((i) => (i.price ?? 0) >= 0).reduce((s, i) => s + (i.price || 0), 0);
  checkoutDiscount.value = response.discount ?? 0;
  checkoutTotal.value =
    response.total ?? checkoutItems.value.reduce((sum, item) => sum + (item.price || 0), 0);
  // Übersicht (Desktop links, Handy in der Leiste) mit den Beträgen des Servers füllen.
  const current = summary.state.value;
  if (current.date !== date.value || current.time !== shortTime.value) summary.setSlot(date.value, shortTime.value, null);
  summary.applyCheckout(checkoutItems.value, checkoutTotal.value, checkoutDiscount.value, checkoutDeposit.value?.amount ?? null);
};

const loadCheckout = async () => {
  checkoutLoading.value = true;
  try {
    const response = await api.getCheckout(serviceIds.value, date.value, time.value, {
      voucherCode: appliedVoucherCode.value || undefined,
      email: form.email || undefined,
      employeeId: employeeId.value || undefined,
    });
    applyCheckoutResponse(response);
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.customer.errorCheckout");
  } finally {
    checkoutLoading.value = false;
  }
};

const applyVoucher = async () => {
  if (!isEmailValid(form.email)) {
    voucherMessage.value = t("bookingFlow.customer.voucherNeedEmail");
    voucherValid.value = false;
    isVoucherOpen.value = true;
    return;
  }
  voucherApplying.value = true;
  voucherMessage.value = "";
  voucherValid.value = false;
  try {
    const result = await api.validateVoucher({
      code: voucherCodeInput.value,
      email: form.email,
      service_ids: serviceIds.value,
      date: date.value,
      time: time.value,
      // Rabatt auf Basis des Mitarbeiterpreises prüfen.
      employee_id: employeeId.value || undefined,
    });
    appliedVoucherCode.value = result.code;
    voucherCodeInput.value = result.code;
    voucherValid.value = true;
    voucherMessage.value = t("bookingFlow.customer.voucherSuccess", { name: result.voucher_name });
    isVoucherOpen.value = true;
    applyCheckoutResponse(result);
  } catch (error) {
    appliedVoucherCode.value = "";
    if (isApiError(error) && error.status === 429) {
      voucherMessage.value = t("bookingFlow.customer.voucherRateLimit");
    } else {
      voucherMessage.value = isApiError(error) ? error.message : t("bookingFlow.customer.voucherInvalid");
    }
    await loadCheckout();
  } finally {
    voucherApplying.value = false;
  }
};

const clearVoucher = async () => {
  appliedVoucherCode.value = "";
  voucherCodeInput.value = "";
  voucherMessage.value = "";
  voucherValid.value = false;
  isVoucherOpen.value = false;
  await loadCheckout();
};

const isEmailValid = (email: string) => email.includes("@") && email.includes(".");

/** Fehlermeldung steht oben im Formular – nach oben scrollen, damit sie sichtbar ist. */
const showError = (message: string) => {
  vibrate("error");
  errorMessage.value = message;
  // Fehler in den gespeicherten Angaben: Formular aufklappen, damit man sie korrigieren kann.
  editingDetails.value = true;
  emailTouched.value = true;
  phoneTouched.value = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

const submitBooking = async () => {
  errorMessage.value = "";
  // AGB-Hinweis direkt an der Checkbox (unten beim Button), nicht oben auf der Seite.
  if (!form.acceptedLegal) {
    vibrate("warning");
    legalError.value = true;
    legalInput.value?.focus({ preventScroll: true });
    legalInput.value?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!isEmailValid(form.email)) {
    showError(t("bookingFlow.customer.errorEmail"));
    return;
  }
  // Ohne gültige Mobilnummer keine Buchung (wird auch serverseitig geprüft).
  const normalizedPhone = normalizedPhonePreview.value;
  if (!normalizedPhone) {
    showError(t("bookingFlow.customer.errorPhone"));
    return;
  }

  isSubmitting.value = true;
  try {
    const fullName = `${form.firstName} ${form.lastName}`.trim();
    const booking = await api.createAppointment({
      service_ids: serviceIds.value,
      date: date.value,
      time: time.value,
      phone: normalizedPhone,
      email: form.email,
      name: fullName,
      instagram: form.instagram || undefined,
      birthday: form.birthday || undefined,
      notes: form.notes || undefined,
      newsletter_opt_in: form.newsletterOptIn || undefined,
      voucher_code: appliedVoucherCode.value || undefined,
      locale: locale.value,
      employee_id: employeeId.value || undefined,
    });
    const bookingForSuccess = {
      ...booking,
      name: booking?.name || booking?.customer?.name || fullName,
      date: booking?.date || date.value,
      time: booking?.time || time.value,
      employee: booking?.employee || null,
      employee_id: booking?.employee_id || employeeId.value || null,
      /** Für das Ticket auf der Bestätigungsseite (Kalendereintrag, Anzeige). */
      summary: {
        firstName: form.firstName,
        services: serviceLines.value.map((item) => item.name),
        minutes: serviceLines.value.reduce((sum, item) => sum + (Number(item.step) || 0), 0),
        total: checkoutTotal.value,
        items: checkoutItems.value.map((item) => ({ name: item.name, price: item.price, type: item.type ?? "service" })),
      },
    };
    localStorage.setItem("booking", JSON.stringify(bookingForSuccess));
    rememberBooking(bookingForSuccess);
    // Anzahlung: Termin ist reserviert, weiter zur Zahlung bei Stripe. Zurück kommt man auf
    // /online-booking/payment, die Seite leitet nach der Zahlung zur Bestätigung weiter.
    if (booking?.deposit?.checkout_url) {
      window.location.assign(booking.deposit.checkout_url);
      return;
    }
    await router.push(localePath("/online-booking/success"));
    isSubmitting.value = false;
  } catch (error) {
    if (isApiError(error) && error.status === 429) showError(t("bookingFlow.customer.errorTooMany"));
    else showError(isApiError(error) ? error.message : t("bookingFlow.customer.errorBooking"));
    isSubmitting.value = false;
  }
};

onMounted(() => {
  if (!applySavedProfile()) {
    const country = typeof localStorage !== "undefined" ? localStorage.getItem("country") : null;
    if (country === "ch") form.countryCode = "+41";
    else if (country === "de") form.countryCode = "+49";
    else if (country === "fr") form.countryCode = "+33";
    else if (country === "it") form.countryCode = "+39";
  }
  loadCheckout();
});

useHead(() => ({
  title: t("bookingFlow.customer.seoTitle"),
  htmlAttrs: {
    lang: toBcp47Locale(locale.value),
  },
  meta: [
    { name: "description", content: t("bookingFlow.customer.seoDescription") },
    { property: "og:title", content: t("bookingFlow.customer.seoTitle") },
    { property: "og:description", content: t("bookingFlow.customer.seoDescription") },
  ],
}));
</script>
