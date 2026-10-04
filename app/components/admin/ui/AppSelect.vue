<template>
  <div class="ui-field">
    <label :for="fieldId" class="ui-field__label">
      {{ label }}
      <span v-if="required" class="ui-field__req" aria-hidden="true">*</span>
    </label>

    <div class="ui-select">
      <select
        :id="fieldId"
        class="ui-select__control"
        :class="{ 'ui-select__control--error': !!error }"
        :value="modelValue == null ? '' : String(modelValue)"
        :required="required"
        :disabled="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @change="onChange"
      >
        <option v-if="placeholder" value="" :disabled="required">{{ placeholder }}</option>
        <!-- `selected` zusätzlich setzen: nach SSR-Hydration übernimmt das <select> den value nicht. -->
        <option
          v-for="option in options"
          :key="String(option.value)"
          :value="String(option.value)"
          :selected="modelValue != null && String(option.value) === String(modelValue)"
        >
          {{ option.label }}
        </option>
      </select>
      <span class="ui-select__chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </div>

    <p v-if="error" :id="`${fieldId}-error`" class="ui-field__error">{{ error }}</p>
    <p v-else-if="hint" :id="`${fieldId}-hint`" class="ui-field__hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null;
    label: string;
    options: { value: string | number; label: string }[];
    placeholder?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
    /** Zahlen-IDs kommen aus der API als number — der Select liefert immer Strings zurück. */
    numeric?: boolean;
  }>(),
  {
    modelValue: "",
    placeholder: undefined,
    hint: undefined,
    error: undefined,
    required: false,
    disabled: false,
    numeric: false,
  },
);

const emit = defineEmits<{ "update:modelValue": [string | number] }>();

const fieldId = useId();

const describedBy = computed(() => {
  if (props.error) return `${fieldId}-error`;
  if (props.hint) return `${fieldId}-hint`;
  return undefined;
});

const onChange = (event: Event) => {
  const raw = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", props.numeric && raw !== "" ? Number(raw) : raw);
};
</script>

<style scoped>
.ui-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.ui-field__label {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.ui-field__req {
  color: var(--admin-gold-bright, #d4a574);
}

.ui-field__error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.ui-field__hint {
  font-size: 0.75rem;
  color: #737373;
}

.ui-select {
  position: relative;
}

.ui-select__control {
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.625rem 2.5rem 0.625rem 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.625rem;
  color: #f5f5f5;
  background-color: #262626;
  appearance: none;
}

.ui-select__control:focus {
  outline: none;
  border-color: var(--admin-gold, #8f6c3f);
}

.ui-select__control:disabled {
  opacity: 0.55;
}

.ui-select__control--error {
  border-color: #b91c1c;
}

.ui-select__chevron {
  position: absolute;
  top: 50%;
  right: 0.75rem;
  width: 1rem;
  height: 1rem;
  transform: translateY(-50%);
  color: #a3a3a3;
  pointer-events: none;
}

.ui-select__chevron svg {
  width: 100%;
  height: 100%;
}
</style>
