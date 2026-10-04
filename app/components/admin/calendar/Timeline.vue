<template>
  <div>
    <AppSkeleton v-if="loading && entries.length === 0" :lines="1" variant="card" label="Timeline wird geladen" />

    <EmptyState v-else-if="entries.length === 0" title="Keine Termine an diesem Tag" />

    <div v-else>
      <!-- Statt mehrere Spuren zwangsweise horizontal zu scrollen, lässt sich
           auf schmalen Screens eine einzelne Spur auswählen. -->
      <div v-if="lanes.length > 1" class="lane-picker">
        <button
          type="button"
          class="lane-picker__chip"
          :class="{ 'lane-picker__chip--active': activeLane === 'all' }"
          @click="activeLane = 'all'"
        >
          Alle ({{ lanes.length }})
        </button>
        <button
          v-for="lane in lanes"
          :key="lane.id"
          type="button"
          class="lane-picker__chip"
          :class="{ 'lane-picker__chip--active': activeLane === lane.id }"
          @click="activeLane = lane.id"
        >
          <span class="lane-picker__dot" :style="{ backgroundColor: lane.color }" />
          {{ lane.label }}
        </button>
      </div>

      <div class="tl">
        <div ref="scroller" class="tl__scroll">
          <div class="tl__inner" :style="innerStyle">
            <div class="tl__head" :style="gridStyle">
              <span />
              <div v-for="lane in visibleLanes" :key="`h-${lane.id}`" class="tl__head-lane">
                <span class="tl__head-dot" :style="{ backgroundColor: lane.color }" />
                <span class="tl__head-label">{{ lane.label }}</span>
              </div>
            </div>

            <div class="tl__body" :style="{ ...gridStyle, height: `${bodyHeight}px` }">
              <div class="tl__gutter">
                <span
                  v-for="mark in hourMarks"
                  :key="`g-${mark.minutes}`"
                  class="tl__hour"
                  :style="{ top: `${mark.top}px` }"
                >
                  {{ mark.label }}
                </span>
              </div>

              <div class="tl__overlay" aria-hidden="true">
                <span
                  v-for="mark in gridMarks"
                  :key="`m-${mark.minutes}`"
                  class="tl__line"
                  :class="{ 'tl__line--hour': mark.isHour }"
                  :style="{ top: `${mark.top}px` }"
                />
                <span v-if="nowTop !== null" class="tl__now" :style="{ top: `${nowTop}px` }">
                  <span class="tl__now-label">Jetzt</span>
                </span>
              </div>

              <div v-for="lane in visibleLanes" :key="`l-${lane.id}`" class="tl__lane">
                <button
                  v-for="event in eventsByLane.get(lane.id) || []"
                  :key="event.key"
                  type="button"
                  class="tl__event"
                  :class="{ 'tl__event--cancelled': event.cancelled }"
                  :style="eventStyle(event)"
                  @click="emit('open', event.entry)"
                >
                  <span class="tl__event-time">{{ event.timeLabel }}</span>
                  <span class="tl__event-title">{{ event.title }}</span>
                  <span v-if="event.height >= 56" class="tl__event-sub">{{ event.subtitle }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Appointment, PauseTime } from "~/types/booking";

const START_HOUR = 7;
const END_HOUR = 21;
const PX_PER_MINUTE = 1.6;
const GUTTER = 48;
const LANE_MIN_WIDTH = 118;
const MIN_EVENT_HEIGHT = 44;

const props = defineProps<{
  entries: (Appointment | PauseTime)[];
  selectedDate: string;
  today: string;
  loading?: boolean;
}>();

const emit = defineEmits<{ open: [Appointment | PauseTime] }>();

const scroller = ref<HTMLElement | null>(null);
const activeLane = ref<string>("all");

const startMinutes = START_HOUR * 60;
const endMinutes = END_HOUR * 60;
const bodyHeight = (endMinutes - startMinutes) * PX_PER_MINUTE;

const minutesToTop = (minutes: number) => (minutes - startMinutes) * PX_PER_MINUTE;

interface Lane {
  id: string;
  label: string;
  color: string;
}

