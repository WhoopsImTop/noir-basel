<template>
  <div ref="root" class="month">
    <div class="month__bar">
      <AppIconButton label="Vorheriger Monat" @click="emit('prev')">
        <AppIcon name="chevron-left" />
      </AppIconButton>

      <button type="button" class="month__label" @click="emit('today')">
        <span>{{ MONTH_NAMES[month] }} {{ year }}</span>
        <span v-if="!showsToday" class="month__today-hint">Heute</span>
      </button>

      <AppIconButton label="Nächster Monat" @click="emit('next')">
        <AppIcon name="chevron-right" />
      </AppIconButton>
    </div>

    <div class="month__weekdays" aria-hidden="true">
      <span v-for="weekday in WEEKDAYS" :key="weekday">{{ weekday }}</span>
    </div>

    <div class="month__grid" role="grid" :aria-busy="loading ? 'true' : undefined">
      <span v-for="pad in leadingPad" :key="`pad-${pad}`" />

      <button
        v-for="cell in cells"
        :key="cell.date"
        type="button"
        role="gridcell"
        class="month__cell"
        :class="{
          'month__cell--selected': cell.date === selectedDate,
          'month__cell--today': cell.isToday,
          'month__cell--holiday': holidayDates?.get(cell.date) === 'holiday',
          'month__cell--closure': holidayDates?.get(cell.date) === 'closure',
        }"
        :aria-pressed="cell.date === selectedDate"
        :aria-label="cell.label"
        @click="onSelect(cell.date)"
      >
        <span class="month__day">{{ cell.day }}</span>
        <span class="month__dot" :class="{ 'month__dot--visible': markedDates.has(cell.date) }" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const MONTH_NAMES = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

const props = defineProps<{
  month: number;
  year: number;
  selectedDate: string;
  today: string;
  markedDates: Set<string>;
  loading?: boolean;
  /** Tage mit Urlaub ("holiday") oder Betriebsferien ("closure"). */
  holidayDates?: Map<string, "holiday" | "closure">;
}>();

const emit = defineEmits<{
  select: [string];
  prev: [];
  next: [];
  today: [];
}>();

const root = ref<HTMLElement | null>(null);
const { vibrate } = useHaptics();

const daysInMonth = computed(() => new Date(props.year, props.month + 1, 0).getDate());

// Montag als erster Wochentag: getDay() liefert 0 für Sonntag.
const leadingPad = computed(() => (new Date(props.year, props.month, 1).getDay() || 7) - 1);

const cells = computed(() =>
  Array.from({ length: daysInMonth.value }, (_, index) => {
    const day = index + 1;
    const date = toIsoDate(new Date(props.year, props.month, day));
    return {
      day,
      date,
      isToday: date === props.today,
      label: new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    };
  }),
);

const showsToday = computed(() => {
  const todayDate = new Date(`${props.today}T12:00:00`);
  return todayDate.getMonth() === props.month && todayDate.getFullYear() === props.year;
});

const onSelect = (date: string) => {
  vibrate("tap");
  emit("select", date);
};

useSwipe(root, {
  onLeft: () => emit("next"),
  onRight: () => emit("prev"),
});
</script>

<style scoped>
.month {
  touch-action: pan-y;
}

.month__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.month__label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
  min-height: var(--tap-min, 44px);
  padding-inline: 0.75rem;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: #e5e5e5;
  background: transparent;
  cursor: pointer;
}

.month__today-hint {
  font-size: 0.625rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--admin-gold-bright, #d4a574);
}

.month__weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-top: 0.5rem;
  padding-bottom: 0.375rem;
  border-bottom: 1px solid var(--admin-border, #404040);
}

.month__weekdays span {
  text-align: center;
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  color: #8f8f8f;
}

.month__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.125rem;
  margin-top: 0.25rem;
}

.month__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1875rem;
  min-height: 2.875rem;
  padding: 0;
  border: none;
  border-radius: 0.5rem;
  background: transparent;
  cursor: pointer;
}

.month__day {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  font-size: 0.875rem;
  color: #d4d4d4;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.month__cell--today .month__day {
  border: 1px solid var(--admin-gold, #8f6c3f);
  font-weight: 600;
  color: var(--admin-gold-bright, #d4a574);
}

.month__cell--selected .month__day {
  border-color: transparent;
  color: #fff;
  background-color: var(--admin-gold, #8f6c3f);
  font-weight: 600;
}

.month__cell:active:not(.month__cell--selected) .month__day {
  background-color: rgba(255, 255, 255, 0.07);
}

.month__dot {
  width: 0.3125rem;
  height: 0.3125rem;
  border-radius: 9999px;
  background-color: transparent;
}

.month__dot--visible {
  background-color: #8f8f8f;
}

/* Urlaub: dezenter Strich unten, Betriebsferien: getönter Tag. */
.month__cell--holiday .month__day {
  text-decoration: underline;
  text-decoration-color: #60a5fa;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}

.month__cell--closure {
  background-color: rgba(59, 130, 246, 0.16);
}

.month__cell--selected .month__dot--visible {
  background-color: var(--admin-gold-bright, #d4a574);
}
</style>
