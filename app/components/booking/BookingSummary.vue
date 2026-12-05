<template>
  <div>
    <template v-if="hero">
      <p class="text-sm text-neutral-400">{{ t("bookingFlow.summary.title") }}</p>
      <p class="mt-1 text-[32px] font-semibold leading-tight tracking-tight tabular-nums text-white">
        <span v-if="fromPrice" class="text-lg font-normal text-neutral-400">{{ t("bookingFlow.selectService.priceFrom") }} </span>{{ formatPrice(total) }}
      </p>
    </template>

    <p v-if="!state.services.length" class="text-sm text-neutral-500" :class="hero ? 'mt-8' : ''">
      {{ t("bookingFlow.selectService.noneSelected") }}
    </p>

    <template v-else>
      <ul :class="hero ? 'mt-8' : ''" class="space-y-3.5">
        <li v-for="service in state.services" :key="service.key" class="flex items-start justify-between gap-4 text-sm">
          <span class="min-w-0">
            <span class="block font-medium text-neutral-100">{{ service.name }}</span>
            <span v-if="service.minutes" class="block text-[13px] text-neutral-500">{{ service.minutes }} {{ t("bookingFlow.common.minutes") }}</span>
          </span>
          <span class="shrink-0 tabular-nums text-neutral-100">
            <template v-if="service.fromPrice && state.total == null">{{ t("bookingFlow.selectService.priceFrom") }} </template>{{ formatPrice(service.price) }}
          </span>
        </li>
        <li v-if="state.fee" class="flex items-start justify-between gap-4 text-sm">
          <span class="min-w-0">
            <span class="block font-medium text-gold-500">{{ feeLabel }}</span>
            <span class="block text-[13px] text-neutral-500">{{ t("bookingFlow.summary.timeFee") }}</span>
          </span>
          <span class="shrink-0 tabular-nums text-gold-500">+{{ formatPrice(state.fee.price) }}</span>
        </li>
        <li v-if="state.discount > 0" class="flex items-start justify-between gap-4 text-sm text-green-300">
          <span>{{ t("bookingFlow.customer.checkoutDiscount") }}</span>
          <span class="shrink-0 tabular-nums">−{{ formatPrice(state.discount) }}</span>
        </li>
      </ul>

      <dl v-if="state.employee || state.time" class="mt-5 space-y-2.5 border-t border-white/[0.08] pt-5 text-sm">
        <div v-if="state.employee" class="flex items-center justify-between gap-4">
          <dt class="text-neutral-500">{{ t("bookingFlow.steps.barber") }}</dt>
          <dd class="flex items-center gap-2 text-neutral-100">
            <img v-if="state.employee.photo" :src="state.employee.photo" alt="" class="h-5 w-5 object-cover" />
            {{ state.employee.name }}
          </dd>
        </div>
        <div v-if="state.date && state.time" class="flex items-center justify-between gap-4">
          <dt class="text-neutral-500">{{ t("bookingFlow.steps.date") }}</dt>
          <dd class="tabular-nums text-neutral-100">{{ formatDate(state.date) }} · {{ state.time.slice(0, 5) }}</dd>
        </div>
      </dl>

      <div class="mt-5 flex items-baseline justify-between gap-4 border-t border-white/[0.08] pt-5">
        <span class="text-sm font-medium text-neutral-100">{{ t("bookingFlow.customer.checkoutTotal") }}</span>
        <span class="text-base font-semibold tabular-nums text-white">
          <span v-if="fromPrice" class="text-sm font-normal text-neutral-400">{{ t("bookingFlow.selectService.priceFrom") }} </span>{{ formatPrice(total) }}
        </span>
      </div>
      <p v-if="state.deposit" class="mt-1.5 text-xs text-gold-500">
        {{ t("bookingFlow.deposit.summaryLine", { amount: formatPrice(state.deposit) }) }}
      </p>
      <p v-else class="mt-1.5 text-xs text-neutral-500">{{ t("bookingFlow.common.cashPaymentOnly") }}</p>
    </template>
  </div>
</template>

<script setup lang="ts">
/** Bestellübersicht: Leistungen, Aufpreis, Rabatt, Barber, Termin und Total. */
withDefaults(defineProps<{ hero?: boolean }>(), { hero: false });

const { t, locale } = useI18n();
const { state, total, fromPrice } = useBookingSummary();

const feeLabel = computed(() => (state.value.fee ? t(`bookingFlow.fees.${state.value.fee.key}`) : ""));

const formatPrice = (price: number) =>
  new Intl.NumberFormat(toBcp47Locale(locale.value), { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(price);

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(toBcp47Locale(locale.value), { weekday: "short", day: "numeric", month: "short" });
</script>
