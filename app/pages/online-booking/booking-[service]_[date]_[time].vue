<template>
  <section class="booking-shell px-4 mx-auto max-w-[700px] pb-16 pt-32 sm:pt-36 md:pb-20 md:pt-40">
    <BookingSteps :current="4" />

    <p v-if="errorMessage" class="mb-4 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
      {{ errorMessage }}
    </p>

    <div class="border border-neutral-800 bg-[#0A0A0A]/85 p-4">
      <div class="flex w-full flex-row items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-lg font-semibold text-neutral-100">{{ t("bookingFlow.customer.stepCardTitle") }}</h2>
          <p class="mt-1 text-sm text-neutral-400">
            {{ t("bookingFlow.customer.appointmentLine", { date: formattedDate, time: time }) }}
          </p>
        </div>
        <button
          type="button"
          class="shrink-0 -full bg-neutral-700 p-1.5 hover:bg-neutral-600"
          :aria-label="t('bookingFlow.customer.backToDate')"
          @click="goBackToDate"
        >
          <img src="/arrow-left.svg" alt="" width="18" height="18" />
        </button>
      </div>

      <hr class="my-3 border-neutral-800" />

      <form class="grid grid-cols-1 gap-4" @submit.prevent="submitBooking">
        <div
          v-if="returning && !editingDetails"
          class="flex items-start justify-between gap-3 border border-neutral-800 bg-neutral-900/40 p-4"
        >
          <div class="min-w-0">
            <p class="text-[11px] uppercase tracking-[0.14em] text-neutral-500">{{ t("bookingFlow.customer.returningTitle") }}</p>
            <p class="mt-1 text-sm font-medium text-neutral-100">{{ form.firstName }} {{ form.lastName }}</p>
            <p class="mt-0.5 break-all text-sm text-neutral-300">{{ form.email }}</p>
            <p class="text-sm text-neutral-300">{{ displayPhone }}</p>
            <p class="mt-2 text-xs text-neutral-500">{{ t("bookingFlow.customer.returningHint") }}</p>
          </div>
          <button
            type="button"
            class="shrink-0 border border-neutral-500 px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-neutral-100 hover:border-neutral-300"
            @click="editingDetails = true"
          >
            {{ t("bookingFlow.customer.returningEdit") }}
          </button>
        </div>

        <template v-else>
          <div class=" grid grid-cols-2 md:flex items-stretch gap-4 md:flex-row">
            <label class="w-full md:w-1/2" for="booking-first-name">
              <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.firstName") }}</span>
              <input
                id="booking-first-name"
                v-model.trim="form.firstName"
                type="text"
                name="given-name"
                autocomplete="given-name"
                class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                required
              />
            </label>
            <label class="w-full md:w-1/2" for="booking-last-name">
              <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.lastName") }}</span>
              <input
                id="booking-last-name"
                v-model.trim="form.lastName"
                type="text"
                name="family-name"
                autocomplete="family-name"
                class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                required
              />
            </label>
          </div>

          <div class="flex flex-col items-stretch gap-4 md:flex-row">
            <label class="w-full md:w-1/2" for="booking-email">
              <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.email") }}</span>
              <input
                id="booking-email"
                v-model.trim="form.email"
                type="email"
                name="email"
                autocomplete="email"
                class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                required
              />
              <span
                v-if="form.email && !isEmailValid(form.email)"
                class="mt-1 inline-block  bg-red-900/80 px-2 py-1 text-xs text-red-200"
              >
                {{ t("bookingFlow.customer.emailInvalidHint") }}
              </span>
            </label>
            <div class="w-full md:w-1/2">
              <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.phone") }}</span>
              <div class="mt-1 grid grid-cols-8 gap-2">
                <select
                  v-model="form.countryCode"
                  class="col-span-2  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                >
                  <option value="+41">+41 (CH)</option>
                  <option value="+49">+49 (DE)</option>
                  <option value="+33">+33 (FR)</option>
                  <option value="+39">+39 (IT)</option>
                  <option value="+43">+43 (AT)</option>
                </select>
                <input
                  v-model.trim="form.phone"
                  type="tel"
                  name="phone"
                  autocomplete="tel-national"
                  inputmode="tel"
                  placeholder="79 123 45 67"
                  class="col-span-6 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                  :aria-invalid="form.phone && !normalizedPhonePreview ? 'true' : undefined"
                  required
                />
              </div>
              <span
                v-if="form.phone && !normalizedPhonePreview"
                class="mt-1 inline-block  bg-red-900/80 px-2 py-1 text-xs text-red-200"
              >
                {{ t("bookingFlow.customer.phoneInvalidHint") }}
              </span>
            </div>
          </div>
        </template>

        <details class="group border border-neutral-800 bg-[#0A0A0A]/40">
          <summary
            class="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm text-neutral-300 marker:content-none [&::-webkit-details-marker]:hidden"
          >
            {{ t("bookingFlow.customer.moreDetails") }}
            <span class="text-[10px] text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true">▼</span>
          </summary>
          <div class="px-3 pb-3">
            <div class="md:flex grid grid-cols-2 items-stretch gap-4 md:flex-row">
              <label class="w-full md:w-1/2" for="booking-birthday">
                <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.birthday") }}</span>
                <input
                  id="booking-birthday"
                  v-model.trim="form.birthday"
                  type="date"
                  class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                />
              </label>
              <label class="w-full md:w-1/2" for="booking-instagram">
                <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.instagram") }}</span>
                <input
                  id="booking-instagram"
                  v-model.trim="form.instagram"
                  type="text"
                  class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
                />
              </label>
            </div>
          </div>
        </details>

        <label for="booking-notes">
          <span class="text-sm text-neutral-100">{{ t("bookingFlow.customer.notes") }}</span>
          <textarea
            id="booking-notes"
            v-model.trim="form.notes"
            rows="4"
            class="mt-1 w-full  border border-neutral-800 bg-[#0A0A0A]/85 p-2 text-sm text-neutral-100"
          />
        </label>

        <div class=" border border-neutral-800 bg-neutral-900/40 p-4">
          <h3 class="text-sm font-semibold text-neutral-200">{{ t("bookingFlow.customer.checkoutTitle") }}</h3>
          <ul v-if="checkoutItems.length && !checkoutLoading" class="mt-3 flex flex-col gap-2">
            <li
              v-for="(item, index) in checkoutItems"
              :key="`${item.id ?? 'line'}-${index}`"
              class="flex justify-between gap-3 text-xs text-neutral-200"
              :class="item.price < 0 ? 'text-green-300' : ''"
            >
              <span class="min-w-0 flex-1">{{ item.name }}</span>
              <span v-if="item.price < 0" class="shrink-0">{{ formatPrice(item.price) }}</span>
              <PriceDisplay
                v-else
                :price="item.price"
                :old-price="item.old_price ?? undefined"
                :locale="locale"
                price-class="text-xs text-neutral-200"
                compare-class="text-[10px] text-neutral-400"
              />
            </li>
          </ul>
          <p v-else-if="checkoutLoading" class="mt-3 text-sm text-neutral-400">{{ t("bookingFlow.customer.checkoutLoading") }}</p>

          <div class="mt-4 border-t border-neutral-800 pt-4">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 text-left"
              :aria-expanded="isVoucherOpen"
              @click="isVoucherOpen = !isVoucherOpen"
            >
              <span class="text-xs text-neutral-300">
                {{ appliedVoucherCode ? appliedVoucherCode : t("bookingFlow.customer.voucherToggle") }}
              </span>
              <span
                class="shrink-0 text-[10px] text-neutral-500 transition-transform duration-200"
                :class="isVoucherOpen ? 'rotate-180' : ''"
                aria-hidden="true"
              >
                ▼
              </span>
            </button>

            <div v-show="isVoucherOpen" class="mt-3">
              <p class="mb-2 text-xs text-neutral-400">{{ t("bookingFlow.customer.voucherLabel") }}</p>
              <div class="flex flex-wrap gap-2">
                <input
                  v-model.trim="voucherCodeInput"
                  type="text"
                  class="min-w-0 flex-1  border border-neutral-800 bg-[#0A0A0A]/85 px-3 py-2 text-sm uppercase text-neutral-100"
                  :placeholder="t('bookingFlow.customer.voucherCodePlaceholder')"
                />
                <button
                  type="button"
                  class=" border border-neutral-500 px-4 py-2 text-xs font-medium uppercase tracking-wide text-neutral-100 hover:bg-neutral-700 disabled:opacity-50"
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
                class="mt-2 text-xs text-neutral-400 underline hover:text-neutral-200"
                @click="clearVoucher"
              >
                {{ t("bookingFlow.customer.voucherRemove") }}
              </button>
            </div>
          </div>

          <div v-if="checkoutSubtotal != null && !checkoutLoading" class="mt-4 space-y-1 text-sm text-neutral-200">
            <p class="flex justify-between">
              <span>{{ t("bookingFlow.customer.checkoutSubtotal") }}</span>
              <span>{{ formatPrice(checkoutSubtotal) }}</span>
            </p>
            <p v-if="checkoutDiscount > 0" class="flex justify-between text-green-300">
              <span>{{ t("bookingFlow.customer.checkoutDiscount") }}</span>
              <span>−{{ formatPrice(checkoutDiscount) }}</span>
            </p>
            <p class="flex justify-between font-medium text-neutral-50">
              <span>{{ t("bookingFlow.customer.checkoutTotal") }}</span>
              <span>{{ formatPrice(checkoutTotal) }}</span>
            </p>
            <p class="pt-2 text-xs text-neutral-400">{{ t("bookingFlow.common.cashPaymentOnly") }}</p>
          </div>
        </div>

        <label class="flex items-start gap-2" for="booking-legal">
          <input id="booking-legal" v-model="form.acceptedLegal" type="checkbox" class="mt-1 border-neutral-800 accent-gold-600" />
          <span class="text-xs text-neutral-400">{{ t("bookingFlow.customer.legalCheckbox") }}</span>
        </label>

        <label class="flex items-start gap-2" for="booking-newsletter">
          <input id="booking-newsletter" v-model="form.newsletterOptIn" type="checkbox" class="mt-1 border-neutral-800 accent-gold-600" />
          <span class="text-xs text-neutral-400">{{ t("bookingFlow.customer.newsletterCheckbox") }}</span>
        </label>

        <label class="flex items-start gap-2" for="booking-remember">
          <input id="booking-remember" v-model="form.remember" type="checkbox" class="mt-1 border-neutral-800 accent-gold-600" />
          <span class="text-xs text-neutral-400">{{ t("bookingFlow.customer.rememberMe") }}</span>
        </label>

        <p class="text-xs text-neutral-500">* {{ t("bookingFlow.customer.requiredFieldsNote") }}</p>
        <p class="text-sm text-neutral-400">{{ t("bookingFlow.customer.disclaimer") }}</p>

        <hr class="border-neutral-800" />

        <button
          type="submit"
          class="block w-full  bg-gold-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-gold-500 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? t("bookingFlow.customer.submitting") : t("bookingFlow.customer.submit") }}
        </button>
      </form>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutItem } from "~/types/booking";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { isApiError, parseCsvNumbers } from "~/utils/api";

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
  return new Intl.DateTimeFormat(loc, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }).format(parsed);
});

