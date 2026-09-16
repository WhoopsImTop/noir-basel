<template>
  <label class="ui-switch" :class="{ 'ui-switch--disabled': disabled }">
    <span class="ui-switch__text">
      <span class="ui-switch__label">{{ label }}</span>
      <span v-if="hint" class="ui-switch__hint">{{ hint }}</span>
    </span>
    <input
      type="checkbox"
      class="ui-switch__input"
      :checked="modelValue"
      :disabled="disabled"
      role="switch"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span class="ui-switch__track" aria-hidden="true">
      <span class="ui-switch__knob" />
    </span>
  </label>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean;
    label: string;
    hint?: string;
    disabled?: boolean;
  }>(),
  { hint: undefined, disabled: false },
);

const emit = defineEmits<{ "update:modelValue": [boolean] }>();
</script>

<style scoped>
.ui-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: var(--tap-min, 44px);
  cursor: pointer;
}

.ui-switch--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ui-switch__text {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

.ui-switch__label {
  font-size: 0.875rem;
  color: #e5e5e5;
}

.ui-switch__hint {
  font-size: 0.75rem;
  color: #737373;
}

.ui-switch__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.ui-switch__track {
  position: relative;
  width: 2.875rem;
  height: 1.75rem;
  flex-shrink: 0;
  border: 1px solid #525252;
  border-radius: 9999px;
  background-color: #262626;
  transition:
    background-color 180ms ease,
    border-color 180ms ease;
}

.ui-switch__knob {
  position: absolute;
  top: 0.1875rem;
  left: 0.1875rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  background-color: #a3a3a3;
  transition:
    transform 180ms cubic-bezier(0.32, 0.72, 0, 1),
    background-color 180ms ease;
}

.ui-switch__input:checked + .ui-switch__track {
  border-color: var(--admin-gold, #8f6c3f);
  background-color: var(--admin-gold, #8f6c3f);
}

.ui-switch__input:checked + .ui-switch__track .ui-switch__knob {
  transform: translateX(1.125rem);
  background-color: #fff;
}

.ui-switch__input:focus-visible + .ui-switch__track {
  outline: 1px solid #c0c0c0;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .ui-switch__knob {
    transition: none;
  }
}
</style>
