<template>
  <div class="esc">
    <div class="esc__month">
      <AppIconButton label="Vorheriger Monat" @click="shiftMonth(-1)">
        <AppIcon name="chevron-left" />
      </AppIconButton>
      <span class="esc__month-label">{{ monthLabel }}</span>
      <AppIconButton label="Nächster Monat" @click="shiftMonth(1)">
        <AppIcon name="chevron-right" />
      </AppIconButton>
    </div>

    <SegmentedControl
      v-if="editable"
      v-model="selectionMode"
      aria-label="Auswahl"
      :options="[
        { value: 'days', label: 'Einzelne Tage' },
        { value: 'range', label: 'Zeitraum' },
      ]"
    />

    <div class="esc__weekdays" aria-hidden="true">
      <span v-for="weekday in WEEKDAYS" :key="weekday">{{ weekday }}</span>
    </div>

    <AppSkeleton v-if="loading && days.size === 0" :lines="3" variant="card" label="Kalender wird geladen" />

    <div v-else class="esc__grid" role="grid" :aria-busy="loading ? 'true' : undefined">
      <button
        v-for="(cell, index) in cells"
        :key="cell.iso || `pad-${index}`"
        type="button"
        role="gridcell"
        class="esc__cell"
        :class="cellClass(cell.iso)"
        :disabled="!cell.iso || !isSelectable(cell.iso)"
        :aria-pressed="cell.iso && editable ? selected.has(cell.iso) : undefined"
        :aria-label="cell.iso ? cellAriaLabel(cell.iso) : undefined"
        @click="cell.iso && onDayClick(cell.iso)"
      >
        <template v-if="cell.iso">
          <span class="esc__num">{{ cell.day }}</span>
          <span class="esc__marks" aria-hidden="true">
            <span v-if="days.get(cell.iso)?.appointments" class="esc__mark esc__mark--appt" />
            <span v-if="days.get(cell.iso)?.pending_holiday" class="esc__mark esc__mark--pending" />
          </span>
        </template>
      </button>
    </div>

    <ul class="esc__legend">
      <li><span class="esc__swatch esc__swatch--work" />Arbeitstag</li>
      <li><span class="esc__swatch esc__swatch--off" />Frei</li>
      <li><span class="esc__swatch esc__swatch--extra" />Sonderarbeitstag</li>
      <li><span class="esc__swatch esc__swatch--holiday" />Urlaub</li>
      <li><span class="esc__mark esc__mark--appt" />Termine</li>
      <li><span class="esc__mark esc__mark--pending" />Antrag offen</li>
    </ul>

    <div v-if="editable && selected.size > 0" class="esc__panel">
      <p class="esc__summary">{{ selectionSummary }}</p>

      <div class="esc__times">
        <AppField v-model="workFrom" label="Von" type="time" @update:model-value="timesTouched = true" />
        <AppField v-model="workTo" label="Bis" type="time" @update:model-value="timesTouched = true" />
      </div>
      <p class="esc__hint">
        Arbeitszeit beim Freigeben – vorgeschlagen sind die üblichen Zeiten für diesen Wochentag.
      </p>

      <div class="esc__actions">
        <AppButton variant="secondary" :loading="busy === 'off'" :disabled="!!busy" @click="apply('off')">
          Frei machen
        </AppButton>
        <AppButton variant="primary" :loading="busy === 'work'" :disabled="!!busy" @click="apply('work')">
          Freigeben
        </AppButton>
      </div>
      <AppButton variant="ghost" size="sm" block :disabled="!!busy" @click="clearSelection">
        Auswahl aufheben
      </AppButton>
    </div>

    <p v-else-if="editable" class="esc__hint">
      Tage antippen, um sie frei zu machen oder als Arbeitstag freizugeben – auch mehrere auf einmal.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { EmployeeScheduleDay } from "~/types/booking";
import type { ScheduleChangePayload } from "~/composables/useBookingApi";

const props = withDefaults(
  defineProps<{
    employeeId: number | string;
    editable?: boolean;
  }>(),
  { editable: false },
);

const api = useBookingApi();
const toast = useToast();
const { askAboutConflicts } = useConflictPrompt();

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

const today = toIsoDate(new Date());
const cursor = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
const days = ref(new Map<string, EmployeeScheduleDay>());
const loading = ref(false);

const selectionMode = ref<"days" | "range">("days");
const selected = ref(new Set<string>());
const rangeStart = ref<string | null>(null);

const workFrom = ref("");
const workTo = ref("");
const timesTouched = ref(false);
const busy = ref<"work" | "off" | null>(null);

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString("de-DE", { month: "long", year: "numeric" }),
);

