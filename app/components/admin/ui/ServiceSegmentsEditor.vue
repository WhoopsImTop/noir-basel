<template>
  <div class="segs">
    <AppSwitch
      :model-value="enabled"
      label="Mehrere Phasen (z. B. Einwirkzeit)"
      hint="Für Leistungen mit aktiver Arbeitszeit und einer Wartephase, in der der Mitarbeiter für andere Kunden buchbar bleibt."
      @update:model-value="setEnabled"
    />

    <template v-if="enabled">
      <div v-for="(segment, index) in modelValue" :key="index" class="segs__row">
        <span class="segs__row-index">{{ index + 1 }}</span>

        <div class="segs__label">
          <AppField
            :model-value="segment.label ?? ''"
            label="Bezeichnung (optional)"
            placeholder="z. B. Einwirkzeit"
            @update:model-value="updateSegment(index, 'label', $event)"
          />
        </div>

        <AppField
          :model-value="segment.duration_minutes"
          label="Dauer (Min)"
          type="number"
          inputmode="numeric"
          min="1"
          @update:model-value="updateSegment(index, 'duration_minutes', $event)"
        />

        <SegmentedControl
          :model-value="segment.is_gap ? 'gap' : 'active'"
          aria-label="Phasentyp"
          :options="[
            { value: 'active', label: 'Aktiv' },
            { value: 'gap', label: 'Pause' },
          ]"
          @update:model-value="updateSegment(index, 'is_gap', $event === 'gap')"
        />

        <div class="segs__row-actions">
          <button
            type="button"
            class="segs__move"
            :disabled="index === 0"
            aria-label="Phase nach oben verschieben"
            @click="move(index, -1)"
          >
            ↑
          </button>
          <button
            type="button"
            class="segs__move"
            :disabled="index === modelValue.length - 1"
            aria-label="Phase nach unten verschieben"
            @click="move(index, 1)"
          >
            ↓
          </button>
          <AppIconButton label="Phase entfernen" danger @click="removeSegment(index)">
            <AppIcon name="trash" />
          </AppIconButton>
        </div>
      </div>

      <AppButton variant="secondary" type="button" @click="addSegment">Phase hinzufügen</AppButton>

      <p class="segs__total">Gesamtdauer: {{ total }} Min.</p>
    </template>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  fallbackDuration: { type: [Number, String], default: 30 },
});

const emit = defineEmits(["update:modelValue"]);

const enabled = computed(() => props.modelValue.length > 0);

const total = computed(() =>
  props.modelValue.reduce((sum, segment) => sum + Number(segment.duration_minutes || 0), 0),
);

const setEnabled = (value) => {
  if (value) {
    emit("update:modelValue", [{ duration_minutes: Number(props.fallbackDuration) || 30, is_gap: false, label: "" }]);
  } else {
    emit("update:modelValue", []);
  }
};

const updateSegment = (index, key, value) => {
  const next = props.modelValue.map((segment, i) => (i === index ? { ...segment, [key]: value } : segment));
  emit("update:modelValue", next);
};

const addSegment = () => {
  emit("update:modelValue", [...props.modelValue, { duration_minutes: 15, is_gap: false, label: "" }]);
};

const removeSegment = (index) => {
  emit(
    "update:modelValue",
    props.modelValue.filter((_, i) => i !== index),
  );
};

const move = (index, direction) => {
  const target = index + direction;
  if (target < 0 || target >= props.modelValue.length) return;
  const next = [...props.modelValue];
  [next[index], next[target]] = [next[target], next[index]];
  emit("update:modelValue", next);
};
</script>

<style scoped>
.segs {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.segs__row {
  display: grid;
  grid-template-columns: 1.25rem 1fr auto auto;
  align-items: end;
  gap: 0.5rem;
}

.segs__label {
  grid-column: 1 / -1;
  order: -1;
}

.segs__row-index {
  padding-bottom: 0.625rem;
  font-size: 0.75rem;
  color: #737373;
  text-align: center;
}

.segs__row-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.segs__move {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.5rem;
  color: #d4d4d4;
  background-color: #262626;
  cursor: pointer;
}

.segs__move:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.segs__total {
  font-size: 0.8125rem;
  color: #a3a3a3;
}
</style>