const lanes = computed<Lane[]>(() => {
  const map = new Map<string, Lane>();

  for (const entry of props.entries) {
    const laneId = entryLaneId(entry);
    if (map.has(laneId)) continue;

    if (isPauseEntry(entry)) {
      if (!entry.user_id) {
        map.set(laneId, { id: laneId, label: "Pause", color: "#3b82f6" });
        continue;
      }
      const employee = props.entries
        .filter((candidate): candidate is Appointment => !isPauseEntry(candidate))
        .find((candidate) => (candidate.employee?.id ?? candidate.employee_id) === entry.user_id)
        ?.employee;
      map.set(laneId, {
        id: laneId,
        label: employee ? employeeLaneLabel(employee, entry.user_id) : `Barber #${entry.user_id}`,
        color: employeeLaneColor(entry.user_id),
      });
      continue;
    }

    const employeeId = entry.employee?.id ?? entry.employee_id;
    map.set(laneId, {
      id: laneId,
      label: employeeLaneLabel(entry.employee, employeeId),
      color: employeeLaneColor(employeeId),
    });
  }

  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "de"));
});

const visibleLanes = computed(() => {
  if (activeLane.value === "all") return lanes.value;
  const selected = lanes.value.find((lane) => lane.id === activeLane.value);
  return selected ? [selected] : lanes.value;
});

// Die Spurauswahl darf nicht auf einen Mitarbeiter zeigen, der heute nichts hat.
watch(lanes, (value) => {
  if (activeLane.value !== "all" && !value.some((lane) => lane.id === activeLane.value)) {
    activeLane.value = "all";
  }
});

const gridStyle = computed(() => ({
  gridTemplateColumns: `${GUTTER}px repeat(${Math.max(visibleLanes.value.length, 1)}, 1fr)`,
}));

/**
 * Die Mindestbreite erzwingt horizontales Scrollen nur, wenn mehrere Spuren
 * gleichzeitig sichtbar sind — bei einer Spur passt alles auf den Screen.
 */
const innerStyle = computed(() => ({
  minWidth: `${GUTTER + Math.max(visibleLanes.value.length, 1) * LANE_MIN_WIDTH}px`,
}));

const gridMarks = computed(() => {
  const marks: { minutes: number; top: number; isHour: boolean }[] = [];
  for (let minute = startMinutes; minute <= endMinutes; minute += 30) {
    marks.push({ minutes: minute, top: minutesToTop(minute), isHour: minute % 60 === 0 });
  }
  return marks;
});

const hourMarks = computed(() =>
  gridMarks.value
    .filter((mark) => mark.isHour)
    .map((mark) => ({ ...mark, label: formatMinutes(mark.minutes) })),
);

const nowTop = computed(() => {
  if (props.selectedDate !== props.today) return null;
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < startMinutes || minutes > endMinutes) return null;
  return minutesToTop(minutes);
});

interface TimelineEvent {
  key: string;
  entry: Appointment | PauseTime;
  laneId: string;
  title: string;
  subtitle: string;
  timeLabel: string;
  color: string;
  cancelled: boolean;
  top: number;
  height: number;
  column: number;
  columns: number;
}

const events = computed<TimelineEvent[]>(() => {
  const normalized = props.entries.map((entry) => ({
    entry,
    laneId: entryLaneId(entry),
    start: entryStartMinutes(entry),
    end: entryEndMinutes(entry),
  }));

  return normalized.map((item, index) => {
    // Überlappungen innerhalb einer Spur werden in Unterspalten aufgeteilt.
    const overlapping = normalized.filter(
      (other, otherIndex) =>
        otherIndex !== index &&
        other.laneId === item.laneId &&
        other.start < item.end &&
        other.end > item.start,
    );
    const column = normalized
      .filter(
        (other, otherIndex) =>
          otherIndex < index &&
          other.laneId === item.laneId &&
          other.start < item.end &&
          other.end > item.start,
      )
      .length;

    const clampedStart = Math.max(item.start, startMinutes);
    const clampedEnd = Math.min(item.end, endMinutes);
    const pause = isPauseEntry(item.entry);
    const appointment = item.entry as Appointment;
    const employeeId = pause ? item.entry.user_id : appointment.employee?.id ?? appointment.employee_id;

    return {
      key: entryKey(item.entry),
      entry: item.entry,
      laneId: item.laneId,
      title: pause
        ? (item.entry as PauseTime).name || "Pause"
        : `${appointment.customer?.name || "Kunde"}${appointment.cancelled ? " · Storniert" : ""}`,
      subtitle: pause
        ? "Blockierte Zeit"
        : (appointment.services || []).map((service) => service.name).join(", ") + entrySegmentSuffix(item.entry),
      timeLabel: `${entryStartLabel(item.entry)} – ${entryEndLabel(item.entry)}`,
      color: pause ? "#3b82f6" : employeeLaneColor(employeeId),
      cancelled: !pause && !!appointment.cancelled,
      top: minutesToTop(clampedStart),
      height: Math.max((clampedEnd - clampedStart) * PX_PER_MINUTE, MIN_EVENT_HEIGHT),
      column,
      columns: overlapping.length + 1,
    };
  });
});