const cells = computed(() => {
  const year = cursor.value.getFullYear();
  const month = cursor.value.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startPad = (new Date(year, month, 1).getDay() + 6) % 7;
  const result: { iso: string | null; day: number | null }[] = [];

  for (let index = 0; index < startPad; index += 1) result.push({ iso: null, day: null });
  for (let day = 1; day <= daysInMonth; day += 1) {
    result.push({ iso: toIsoDate(new Date(year, month, day)), day });
  }
  return result;
});

const sortedSelection = computed(() => [...selected.value].sort());

const formatDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });

const selectionSummary = computed(() => {
  const list = sortedSelection.value;
  if (list.length === 1) return formatDay(list[0]!);
  const appointments = list.reduce((sum, iso) => sum + (days.value.get(iso)?.appointments ?? 0), 0);
  const range = `${formatDay(list[0]!)} – ${formatDay(list[list.length - 1]!)}`;
  return `${list.length} Tage · ${range}${appointments ? ` · ${appointments} Termin(e)` : ""}`;
});

const load = async () => {
  const year = cursor.value.getFullYear();
  const month = cursor.value.getMonth();
  const from = toIsoDate(new Date(year, month, 1));
  const to = toIsoDate(new Date(year, month + 1, 0));

  loading.value = true;
  try {
    const response = await api.getEmployeeSchedule(props.employeeId, from, to);
    const next = new Map(days.value);
    response.days.forEach((day) => next.set(day.date, day));
    days.value = next;
  } catch (error) {
    toast.fromError(error, "Kalender konnte nicht geladen werden.");
  } finally {
    loading.value = false;
  }
};

const shiftMonth = (delta: number) => {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + delta, 1);
};

watch(cursor, load);
watch(() => props.employeeId, () => {
  days.value = new Map();
  clearSelection();
  load();
});
onMounted(load);

/** Neu laden, z. B. nachdem der Wochenplan gespeichert wurde. */
const reload = () => {
  days.value = new Map();
  return load();
};
defineExpose({ reload });

const isSelectable = (iso: string) => props.editable && iso >= today;

const cellClass = (iso: string | null) => {
  if (!iso) return "esc__cell--pad";
  const day = days.value.get(iso);
  return {
    "esc__cell--work": day?.working && day.source === "weekly",
    "esc__cell--extra": day?.source === "work_day",
    "esc__cell--off": day && !day.working && day.source !== "holiday",
    "esc__cell--holiday": day?.source === "holiday",
    "esc__cell--past": iso < today,
    "esc__cell--today": iso === today,
    "esc__cell--selected": selected.value.has(iso),
    "esc__cell--range-start": rangeStart.value === iso,
  };
};

const cellAriaLabel = (iso: string) => {
  const day = days.value.get(iso);
  const status = !day
    ? ""
    : day.working
      ? `${day.source === "work_day" ? "Sonderarbeitstag" : "Arbeitstag"} ${day.from}–${day.to}`
      : day.source === "holiday"
        ? "Urlaub"
        : "Frei";
  const appointments = day?.appointments ? `, ${day.appointments} Termin(e)` : "";
  return `${formatDay(iso)}: ${status}${appointments}`;
};

const syncTimesWithSelection = () => {
  if (timesTouched.value) return;
  const first = sortedSelection.value[0];
  const day = first ? days.value.get(first) : undefined;
  workFrom.value = day?.default_from ?? "";
  workTo.value = day?.default_to ?? "";
};

const onDayClick = (iso: string) => {
  if (!isSelectable(iso)) return;
  const next = new Set(selected.value);

  if (selectionMode.value === "days") {
    if (next.has(iso)) next.delete(iso);
    else next.add(iso);
  } else if (!rangeStart.value) {
    // Erster Tipp: Startpunkt; der zweite Tipp füllt den Zeitraum.
    rangeStart.value = iso;
    next.add(iso);
  } else {
    const [start, end] = [rangeStart.value, iso].sort() as [string, string];
    for (let day = new Date(`${start}T12:00:00`); toIsoDate(day) <= end; day.setDate(day.getDate() + 1)) {
      next.add(toIsoDate(day));
    }
    rangeStart.value = null;
  }

  selected.value = next;
  syncTimesWithSelection();
};

watch(selectionMode, () => {
  rangeStart.value = null;
});

function clearSelection() {
  selected.value = new Set();
  rangeStart.value = null;
  timesTouched.value = false;
}

