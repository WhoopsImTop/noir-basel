<template>
  <section class="ui-section">
    <div v-if="title || $slots.actions" class="ui-section__head">
      <div class="ui-section__heading">
        <h2 v-if="title" class="ui-section__title">{{ title }}</h2>
        <p v-if="description" class="ui-section__description">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="ui-section__actions">
        <slot name="actions" />
      </div>
    </div>

    <div :class="['ui-section__body', { 'ui-section__body--flush': flush }]">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    /** Ohne Kartenrahmen — z. B. wenn der Inhalt selbst aus Karten besteht. */
    flush?: boolean;
  }>(),
  { title: undefined, description: undefined, flush: false },
);
</script>

<style scoped>
.ui-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ui-section__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.ui-section__heading {
  min-width: 0;
}

.ui-section__title {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #8f8f8f;
}

.ui-section__description {
  margin-top: 0.25rem;
  font-size: 0.8125rem;
  color: #737373;
}

.ui-section__actions {
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
}

.ui-section__body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: var(--admin-surface, #1f1f1f);
}

.ui-section__body--flush {
  padding: 0;
  border: none;
  background-color: transparent;
}
</style>
