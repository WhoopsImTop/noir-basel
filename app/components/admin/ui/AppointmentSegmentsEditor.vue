<template>
  <div class="aseg">
    <AppSwitch
      :model-value="enabled"
      :label="switchLabel"
      :hint="switchHint"
      @update:model-value="setEnabled"
    />

    <template v-if="enabled">
      <div
        v-for="(segment, index) in modelValue"
        :key="index"
        class="aseg__row"
        :class="{ 'aseg__row--gap': segment.is_gap }"
      >
        <div class="aseg__head">
          <span class="aseg__index">{{ index + 1 }}</span>
          <span class="aseg__time">{{ timeRanges[index] }}</span>
          <div class="aseg__actions">
            <button
              type="button"
              class="aseg__move"
              :disabled="index === 0"
              aria-label="Phase nach oben verschieben"
              @click="move(index, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              class="aseg__move"
              :disabled="index === modelValue.length - 1"
              aria-label="Phase nach unten verschieben"
              @click="move(index, 1)"
            >
              ↓
            </button>
            <AppIconButton
              label="Phase entfernen"
              danger
              :disabled="modelValue.length <= 1"
              @click="removeSegment(index)"
            >
              <AppIcon name="trash" />
            </AppIconButton>
          </div>
        </div>

        <div class="aseg__fields">
          <AppField
            :model-value="segment.label ?? ''"
            label="Bezeichnung"
            placeholder="z. B. Einwirkzeit, Auswaschen"
            @update:model-value="updateSegment(index, 'label', $event)"
          />
          <AppField
            :model-value="segment.duration_minutes"
            label="Dauer (Min)"
            type="number"
            inputmode="numeric"
            min="1"
            @update:model-value="updateSegment(index, 'duration_minutes', $event)"
          />
        </div>

        <SegmentedControl
          :model-value="segment.is_gap ? 'gap' : 'active'"
          aria-label="Phasentyp"
          :options="[
            { value: 'active', label: 'Aktiv' },
            { value: 'gap', label: 'Pause' },
          ]"
          @update:model-value="updateSegment(index, 'is_gap', $event === 'gap')"
        />

        <AppSelect
          v-if="!segment.is_gap && employees.length > 0"
          :model-value="segment.employee_id ?? ''"
          label="Mitarbeiter dieser Phase"
          numeric
          :placeholder="defaultEmployeeLabel"
          :options="employees"
          @update:model-value="updateSegment(index, 'employee_id', $event === '' ? null : $event)"
        />
        <p v-else-if="segment.is_gap" class="aseg__gap-hint">
          In dieser Pause ist niemand gebunden – der Mitarbeiter kann andere Kunden bedienen.
        </p>
      </div>

      <AppButton variant="secondary" type="button" @click="addSegment">Phase hinzufügen</AppButton>

      <p class="aseg__total">Gesamtdauer: {{ total }} Min.<span v-if="endTime"> · Ende {{ endTime }}</span></p>
    </template>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  /** Vorschlag, mit dem die Phasen beim Einschalten befüllt werden. */
  seed: { type: Array, default: () => [] },
  employees: { type: Array, default: () => [] },
  defaultEmployeeLabel: { type: String, default: "Wie Hauptmitarbeiter" },
  startTime: { type: String, default: "" },
  switchLabel: { type: String, default: "Phasen & Mitarbeiter festlegen" },
  switchHint: {
    type: String,
    default: "Einwirkzeit, Pausen und einzelne Phasen individuell planen – jede Phase kann einem anderen Mitarbeiter zugewiesen werden.",
  },
});

const emit = defineEmits(["update:modelValue"]);

const enabled = computed(() => props.modelValue.length > 0);

const total = computed(() =>
  props.modelValue.reduce((sum, segment) => sum + Number(segment.duration_minutes || 0), 0),
);

const toMinutes = (time) => {
  const [hours, minutes] = String(time || "").split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

const formatMinutes = (value) => {
  const wrapped = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
};

const timeRanges = computed(() => {
  let cursor = toMinutes(props.startTime);
  return props.modelValue.map((segment) => {
    const start = cursor;
    cursor += Number(segment.duration_minutes || 0);
    return props.startTime ? `${formatMinutes(start)} – ${formatMinutes(cursor)}` : `${Number(segment.duration_minutes || 0)} Min`;
  });
});

const endTime = computed(() =>
  props.startTime ? formatMinutes(toMinutes(props.startTime) + total.value) : "",
);

const cloneSeed = () =>
  props.seed.map((segment) => ({
    duration_minutes: segment.duration_minutes,
    is_gap: !!segment.is_gap,
    label: segment.label ?? "",
    employee_id: segment.employee_id ?? null,
  }));

const setEnabled = (value) => {
  if (!value) {
    emit("update:modelValue", []);
    return;
  }
  const seeded = cloneSeed();
  emit("update:modelValue", seeded.length ? seeded : [{ duration_minutes: 30, is_gap: false, label: "", employee_id: null }]);
};

const updateSegment = (index, key, value) => {
  const next = props.modelValue.map((segment, i) => {
    if (i !== index) return segment;
    const updated = { ...segment, [key]: value };
    // Eine Pause hat keinen zuständigen Mitarbeiter.
    if (key === "is_gap" && value) updated.employee_id = null;
    return updated;
  });
  emit("update:modelValue", next);
};

const addSegment = () => {
  emit("update:modelValue", [
    ...props.modelValue,
    { duration_minutes: 15, is_gap: false, label: "", employee_id: null },
  ]);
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
.aseg {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.aseg__row {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.75rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-left: 3px solid var(--admin-gold, #8f6c3f);
  border-radius: 0.625rem;
  background-color: rgba(38, 38, 38, 0.6);
}

.aseg__row--gap {
  border-left-color: #3b82f6;
  border-style: dashed;
  border-left-style: solid;
}

.aseg__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.aseg__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  font-size: 0.6875rem;
  color: #d4d4d4;
  background-color: #333;
}

.aseg__time {
  flex: 1 1 auto;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #e5e5e5;
}

.aseg__actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.aseg__move {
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

.aseg__move:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.aseg__fields {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 0.5rem;
}

.aseg__gap-hint {
  font-size: 0.75rem;
  color: #8f8f8f;
}

.aseg__total {
  font-size: 0.8125rem;
  color: #a3a3a3;
}
</style>
