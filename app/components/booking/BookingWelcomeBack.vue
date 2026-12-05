<template>
  <div v-if="profile" class="mt-6">
    <div v-if="rebook" class="flex items-center gap-4 border border-white/[0.1] bg-white/[0.015] px-4 py-3.5">
      <div class="min-w-0 flex-1">
        <p class="text-[13px] text-neutral-500">{{ t("bookingFlow.welcomeBack.again") }}</p>
        <p class="mt-0.5 truncate text-[15px] font-medium text-neutral-100">
          {{ rebook.serviceNames.join(" + ") }}<span v-if="rebook.employeeName" class="font-normal text-neutral-400"> · {{ rebook.employeeName }}</span>
        </p>
      </div>
      <button
        type="button"
        class="h-10 shrink-0 bg-gold-600 px-4 text-sm font-medium text-white hover:bg-gold-500"
        @click="emit('rebook', rebook)"
      >
        {{ t("bookingFlow.welcomeBack.rebook") }}
      </button>
    </div>
    <button type="button" class="text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-300" :class="rebook ? 'mt-2' : ''" @click="forgetMe">
      {{ t("bookingFlow.welcomeBack.forget") }}
    </button>
  </div>
  <p v-else-if="forgotten" class="mt-6 border border-white/10 px-4 py-3 text-sm text-neutral-400" role="status">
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

const { t } = useI18n();
const { profile, forget } = useBookingProfile();
const forgotten = ref(false);

const forgetMe = () => {
  forget();
  forgotten.value = true;
};
</script>
