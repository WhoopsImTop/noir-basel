<template>
  <div class="ui-empty">
    <p class="ui-empty__title">{{ title }}</p>
    <p v-if="body" class="ui-empty__body">{{ body }}</p>
    <div v-if="$slots.default" class="ui-empty__action">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ title: string; body?: string }>(), { body: undefined });
</script>

<style scoped>
.ui-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  padding: 2.5rem 1.25rem;
  border: 1px dashed var(--admin-border, #404040);
  border-radius: var(--admin-radius, 0.75rem);
  text-align: center;
}

.ui-empty__title {
  font-size: 0.9375rem;
  color: #d4d4d4;
}

.ui-empty__body {
  max-width: 24rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #737373;
}

.ui-empty__action {
  margin-top: 0.75rem;
}
</style>
