<template>
  <nav class="mb-4" :aria-label="t('bookingFlow.steps.progress', { current, total: steps.length })">
    <ol class="flex items-center gap-1.5">
      <li v-for="(step, index) in steps" :key="step.key" class="flex min-w-0 flex-1 flex-col gap-1.5">
        <span
          class="h-0.5 w-full transition-colors"
          :class="index + 1 < current ? 'bg-gold-600' : index + 1 === current ? 'bg-neutral-200' : 'bg-neutral-800'"
        />
        <span
          class="truncate text-[10px] uppercase tracking-[0.14em] sm:text-[11px]"
          :class="index + 1 === current ? 'text-neutral-100' : index + 1 < current ? 'text-gold-500' : 'text-neutral-600'"
          :aria-current="index + 1 === current ? 'step' : undefined"
        >
          {{ step.label }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
/** Fortschritt der Online-Buchung: Leistung → Barber → Termin → Angaben. */
defineProps<{ current: 1 | 2 | 3 | 4 }>();

const { t } = useI18n();

const steps = computed(() => [
  { key: "service", label: t("bookingFlow.steps.service") },
  { key: "barber", label: t("bookingFlow.steps.barber") },
  { key: "date", label: t("bookingFlow.steps.date") },
  { key: "details", label: t("bookingFlow.steps.details") },
]);
</script>
