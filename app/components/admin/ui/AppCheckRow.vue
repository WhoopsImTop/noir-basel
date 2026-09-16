<template>
  <label class="ui-check-row">
    <input
      type="checkbox"
      class="ui-check-row__input"
      :checked="modelValue"
      :disabled="disabled"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span class="ui-check-row__box" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
        <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
      </svg>
    </span>
    <span class="ui-check-row__text">
      <span class="ui-check-row__label">{{ label }}</span>
      <span v-if="hint" class="ui-check-row__hint">{{ hint }}</span>
    </span>
    <span v-if="trailing" class="ui-check-row__trailing">{{ trailing }}</span>
  </label>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean;
    label: string;
    hint?: string;
    trailing?: string;
    disabled?: boolean;
  }>(),
  { hint: undefined, trailing: undefined, disabled: false },
);

const emit = defineEmits<{ "update:modelValue": [boolean] }>();
</script>

<style scoped>
.ui-check-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: var(--tap-min, 44px);
  padding: 0.375rem 0.25rem;
  border-radius: 0.5rem;
  cursor: pointer;
}

.ui-check-row:active {
  background-color: rgba(255, 255, 255, 0.04);
}

.ui-check-row__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.ui-check-row__box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.375rem;
  height: 1.375rem;
  flex-shrink: 0;
  border: 1px solid #525252;
  border-radius: 0.375rem;
  color: transparent;
  background-color: #262626;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    color 140ms ease;
}

.ui-check-row__box svg {
  width: 0.875rem;
  height: 0.875rem;
}

.ui-check-row__input:checked + .ui-check-row__box {
  border-color: var(--admin-gold, #8f6c3f);
  background-color: var(--admin-gold, #8f6c3f);
  color: #fff;
}

.ui-check-row__input:focus-visible + .ui-check-row__box {
  outline: 1px solid #c0c0c0;
  outline-offset: 2px;
}

.ui-check-row__input:disabled ~ .ui-check-row__text,
.ui-check-row__input:disabled + .ui-check-row__box {
  opacity: 0.5;
}

.ui-check-row__text {
  display: flex;
  flex-direction: column;
  gap: 0.0625rem;
  min-width: 0;
  flex: 1 1 auto;
}

.ui-check-row__label {
  font-size: 0.875rem;
  color: #e5e5e5;
  overflow-wrap: anywhere;
}

.ui-check-row__hint {
  font-size: 0.75rem;
  color: #737373;
}

.ui-check-row__trailing {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: #a3a3a3;
}
</style>
