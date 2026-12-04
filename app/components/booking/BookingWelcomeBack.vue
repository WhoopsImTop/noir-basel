<template>
  <div v-if="profile" class="mb-4 border border-neutral-800 bg-[#0A0A0A]/85 p-4">
    <h2 class="text-lg font-semibold text-neutral-100">{{ t("bookingFlow.welcomeBack.title", { name: profile.firstName }) }}</h2>

    <div v-if="rebook" class="mt-3 border border-neutral-800 bg-neutral-900/50 p-3">
      <p class="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
        {{ t("bookingFlow.welcomeBack.lastBooked") }} · {{ formattedDate }}
      </p>
      <p class="mt-1 text-sm text-neutral-100">
        {{ rebook.serviceNames.join(" · ") }}
        <span v-if="rebook.employeeName" class="text-neutral-400">
          {{ t("bookingFlow.welcomeBack.withEmployee", { name: rebook.employeeName }) }}
        </span>
      </p>
      <button
        type="button"
        class="mt-3 block w-full bg-gold-600 px-4 py-3 text-sm font-medium text-white hover:bg-gold-500"
        @click="emit('rebook', rebook)"
      >
        {{ t("bookingFlow.welcomeBack.rebook") }}
      </button>
      <p class="mt-2 text-xs text-neutral-500">{{ t("bookingFlow.welcomeBack.rebookHint") }}</p>
    </div>

    <button type="button" class="mt-3 text-xs text-neutral-500 underline hover:text-neutral-300" @click="forgetMe">
      {{ t("bookingFlow.welcomeBack.forget") }}
    </button>
  </div>
  <p v-else-if="forgotten" class="mb-4 border border-neutral-800 px-4 py-3 text-sm text-neutral-400" role="status">
    {{ t("bookingFlow.welcomeBack.forgotten") }}
  </p>
</template>

<script setup lang="ts">
import type { LastBooking } from "~/composables/useBookingProfile";

/**
 * Für wiederkehrende Kund:innen (Angaben auf diesem Gerät gespeichert): Begrüssung und
 * "Wieder buchen" mit den Leistungen und dem Barber der letzten Buchung.
 * `rebook` ist bereits geprüft (Leistungen gibt es noch) – sonst null.
 */
defineProps<{ rebook: LastBooking | null }>();
const emit = defineEmits<{ rebook: [LastBooking] }>();

const { t, locale } = useI18n();
const { profile, lastBooking, forget } = useBookingProfile();
const forgotten = ref(false);

const formattedDate = computed(() => {
  const value = lastBooking.value?.date;
  if (!value) return "";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(toBcp47Locale(locale.value), { day: "numeric", month: "long", year: "numeric" });
});

const forgetMe = () => {
  forget();
  forgotten.value = true;
};
</script>