const isSubmitting = ref(false);
const errorMessage = ref("");
const checkoutLoading = ref(true);
const checkoutItems = ref<CheckoutItem[]>([]);
const checkoutSubtotal = ref<number | null>(null);
const checkoutDiscount = ref(0);
const checkoutTotal = ref(0);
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

const rememberBooking = (booking: { employee?: { staff_name?: string; display_name?: string; name?: string } | null } | null) => {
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
}) => {
  checkoutItems.value = response.items ?? [];
  checkoutSubtotal.value =
    response.subtotal ??
    checkoutItems.value.filter((i) => (i.price ?? 0) >= 0).reduce((s, i) => s + (i.price || 0), 0);
  checkoutDiscount.value = response.discount ?? 0;
  checkoutTotal.value =
    response.total ?? checkoutItems.value.reduce((sum, item) => sum + (item.price || 0), 0);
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

const goBackToDate = async () => {
  await router.push({
    path: localePath(`/online-booking/date-${route.params.service}`),
    query: employeeId.value ? { employee: String(employeeId.value) } : {},
  });
};

/** Fehlermeldung steht oben im Formular – nach oben scrollen, damit sie sichtbar ist. */
const showError = (message: string) => {
  errorMessage.value = message;
  // Fehler in den gespeicherten Angaben: Formular aufklappen, damit man sie korrigieren kann.
  editingDetails.value = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

const submitBooking = async () => {
  errorMessage.value = "";
  if (!form.acceptedLegal) {
    showError(t("bookingFlow.customer.errorLegal"));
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
    };
    localStorage.setItem("booking", JSON.stringify(bookingForSuccess));
    rememberBooking(bookingForSuccess);
    await router.push(localePath("/online-booking/success"));
  } catch (error) {
    showError(isApiError(error) ? error.message : t("bookingFlow.customer.errorBooking"));
  } finally {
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
