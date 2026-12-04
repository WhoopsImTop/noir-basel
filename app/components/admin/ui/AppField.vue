<template>
  <div class="ui-field">
    <label :for="fieldId" class="ui-field__label">
      {{ label }}
      <span v-if="required" class="ui-field__req" aria-hidden="true">*</span>
    </label>

    <textarea
      v-if="textarea"
      :id="fieldId"
      ref="control"
      class="ui-field__control"
      :class="{ 'ui-field__control--error': !!error }"
      :value="modelValue == null ? '' : String(modelValue)"
      :rows="rows"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :readonly="readonly"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="onInput"
    />

    <input
      v-else
      :id="fieldId"
      ref="control"
      class="ui-field__control"
      :class="{ 'ui-field__control--error': !!error }"
      :type="type"
      :value="modelValue == null ? '' : String(modelValue)"
      :inputmode="resolvedInputmode"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :readonly="readonly"
      :min="min"
      :max="max"
      :step="step"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="onInput"
    />

    <p v-if="error" :id="`${fieldId}-error`" class="ui-field__error">{{ error }}</p>
    <p v-else-if="hint" :id="`${fieldId}-hint`" class="ui-field__hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
type FieldType = "text" | "email" | "tel" | "password" | "number" | "date" | "time" | "datetime-local" | "url" | "search";

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null;
    label: string;
    type?: FieldType;
    inputmode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url" | "search";
    autocomplete?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    textarea?: boolean;
    rows?: number;
    min?: string | number;
    max?: string | number;
    step?: string | number;
  }>(),
  {
    modelValue: "",
    type: "text",
    inputmode: undefined,
    autocomplete: undefined,
    placeholder: undefined,
    hint: undefined,
    error: undefined,
    required: false,
    disabled: false,
    readonly: false,
    textarea: false,
    rows: 3,
    min: undefined,
    max: undefined,
    step: undefined,
  },
);

const emit = defineEmits<{ "update:modelValue": [string | number] }>();

const fieldId = useId();
const control = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);

/** Ohne passende Tastatur tippt niemand gerne auf dem Handy. */
const resolvedInputmode = computed(() => {
  if (props.inputmode) return props.inputmode;
  if (props.type === "tel") return "tel";
  if (props.type === "email") return "email";
  if (props.type === "number") return "decimal";
  if (props.type === "url") return "url";
  if (props.type === "search") return "search";
  return undefined;
});

const describedBy = computed(() => {
  if (props.error) return `${fieldId}-error`;
  if (props.hint) return `${fieldId}-hint`;
  return undefined;
});

const onInput = (event: Event) => {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  if (props.type === "number") {
    emit("update:modelValue", target.value === "" ? "" : Number(target.value));
    return;
  }
  emit("update:modelValue", target.value);
};

defineExpose({ focus: () => control.value?.focus() });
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

.ui-field__control {
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.625rem;
  color: #f5f5f5;
  background-color: #262626;
  transition:
    border-color 160ms ease,
    background-color 160ms ease;
}

.ui-field__control::placeholder {
  color: #737373;
}

.ui-field__control:focus {
  outline: none;
  border-color: var(--admin-gold, #8f6c3f);
  background-color: #2d2d2d;
}

.ui-field__control:disabled {
  opacity: 0.55;
}

.ui-field__control[readonly] {
  color: #a3a3a3;
}

.ui-field__control--error {
  border-color: #b91c1c;
}

.ui-field__error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.ui-field__hint {
  font-size: 0.75rem;
  color: #737373;
}

textarea.ui-field__control {
  resize: vertical;
  line-height: 1.5;
}
</style>
