<template>
  <div class="nl-progress">
    <div class="nl-progress__bar" role="img" :aria-label="ariaLabel">
      <span class="nl-progress__seg nl-progress__seg--sent" :style="{ width: pct(counts.sent) }" />
      <span class="nl-progress__seg nl-progress__seg--failed" :style="{ width: pct(counts.failed) }" />
    </div>
    <p class="nl-progress__legend">
      <span class="nl-progress__item"><span class="nl-progress__dot nl-progress__dot--sent" />{{ counts.sent }} gesendet</span>
      <span class="nl-progress__item"><span class="nl-progress__dot nl-progress__dot--failed" />{{ counts.failed }} fehlgeschlagen</span>
      <span v-if="counts.pending > 0" class="nl-progress__item">
        <span class="nl-progress__dot" />{{ counts.pending }} ausstehend
      </span>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { NewsletterCounts } from "~/types/booking";

const props = defineProps<{ counts: NewsletterCounts }>();

const pct = (value: number) => (props.counts.total > 0 ? `${(value / props.counts.total) * 100}%` : "0%");

const ariaLabel = computed(
  () =>
    `${props.counts.sent} von ${props.counts.total} gesendet, ${props.counts.failed} fehlgeschlagen, ${props.counts.pending} ausstehend`,
);
</script>

<style scoped>
.nl-progress__bar {
  display: flex;
  height: 0.375rem;
  overflow: hidden;
  border-radius: 999px;
  background-color: #333;
}

.nl-progress__seg {
  height: 100%;
  transition: width 400ms ease;
}

.nl-progress__seg--sent {
  background-color: #22c55e;
}

.nl-progress__seg--failed {
  background-color: #ef4444;
}

.nl-progress__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.875rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #a3a3a3;
}

.nl-progress__item {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

.nl-progress__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background-color: #525252;
}

.nl-progress__dot--sent {
  background-color: #22c55e;
}

.nl-progress__dot--failed {
  background-color: #ef4444;
}
</style>