const apply = async (action: "work" | "off") => {
  const dates = sortedSelection.value;
  if (dates.length === 0) return;

  if (action === "work" && timesTouched.value && (!workFrom.value || !workTo.value || workTo.value <= workFrom.value)) {
    toast.error("Die Endzeit muss nach der Startzeit liegen.", "Zeiten prüfen");
    return;
  }

  // Ohne geänderte Zeiten nimmt das Backend je Tag die üblichen Zeiten des Wochentags.
  const payload: ScheduleChangePayload = {
    dates,
    action,
    ...(action === "work" && timesTouched.value ? { from: workFrom.value, to: workTo.value } : {}),
  };

  busy.value = action;
  try {
    const { conflicts } = await api.getEmployeeScheduleConflicts(props.employeeId, payload);

    if (conflicts.length > 0) {
      const cancelIds = await askAboutConflicts({
        title: `${conflicts.length} Termin(e) betroffen`,
        body:
          action === "off"
            ? "An den gewählten Tagen sind schon Termine gebucht."
            : "Diese Termine liegen ausserhalb der neuen Arbeitszeit.",
        conflicts,
        actionLabel: action === "off" ? "Frei machen" : "Freigeben",
      });
      if (cancelIds === null) return;
      payload.cancel_appointment_ids = cancelIds;
    }

    const response = await api.updateEmployeeSchedule(props.employeeId, payload);
    const next = new Map(days.value);
    response.days.forEach((day) => next.set(day.date, day));
    days.value = next;
    clearSelection();

    const what = action === "off" ? "frei gemacht" : "freigegeben";
    const cancelled = response.cancelled ? ` · ${response.cancelled} Termin(e) storniert` : "";
    toast.success(`${dates.length === 1 ? "Tag" : `${dates.length} Tage`} ${what}${cancelled}.`);
  } catch (error) {
    toast.fromError(error, "Änderung konnte nicht gespeichert werden.");
  } finally {
    busy.value = null;
  }
};
</script>

<style scoped>
.esc {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.esc__month {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.esc__month-label {
  font-size: 0.9375rem;
  font-weight: 500;
  color: #e5e5e5;
  text-transform: capitalize;
}

.esc__weekdays,
.esc__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.1875rem;
}

.esc__weekdays span {
  text-align: center;
  font-size: 0.625rem;
  text-transform: uppercase;
  color: #737373;
}

.esc__cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.125rem;
  min-height: var(--tap-min, 44px);
  border: 1px solid transparent;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #e5e5e5;
  background-color: #262626;
  cursor: pointer;
}

.esc__cell:disabled {
  cursor: default;
}

.esc__cell--pad {
  visibility: hidden;
}

/* Freie Tage dunkler, damit Arbeitstage auf einen Blick erkennbar sind. */
.esc__cell--off {
  color: #6b6b6b;
  background-color: #0f0f0f;
}

.esc__cell--holiday {
  color: #93c5fd;
  background-color: rgba(30, 64, 175, 0.28);
}

.esc__cell--extra {
  border-color: rgba(16, 185, 129, 0.75);
  color: #a7f3d0;
  background-color: rgba(16, 185, 129, 0.16);
}

.esc__cell--past {
  opacity: 0.45;
}

.esc__cell--today {
  box-shadow: inset 0 0 0 1px #e5e5e5;
}

.esc__cell--selected {
  border-color: transparent;
  color: #fff;
  font-weight: 600;
  background-color: var(--admin-gold, #8f6c3f);
}

.esc__cell--range-start {
  box-shadow: 0 0 0 2px var(--admin-gold, #8f6c3f);
}

.esc__marks {
  display: flex;
  gap: 0.1875rem;
  height: 0.3125rem;
}

.esc__mark {
  display: inline-block;
  width: 0.3125rem;
  height: 0.3125rem;
  border-radius: 999px;
}

.esc__mark--appt {
  background-color: #d4d4d4;
}

.esc__mark--pending {
  background-color: #f59e0b;
}

.esc__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.875rem;
}

.esc__legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.6875rem;
  color: #8f8f8f;
}

.esc__swatch {
  width: 0.75rem;
  height: 0.75rem;
  border: 1px solid transparent;
  border-radius: 0.1875rem;
}

.esc__swatch--work {
  background-color: #262626;
  border-color: #404040;
}

.esc__swatch--off {
  background-color: #0f0f0f;
  border-color: #2f2f2f;
}

.esc__swatch--extra {
  background-color: rgba(16, 185, 129, 0.16);
  border-color: rgba(16, 185, 129, 0.75);
}

.esc__swatch--holiday {
  background-color: rgba(30, 64, 175, 0.5);
}

.esc__panel {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
}

.esc__summary {
  font-size: 0.875rem;
  color: #e5e5e5;
}

.esc__times,
.esc__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.esc__hint {
  font-size: 0.6875rem;
  line-height: 1.5;
  color: #737373;
}
</style>
