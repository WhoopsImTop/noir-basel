<template>
  <AppSheet
    :model-value="!!request"
    :title="request?.title || ''"
    :subtitle="request?.body"
    size="full"
    elevated
    @update:model-value="(open) => !open && abort()"
  >
    <template v-if="request">
      <p class="cd__hint">
        {{
          canCancel
            ? "Ausgewählte Termine werden storniert und die Kunden per E-Mail informiert."
            : "Die Termine bleiben bestehen – bitte mit den Kunden klären."
        }}
      </p>

      <AppButton
        v-if="canCancel && request.conflicts.length > 2"
        variant="ghost"
        size="sm"
        @click="toggleAll"
      >
        {{ allSelected ? "Keinen auswählen" : "Alle auswählen" }}
      </AppButton>

      <div class="cd__list">
        <template v-if="canCancel">
          <AppCheckRow
            v-for="conflict in request.conflicts"
            :key="conflict.id"
            :model-value="selected.includes(conflict.id)"
            :label="conflictLabel(conflict)"
            :hint="conflictHint(conflict)"
            @update:model-value="toggle(conflict.id, $event)"
          />
        </template>

        <div v-for="conflict in request.conflicts" v-else :key="conflict.id" class="cd__row">
          <span class="cd__label">{{ conflictLabel(conflict) }}</span>
          <span class="cd__row-hint">{{ conflictHint(conflict) }}</span>
        </div>
      </div>
    </template>

    <template #footer>
      <AppButton variant="secondary" @click="abort">Abbrechen</AppButton>
      <AppButton :variant="selected.length ? 'danger' : 'primary'" @click="proceed(selected)">
        {{ confirmLabel }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<script setup lang="ts">
import type { AppointmentConflict } from "~/types/booking";

const { request, proceed, abort } = useConflictPrompt();

const selected = ref<number[]>([]);

const canCancel = computed(() => request.value?.canCancel !== false);

// Standardmässig alle betroffenen Termine zum Stornieren vormerken.
watch(
  () => request.value?.id,
  () => {
    selected.value = canCancel.value ? (request.value?.conflicts ?? []).map((conflict) => conflict.id) : [];
  },
);

const allSelected = computed(
  () => !!request.value && selected.value.length === request.value.conflicts.length,
);

const showEmployee = computed(
  () => new Set((request.value?.conflicts ?? []).map((conflict) => conflict.employee_id)).size > 1,
);

const confirmLabel = computed(() => {
  const action = request.value?.actionLabel ?? "Speichern";
  if (selected.value.length === 0) return `${action}, Termine behalten`;
  return `${action} & ${selected.value.length} stornieren`;
});

const toggle = (id: number, checked: boolean) => {
  selected.value = checked
    ? [...selected.value, id]
    : selected.value.filter((selectedId) => selectedId !== id);
};

const toggleAll = () => {
  selected.value = allSelected.value ? [] : (request.value?.conflicts ?? []).map((conflict) => conflict.id);
};

const conflictLabel = (conflict: AppointmentConflict) => {
  const day = new Date(`${conflict.date}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${day} · ${conflict.time}–${conflict.end_time}`;
};

const conflictHint = (conflict: AppointmentConflict) =>
  [conflict.customer_name, conflict.services, showEmployee.value ? conflict.employee_name : null]
    .filter(Boolean)
    .join(" · ");
</script>

<style scoped>
.cd__hint {
  margin-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1.5;
  color: #a3a3a3;
}

.cd__list {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  margin-top: 0.25rem;
}

.cd__row {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding: 0.625rem 0;
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.cd__label {
  font-size: 0.875rem;
  color: #e5e5e5;
}

.cd__row-hint {
  font-size: 0.75rem;
  color: #8f8f8f;
}
</style>
