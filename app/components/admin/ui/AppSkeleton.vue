<template>
  <div class="ui-skeleton" role="status" aria-live="polite" :aria-label="label">
    <div
      v-for="index in lines"
      :key="index"
      class="ui-skeleton__bar"
      :class="{ 'ui-skeleton__bar--card': variant === 'card' }"
      :style="variant === 'text' && index === lines ? { width: '60%' } : undefined"
    />
    <span class="ui-skeleton__sr">{{ label }}</span>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    lines?: number;
    variant?: "text" | "card";
    label?: string;
  }>(),
  { lines: 3, variant: "card", label: "Lädt…" },
);
</script>

<style scoped>
.ui-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.ui-skeleton__bar {
  height: 0.875rem;
  border-radius: 0.375rem;
  background: linear-gradient(90deg, #232323 0%, #303030 40%, #232323 80%);
  background-size: 200% 100%;
  animation: ui-skeleton-shimmer 1400ms ease-in-out infinite;
}

.ui-skeleton__bar--card {
  height: 3.75rem;
  border-radius: 0.75rem;
}

.ui-skeleton__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes ui-skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-skeleton__bar {
    animation: none;
    background: #262626;
  }
}
</style>
