<template>
  <div class="ui-seg" role="tablist" :aria-label="ariaLabel">
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      role="tab"
      class="ui-seg__item"
      :class="{ 'ui-seg__item--active': String(option.value) === String(modelValue) }"
      :aria-selected="String(option.value) === String(modelValue)"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: string | number;
    options: { value: string | number; label: string }[];
    ariaLabel?: string;
  }>(),
  { ariaLabel: undefined },
);

const emit = defineEmits<{ "update:modelValue": [string | number] }>();
</script>

<style scoped>
.ui-seg {
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: 0.75rem;
  background-color: #212121;
}

.ui-seg__item {
  flex: 1 1 0;
  min-width: 0;
  min-height: 2.5rem;
  padding-inline: 0.5rem;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  color: #a3a3a3;
  background-color: transparent;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.ui-seg__item--active {
  color: #fff;
  background-color: var(--admin-gold, #8f6c3f);
}

.ui-seg__item:not(.ui-seg__item--active):active {
  background-color: rgba(255, 255, 255, 0.05);
}
</style>