const eventsByLane = computed(() => {
  const map = new Map<string, TimelineEvent[]>();
  for (const event of events.value) {
    const list = map.get(event.laneId) ?? [];
    list.push(event);
    map.set(event.laneId, list);
  }
  return map;
});

const eventStyle = (event: TimelineEvent) => ({
  top: `${event.top}px`,
  height: `${event.height}px`,
  left: `calc(${(event.column / event.columns) * 100}% + 2px)`,
  width: `calc(${100 / event.columns}% - 5px)`,
  borderLeftColor: event.color,
  backgroundColor: `${event.color}22`,
});

/** Beim Öffnen soll der relevante Teil des Tages sichtbar sein, nicht 07:00. */
const scrollToRelevantTime = () => {
  const element = scroller.value;
  if (!element) return;

  const target =
    nowTop.value ??
    (events.value.length > 0 ? Math.min(...events.value.map((event) => event.top)) : null);
  if (target === null) return;

  element.scrollTop = Math.max(0, target - 64);
};

onMounted(() => nextTick(scrollToRelevantTime));
watch(() => props.selectedDate, () => nextTick(scrollToRelevantTime));
</script>

<style scoped>
.lane-picker {
  display: flex;
  gap: 0.375rem;
  margin-bottom: 0.5rem;
  padding-bottom: 0.25rem;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.lane-picker::-webkit-scrollbar {
  display: none;
}

.lane-picker__chip {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  flex-shrink: 0;
  min-height: 2.375rem;
  padding-inline: 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 9999px;
  font-size: 0.75rem;
  color: #d4d4d4;
  background-color: #232323;
  scroll-snap-align: start;
  cursor: pointer;
}

.lane-picker__chip--active {
  border-color: var(--admin-gold, #8f6c3f);
  color: #fff;
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.lane-picker__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
}

.tl {
  overflow: hidden;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: rgba(23, 23, 23, 0.6);
}

.tl__scroll {
  max-height: 60dvh;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

.tl__inner {
  width: 100%;
}

.tl__head {
  position: sticky;
  top: 0;
  z-index: 3;
  display: grid;
  border-bottom: 1px solid var(--admin-border, #404040);
  background-color: #202020;
}

.tl__head-lane {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-width: 0;
  padding: 0.5rem 0.375rem;
}

.tl__head-dot {
  width: 0.5rem;
  height: 0.5rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

.tl__head-label {
  min-width: 0;
  font-size: 0.6875rem;
  font-weight: 500;
  color: #e5e5e5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tl__body {
  position: relative;
  display: grid;
  padding-block: 0.625rem;
}

.tl__gutter {
  position: relative;
}

.tl__hour {
  position: absolute;
  right: 0.375rem;
  transform: translateY(-50%);
  font-size: 0.625rem;
  font-variant-numeric: tabular-nums;
  color: #737373;
}

.tl__overlay {
  position: absolute;
  top: 0.625rem;
  right: 0;
  bottom: 0.625rem;
  left: 48px;
  pointer-events: none;
}

.tl__line {
  position: absolute;
  right: 0;
  left: 0;
  border-top: 1px solid rgba(64, 64, 64, 0.45);
}

.tl__line--hour {
  border-top-color: rgba(82, 82, 82, 0.8);
}

.tl__now {
  position: absolute;
  right: 0;
  left: 0;
  z-index: 2;
  border-top: 2px solid #ef4444;
}

.tl__now-label {
  position: absolute;
  top: -0.625rem;
  left: 0.25rem;
  padding: 0.0625rem 0.25rem;
  border-radius: 0.1875rem;
  font-size: 0.5625rem;
  color: #fff;
  background-color: #ef4444;
}

.tl__lane {
  position: relative;
  min-width: 0;
  border-left: 1px solid rgba(64, 64, 64, 0.4);
}

.tl__event {
  position: absolute;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 0.0625rem;
  overflow: hidden;
  padding: 0.3125rem 0.375rem;
  border: 1px solid rgba(64, 64, 64, 0.6);
  border-left-width: 3px;
  border-radius: 0.375rem;
  text-align: left;
  cursor: pointer;
}

.tl__event--cancelled {
  opacity: 0.5;
}

.tl__event:active {
  filter: brightness(1.2);
}

.tl__event-time {
  font-size: 0.625rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #f5f5f5;
  white-space: nowrap;
}

.tl__event-title {
  font-size: 0.75rem;
  color: #f5f5f5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tl__event-sub {
  font-size: 0.625rem;
  line-height: 1.25;
  color: #a3a3a3;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
