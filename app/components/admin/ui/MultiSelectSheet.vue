<template>
  <div class="ui-multi">
    <span class="ui-multi__label">{{ label }}</span>

    <button type="button" class="ui-multi__trigger" :disabled="disabled" @click="open = true">
      <span class="ui-multi__summary" :class="{ 'ui-multi__summary--empty': selectedLabels.length === 0 }">
        {{ summary }}
      </span>
      <span class="ui-multi__chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </button>

    <p v-if="error" class="ui-multi__error">{{ error }}</p>
    <p v-else-if="hint" class="ui-multi__hint">{{ hint }}</p>

    <AppSheet v-model="open" :title="label" :subtitle="sheetSubtitle" size="full">
      <div v-if="searchable" class="ui-multi__search">
        <input
          v-model="query"
          type="search"
          class="ui-multi__search-input"
          :placeholder="searchPlaceholder"
          autocomplete="off"
        />
      </div>

      <p v-if="filteredOptions.length === 0" class="ui-multi__empty">Keine Treffer.</p>

      <div v-else class="ui-multi__list">
        <AppCheckRow
          v-for="option in visibleOptions"
          :key="String(option.value)"
          :model-value="isSelected(option.value)"
          :label="option.label"
          :hint="option.hint"
          :trailing="option.trailing"
          @update:model-value="toggle(option.value)"
        />
        <p v-if="hiddenCount > 0" class="ui-multi__empty">
          {{ hiddenCount }} weitere – Suche verfeinern, um sie anzuzeigen.
        </p>
      </div>

      <template #footer>
        <AppButton v-if="selectAll && !allSelected" variant="ghost" @click="selectAllOptions">Alle auswählen</AppButton>
        <AppButton v-else variant="ghost" @click="clearAll">Leeren</AppButton>
        <AppButton variant="primary" @click="open = false">Fertig</AppButton>
      </template>
    </AppSheet>
  </div>
</template>

<script setup lang="ts">
export interface MultiSelectOption {
  value: string | number;
  label: string;
  hint?: string;
  trailing?: string;
}

const props = withDefaults(
  defineProps<{
    modelValue: (string | number)[];
    label: string;
    options: MultiSelectOption[];
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    searchable?: boolean;
    searchPlaceholder?: string;
    /** Zeigt «Alle auswählen» im Footer. */
    selectAll?: boolean;
    /** Höchstens so viele Zeilen anzeigen (lange Listen, z. B. Kund:innen); 0 = alle. */
    maxVisible?: number;
  }>(),
  {
    placeholder: "Nichts ausgewählt",
    hint: undefined,
    error: undefined,
    disabled: false,
    searchable: true,
    searchPlaceholder: "Suchen…",
    selectAll: false,
    maxVisible: 0,
  },
);

const emit = defineEmits<{ "update:modelValue": [(string | number)[]] }>();

const open = ref(false);
const query = ref("");

watch(open, (value) => {
  if (!value) query.value = "";
});

const isSelected = (value: string | number) =>
  props.modelValue.some((entry) => String(entry) === String(value));

const selectedLabels = computed(() =>
  props.options.filter((option) => isSelected(option.value)).map((option) => option.label),
);

const summary = computed(() => {
  const labels = selectedLabels.value;
  if (labels.length === 0) return props.placeholder;
  if (props.selectAll && allSelected.value && labels.length > 2) return `Alle (${labels.length})`;
  if (labels.length <= 2) return labels.join(", ");
  return `${labels.slice(0, 2).join(", ")} +${labels.length - 2}`;
});

const sheetSubtitle = computed(() =>
  selectedLabels.value.length > 0 ? `${selectedLabels.value.length} ausgewählt` : undefined,
);

const filteredOptions = computed(() => {
  const term = query.value.trim().toLowerCase();
  if (!term) return props.options;
  return props.options.filter(
    (option) => option.label.toLowerCase().includes(term) || (option.hint ?? "").toLowerCase().includes(term),
  );
});

const visibleOptions = computed(() =>
  props.maxVisible > 0 ? filteredOptions.value.slice(0, props.maxVisible) : filteredOptions.value,
);
const hiddenCount = computed(() => filteredOptions.value.length - visibleOptions.value.length);

const toggle = (value: string | number) => {
  const next = isSelected(value)
    ? props.modelValue.filter((entry) => String(entry) !== String(value))
    : [...props.modelValue, value];
  emit("update:modelValue", next);
};

const clearAll = () => emit("update:modelValue", []);

const allSelected = computed(
  () => props.options.length > 0 && props.options.every((option) => isSelected(option.value)),
);

const selectAllOptions = () => emit("update:modelValue", props.options.map((option) => option.value));
</script>

<style scoped>
.ui-multi {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.ui-multi__label {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.ui-multi__trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.625rem;
  background-color: #262626;
  text-align: left;
  cursor: pointer;
}

.ui-multi__trigger:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ui-multi__summary {
  min-width: 0;
  font-size: 0.875rem;
  color: #f5f5f5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-multi__summary--empty {
  color: #737373;
}

.ui-multi__chevron {
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  color: #a3a3a3;
}

.ui-multi__chevron svg {
  width: 100%;
  height: 100%;
}

.ui-multi__error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.ui-multi__hint {
  font-size: 0.75rem;
  color: #737373;
}

.ui-multi__search {
  position: sticky;
  top: 0;
  z-index: 1;
  padding-block: 0.5rem;
  background-color: #1f1f1f;
}

.ui-multi__search-input {
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.625rem;
  color: #f5f5f5;
  background-color: #262626;
}

.ui-multi__search-input:focus {
  outline: none;
  border-color: var(--admin-gold, #8f6c3f);
}

.ui-multi__list {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding-bottom: 0.5rem;
}

.ui-multi__empty {
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.875rem;
  color: #737373;
}
</style>
