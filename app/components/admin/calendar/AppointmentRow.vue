<template>
  <div class="entry" :class="{ 'entry--past': isPast, 'entry--cancelled': isCancelled }">
    <NuxtLink class="entry__main" :to="entryDetailPath(entry)">
      <span class="entry__accent" :class="accentClass" />

      <span class="entry__text">
        <span class="entry__title">
          <span class="entry__name">{{ title }}</span>
          <span v-if="employeeBadge" class="entry__badge">{{ employeeBadge }}</span>
          <span v-if="isNew" class="entry__badge entry__badge--new">Neu</span>
          <span v-if="isLoyal" class="entry__badge entry__badge--loyal">Stamm</span>
        </span>
        <span class="entry__subtitle">{{ subtitle }}</span>
      </span>
    </NuxtLink>

    <div class="entry__side">
      <AppIconButton
        v-if="comment"
        label="Kommentar anzeigen"
        @click="emit('comment', comment)"
      >
        <AppIcon name="message" />
      </AppIconButton>

      <AppButton
        v-if="showPayButton"
        variant="primary"
        size="sm"
        :loading="!!(entry as Appointment).loading"
        @click="emit('pay', entry as Appointment)"
      >
        Bezahlt
      </AppButton>

      <span v-else class="entry__time">
        <span>{{ entryStartLabel(entry) }}</span>
        <span class="entry__time-end">{{ entryEndLabel(entry) }}</span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Appointment, PauseTime } from "~/types/booking";
import type { EmployeeLookup } from "~/utils/calendarEntries";
import { isLoyalCustomer, isNewCustomer } from "~/utils/customer";

const props = defineProps<{
  entry: Appointment | PauseTime;
  today: string;
  employeeLookup?: EmployeeLookup;
}>();

const emit = defineEmits<{
  pay: [Appointment];
  comment: [string];
}>();

const isPause = computed(() => isPauseEntry(props.entry));
const appointment = computed(() => props.entry as Appointment);
const isCancelled = computed(() => !isPause.value && !!appointment.value.cancelled);
const isPast = computed(() => isEntryInPast(props.entry, props.today));

const accentClass = computed(() => {
  if (isPause.value) return "entry__accent--pause";
  if (appointment.value.cancelled) return "entry__accent--cancelled";
  if (appointment.value.edited_duration) return "entry__accent--edited";
  return "entry__accent--default";
});

const title = computed(() => {
  if (isPause.value) return (props.entry as PauseTime).name || "Pause";
  const name = appointment.value.customer?.name || "Kunde";
  if (appointment.value.cancelled) return `${name} (Storniert)`;
  // Online-Buchung wartet noch auf die Anzahlung: Platz ist nur reserviert.
  if (appointment.value.deposit_status === "pending") return `${name} (Anzahlung offen)`;
  return name;
});

const subtitle = computed(() => {
  if (isPause.value) return "Blockierte Zeit";
  if (appointment.value.cancelled && appointment.value.cancelled_at) {
    return `Storniert am ${new Date(appointment.value.cancelled_at).toLocaleString("de-DE")}`;
  }
  const services = (appointment.value.services || []).map((service) => service.name).join(", ");
  const deposit = appointment.value.deposit_status === "paid" && appointment.value.deposit_amount
    ? ` · Anzahlung CHF ${appointment.value.deposit_amount} bezahlt`
    : "";
  return (services || "Keine Leistung hinterlegt") + entrySegmentSuffix(props.entry) + deposit;
});

// Auch bei Pausen zeigen, wem sie gehören (in "Alle" sonst nicht erkennbar).
const employeeBadge = computed(() => {
  const employee = isPause.value ? null : appointment.value.employee;
  if (employee) return employee.display_name || employee.name;
  const employeeId = isPause.value ? (props.entry as PauseTime).user_id : appointment.value.employee_id;
  const known = employeeId ? props.employeeLookup?.get(employeeId) : undefined;
  return known ? known.display_name || known.name : null;
});

const comment = computed(() => (isPause.value ? "" : appointment.value.customer?.comment || ""));
const isNew = computed(() => !isPause.value && isNewCustomer(appointment.value.customer));
const isLoyal = computed(() => !isPause.value && isLoyalCustomer(appointment.value.customer));

/** Bezahlen ist nur für abgelaufene, nicht stornierte und noch offene Termine sinnvoll. */
const showPayButton = computed(
  () =>
    !isPause.value &&
    isPast.value &&
    !appointment.value.cancelled &&
    !appointment.value.isPayed,
);
</script>

<style scoped>
.entry {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.25rem 0.375rem 0;
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.entry__main {
  display: flex;
  align-items: stretch;
  gap: 0.625rem;
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--tap-min, 44px);
  padding: 0.25rem 0;
  text-decoration: none;
}

.entry__accent {
  width: 0.1875rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

.entry__accent--default {
  background-color: var(--admin-gold, #8f6c3f);
}

.entry__accent--pause {
  background-color: #3b82f6;
}

.entry__accent--cancelled {
  background-color: #b91c1c;
}

.entry__accent--edited {
  background-color: #10b981;
}

.entry__text {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  justify-content: center;
  min-width: 0;
}

.entry__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.375rem;
  min-width: 0;
}

.entry__name {
  font-size: 0.9375rem;
  color: #f5f5f5;
  overflow-wrap: anywhere;
}

.entry--past .entry__name,
.entry--past .entry__subtitle {
  color: #7a7a7a;
}

.entry__badge {
  padding: 0.0625rem 0.3125rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #d4d4d4;
  background-color: #333;
  white-space: nowrap;
}

.entry__badge--new {
  color: #bfdbfe;
  background-color: rgba(37, 99, 235, 0.28);
}

.entry__badge--loyal {
  color: var(--admin-gold-bright, #d4a574);
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.entry__subtitle {
  font-size: 0.75rem;
  color: #8f8f8f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry__side {
  display: flex;
  align-items: center;
  gap: 0.125rem;
  flex-shrink: 0;
}

.entry__time {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-left: 0.25rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #e5e5e5;
}

.entry--past .entry__time {
  color: #7a7a7a;
}

.entry__time-end {
  font-size: 0.75rem;
  color: #8f8f8f;
}
</style>
