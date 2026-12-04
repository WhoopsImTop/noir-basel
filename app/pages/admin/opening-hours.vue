<template>
  <div class="admin-page">
    <PageHeader
      :title="isAdmin ? 'Zeiten & Urlaub' : 'Mein Urlaub'"
      :subtitle="isAdmin ? 'Öffnungszeiten pflegen und Anträge freigeben' : 'Von- und Bis-Tag antippen, dann Antrag senden'"
    />

    <div class="oh">
      <AppSection v-if="isAdmin" title="Öffnungszeiten">
        <AppSkeleton v-if="loadingHours" :lines="3" variant="card" label="Öffnungszeiten werden geladen" />

        <template v-else>
          <div v-for="hour in openingHours" :key="hour.id" class="oh__day">
            <button
              type="button"
              class="oh__day-head"
              :aria-expanded="expandedDay === hour.id"
              @click="expandedDay = expandedDay === hour.id ? null : hour.id"
            >
              <span class="oh__day-name">{{ hour.day }}</span>
              <span class="oh__day-summary" :class="{ 'oh__day-summary--closed': hour.off_day }">
                {{ hour.off_day ? "Geschlossen" : `${hour.from || "—"} – ${hour.to || "—"}` }}
              </span>
              <span class="oh__day-chevron" :class="{ 'oh__day-chevron--open': expandedDay === hour.id }">
                <AppIcon name="chevron-right" />
              </span>
            </button>

            <div v-if="expandedDay === hour.id" class="oh__day-body">
              <div class="oh__grid">
                <AppField v-model="hour.from" label="Von" type="time" :disabled="hour.off_day" />
                <AppField v-model="hour.to" label="Bis" type="time" :disabled="hour.off_day" />
              </div>
              <AppSwitch v-model="hour.off_day" label="Geschlossen" hint="Der Tag wird für Buchungen gesperrt." />
            </div>
          </div>

          <AppButton variant="primary" block :loading="savingHours" @click="saveOpeningHours">
            Öffnungszeiten speichern
          </AppButton>
        </template>
      </AppSection>

      <AppSection :title="isAdmin ? 'Urlaub' : 'Urlaubsantrag'">
        <AppSelect
          v-if="isAdmin"
          :model-value="filterEmployeeId"
          label="Mitarbeiter"
          placeholder="Alle Mitarbeiter"
          :options="employees.map((employee) => ({
            value: String(employee.id),
            label: employee.staff_name || employee.display_name || employee.name,
          }))"
          @update:model-value="onFilterChange(String($event))"
        />

        <div class="oh__month">
          <AppIconButton label="Vorheriger Monat" @click="shiftCalendarMonth(-1)">
            <AppIcon name="chevron-left" />
          </AppIconButton>
          <span class="oh__month-label">{{ calendarMonthLabel }}</span>
          <AppIconButton label="Nächster Monat" @click="shiftCalendarMonth(1)">
            <AppIcon name="chevron-right" />
          </AppIconButton>
        </div>

        <div class="oh__weekdays" aria-hidden="true">
          <span v-for="weekday in WEEKDAYS" :key="weekday">{{ weekday }}</span>
        </div>

        <div class="oh__cal" role="grid">
          <button
            v-for="(cell, index) in calendarCells"
            :key="`${cell.iso || 'empty'}-${index}`"
            type="button"
            role="gridcell"
            class="oh__cell"
            :class="dayCellClass(cell)"
            :disabled="!cell.iso"
            :aria-pressed="cell.iso ? isInSelection(cell.iso) : undefined"
            @click="cell.iso && onCalendarDayClick(cell.iso)"
          >
            <span v-if="cell.iso">{{ cell.day }}</span>
          </button>
        </div>

        <ul class="oh__legend">
          <li><span class="oh__dot oh__dot--pending" />Ausstehend</li>
          <li><span class="oh__dot oh__dot--approved" />Genehmigt</li>
          <li><span class="oh__dot oh__dot--rejected" />Abgelehnt</li>
          <li><span class="oh__dot oh__dot--selected" />Auswahl</li>
        </ul>

        <div class="oh__grid">
          <AppField v-model="fromDate" label="Von" type="date" />
          <AppField v-model="toDate" label="Bis" type="date" />
        </div>

        <AppSwitch
          v-if="isAdmin"
          v-model="companyClosure"
          label="Betriebsferien"
          hint="Alle Mitarbeiter haben frei und der Salon ist geschlossen – Online-Buchungen sind in dieser Zeit gesperrt."
        />

        <p v-if="needsEmployeePick" class="oh__hint">
          Zum Eintragen bitte oben einen Mitarbeiter wählen.
        </p>

        <div class="oh__actions">
          <AppButton v-if="fromDate" variant="ghost" @click="clearHolidaySelection">Auswahl leeren</AppButton>
          <AppButton
            variant="primary"
            :disabled="!fromDate || needsEmployeePick"
            :loading="savingHoliday"
            @click="saveHoliday"
          >
            {{ companyClosure ? "Betriebsferien speichern" : isAdmin ? "Urlaub speichern" : "Antrag senden" }}
          </AppButton>
        </div>
      </AppSection>

      <AppSection :title="isAdmin ? 'Offene Anträge & kommende Tage' : 'Meine Anträge'" flush>
        <AppSkeleton v-if="loadingHolidays" :lines="2" variant="card" label="Urlaube werden geladen" />

        <EmptyState
          v-else-if="personalHolidays.length === 0 && closureEntries.length === 0"
          title="Keine offenen oder kommenden Urlaubstage"
          body="Über den Kalender oben lassen sich neue Tage eintragen."
        />

        <template v-else>
          <ListRow
            v-for="closure in closureEntries"
            :key="`closure-${closure.group}`"
            :title="closure.title"
            :subtitle="closure.subtitle"
          >
            <template #trailing>
              <AppIconButton
                v-if="isAdmin"
                label="Betriebsferien löschen"
                danger
                :disabled="busyHolidayId === closure.firstId"
                @click="deleteClosure(closure)"
              >
                <AppIcon name="trash" />
              </AppIconButton>
            </template>
          </ListRow>
          <ListRow
            v-for="holiday in personalHolidays"
            :key="holiday.id"
            :title="formatDay(holiday.date)"
            :subtitle="holidaySubtitle(holiday)"
          >
            <template #trailing>
              <AppIconButton
                v-if="isAdmin && holiday.status === 'pending'"
                label="Genehmigen"
                :disabled="busyHolidayId === holiday.id"
                @click="approveHoliday(holiday.id)"
              >
                <AppIcon name="check" :stroke-width="2.2" />
              </AppIconButton>
              <AppIconButton
                v-if="isAdmin && holiday.status === 'pending'"
                label="Ablehnen"
                danger
                :disabled="busyHolidayId === holiday.id"
                @click="rejectHoliday(holiday.id)"
              >
                <AppIcon name="close" :stroke-width="2.2" />
              </AppIconButton>
              <AppIconButton
                label="Urlaubstag löschen"
                danger
                :disabled="busyHolidayId === holiday.id"
                @click="deleteHoliday(holiday.id)"
              >
                <AppIcon name="trash" />
              </AppIconButton>
            </template>
          </ListRow>
        </template>
      </AppSection>
    </div>

    <AppSheet
      v-model="conflictSheetOpen"
      title="Terminkonflikte"
      subtitle="Diese Termine liegen im gewählten Urlaub."
      size="full"
    >
      <div class="oh__conflicts">
        <AppCheckRow
          v-for="appointment in conflictingAppointments || []"
          :key="appointment.id"
          v-model="appointment.selected"
          :label="`${formatDay(appointment.date)} um ${String(appointment.time).slice(0, 5)} Uhr${appointment.employee ? ` · ${appointment.employee.display_name || appointment.employee.name}` : ''}`"
          :hint="appointment.customer?.name"
        />
      </div>

      <template #footer>
        <AppButton variant="secondary" @click="conflictSheetOpen = false">Behalten</AppButton>
        <AppButton variant="danger" :loading="cancelling" @click="cancelSelectedAppointments">
          Stornieren
        </AppButton>
      </template>
    </AppSheet>
  </div>
</template>

<script setup>
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin } = useAuth();

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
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

const calendarCursor = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

const openingHours = ref([]);
const expandedDay = ref(null);
const loadingHours = ref(true);
const savingHours = ref(false);

const employees = ref([]);
const filterEmployeeId = ref("");
const holidays = ref([]);
const loadingHolidays = ref(true);
const savingHoliday = ref(false);
const busyHolidayId = ref(null);

const conflictingAppointments = ref(null);
const conflictSheetOpen = ref(false);
const cancelling = ref(false);

const fromDate = ref("");
const toDate = ref("");

const isoOf = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : toIsoDate(parsed);
};

const today = toIsoDate(new Date());

const calendarMonthLabel = computed(
  () => `${MONTH_NAMES[calendarCursor.value.getMonth()]} ${calendarCursor.value.getFullYear()}`,
);

const companyClosure = ref(false);

const needsEmployeePick = computed(
  () => isAdmin.value && !companyClosure.value && !filterEmployeeId.value && employees.value.length > 1,
);

/** Eigener Urlaub (ohne Betriebsferien) – Betriebsferien werden darunter zusammengefasst. */
const personalHolidays = computed(() => actionHolidays.value.filter((holiday) => !holiday.closure_group));

const closureEntries = computed(() => {
  const groups = new Map();
  for (const holiday of holidays.value) {
    if (!holiday.closure_group) continue;
    const day = isoOf(holiday.date);
    if (!day) continue;
    const group = groups.get(holiday.closure_group) ?? { group: holiday.closure_group, firstId: holiday.id, days: new Set(), people: new Set() };
    group.days.add(day);
    group.people.add(holiday.user_id);
    groups.set(holiday.closure_group, group);
  }
  return [...groups.values()]
    .map((group) => {
      const days = [...group.days].sort();
      return { ...group, from: days[0], to: days[days.length - 1] };
    })
    .filter((group) => group.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((group) => ({
      ...group,
      title: group.from === group.to ? formatDay(group.from) : `${formatDay(group.from)} – ${formatDay(group.to)}`,
      subtitle: `Betriebsferien · ${group.people.size} Mitarbeiter`,
    }));
});

const holidayByDate = computed(() => {
  const map = new Map();
  for (const holiday of holidays.value) {
    const key = isoOf(holiday.date);
    if (!key) continue;
    const existing = map.get(key);
    if (!existing || holiday.status === "approved" || existing.status === "rejected") {
      map.set(key, holiday);
    }
  }
  return map;
});

/** Kommende Tage plus alle offenen Anträge — auch wenn sie in der Vergangenheit liegen. */
const actionHolidays = computed(() =>
  holidays.value
    .filter((holiday) => {
      const date = isoOf(holiday.date ?? holiday.from_date);
      if (!date) return false;
      return holiday.status === "pending" || date >= today;
    })
    .sort((a, b) => String(a.date).localeCompare(String(b.date))),
);

const calendarCells = computed(() => {
  const year = calendarCursor.value.getFullYear();
  const month = calendarCursor.value.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startPad = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [];

  for (let index = 0; index < startPad; index += 1) {
    cells.push({ iso: null, day: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ iso: toIsoDate(new Date(year, month, day)), day });
  }
  return cells;
});

const formatDay = (value) => {
  const iso = isoOf(value);
  if (!iso) return "—";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
};

const statusLabel = (status) => {
  if (status === "pending") return "Ausstehend";
  if (status === "approved") return "Genehmigt";
  if (status === "rejected") return "Abgelehnt";
  return status || "";
};

const holidaySubtitle = (holiday) => {
  const parts = [statusLabel(holiday.status)];
  if (isAdmin.value && holiday.user) {
    parts.push(holiday.user.display_name || holiday.user.name);
  }
  return parts.filter(Boolean).join(" · ");
};

const isInSelection = (iso) => {
  if (!fromDate.value || !iso) return false;
  return iso >= fromDate.value && iso <= (toDate.value || fromDate.value);
};

const dayCellClass = (cell) => {
  if (!cell.iso) return "oh__cell--empty";
  if (isInSelection(cell.iso)) return "oh__cell--selected";

  const status = holidayByDate.value.get(cell.iso)?.status;
  if (status === "approved") return "oh__cell--approved";
  if (status === "pending") return "oh__cell--pending";
  if (status === "rejected") return "oh__cell--rejected";
  if (cell.iso === today) return "oh__cell--today";
  return "";
};

const shiftCalendarMonth = (delta) => {
  const cursor = calendarCursor.value;
  calendarCursor.value = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
};

const onCalendarDayClick = (iso) => {
  if (!fromDate.value || (fromDate.value && toDate.value)) {
    fromDate.value = iso;
    toDate.value = "";
    return;
  }
  if (iso < fromDate.value) {
    toDate.value = fromDate.value;
    fromDate.value = iso;
    return;
  }
  toDate.value = iso;
};

const clearHolidaySelection = () => {
  fromDate.value = "";
  toDate.value = "";
};

const fetchOpeningHours = async () => {
  if (!isAdmin.value) {
    loadingHours.value = false;
    return;
  }
  try {
    const data = await api.getBusinessHours();
    data.forEach((item) => {
      item.off_day = Boolean(item.off_day);
    });
    if (data.length > 0) {
      openingHours.value = data;
    }
  } catch {
    // Ohne Shop-Zeiten bleibt der Urlaubsteil der Seite nutzbar.
  } finally {
    loadingHours.value = false;
  }
};

const saveOpeningHours = async () => {
  savingHours.value = true;
  try {
    const payload = openingHours.value.map((item) => ({ ...item, off_day: Number(item.off_day) }));
    const data = await api.saveBusinessHours(payload);
    data.forEach((item) => {
      item.off_day = Boolean(item.off_day);
    });
    openingHours.value = data;
    toast.success("Öffnungszeiten gespeichert.");
  } catch (error) {
    toast.fromError(error, "Öffnungszeiten konnten nicht gespeichert werden.");
  } finally {
    savingHours.value = false;
  }
};

const fetchEmployees = async () => {
  if (!isAdmin.value) return;
  try {
    employees.value = await api.getEmployees();
  } catch {
    employees.value = [];
  }
};

const fetchHolidays = async () => {
  loadingHolidays.value = true;
  try {
    const options = {};
    if (isAdmin.value && filterEmployeeId.value) {
      options.user_id = Number(filterEmployeeId.value);
    }
    holidays.value = await api.getHolidays(options);
  } catch (error) {
    toast.fromError(error, "Urlaube konnten nicht geladen werden.");
  } finally {
    loadingHolidays.value = false;
  }
};

const onFilterChange = async (value) => {
  filterEmployeeId.value = value;
  clearHolidaySelection();
  await fetchHolidays();
};

const saveHoliday = async () => {
  if (!fromDate.value) return;
  if (needsEmployeePick.value) {
    toast.info("Bitte zuerst einen Mitarbeiter wählen.");
    return;
  }

  if (companyClosure.value) {
    const range = toDate.value && toDate.value !== fromDate.value
      ? `${formatDay(fromDate.value)} – ${formatDay(toDate.value)}`
      : formatDay(fromDate.value);
    const ok = await confirm({
      title: "Betriebsferien eintragen?",
      body: `${range}: Alle aktiven Mitarbeiter bekommen Urlaub, Online-Buchungen sind gesperrt. Bestehende Termine werden danach angezeigt.`,
      confirmLabel: "Eintragen",
    });
    if (!ok) return;
  }

  savingHoliday.value = true;
  try {
    const options = companyClosure.value
      ? { all_employees: true }
      : isAdmin.value && filterEmployeeId.value
        ? { user_id: Number(filterEmployeeId.value) }
        : undefined;
    const data = await api.createHoliday(fromDate.value, toDate.value || fromDate.value, options);

    toast.success(
      companyClosure.value ? "Betriebsferien gespeichert." : isAdmin.value ? "Urlaub gespeichert." : "Urlaubsantrag eingereicht.",
    );
    companyClosure.value = false;
    clearHolidaySelection();
    await fetchHolidays();

    const conflicts = Array.isArray(data?.conflicting_appointments)
      ? data.conflicting_appointments.filter((appointment) => appointment?.id != null)
      : [];
    if (conflicts.length > 0) {
      conflicts.forEach((appointment) => {
        appointment.selected = true;
      });
      conflictingAppointments.value = conflicts;
      conflictSheetOpen.value = true;
    }
  } catch (error) {
    toast.fromError(error, "Urlaub konnte nicht gespeichert werden.");
  } finally {
    savingHoliday.value = false;
  }
};

const approveHoliday = async (id) => {
  busyHolidayId.value = id;
  try {
    await api.approveHoliday(id);
    await fetchHolidays();
    toast.success("Urlaub genehmigt.");
  } catch (error) {
    toast.fromError(error, "Freigabe fehlgeschlagen.");
  } finally {
    busyHolidayId.value = null;
  }
};

const rejectHoliday = async (id) => {
  busyHolidayId.value = id;
  try {
    await api.rejectHoliday(id);
    await fetchHolidays();
    toast.success("Urlaub abgelehnt.");
  } catch (error) {
    toast.fromError(error, "Ablehnung fehlgeschlagen.");
  } finally {
    busyHolidayId.value = null;
  }
};

const deleteHoliday = async (id) => {
  const ok = await confirm({
    title: "Urlaubstag löschen?",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyHolidayId.value = id;
  try {
    await api.deleteHoliday(id);
    await fetchHolidays();
    toast.success("Urlaub gelöscht.");
  } catch (error) {
    toast.fromError(error, "Urlaub konnte nicht gelöscht werden.");
  } finally {
    busyHolidayId.value = null;
  }
};

const deleteClosure = async (closure) => {
  const ok = await confirm({
    title: "Betriebsferien löschen?",
    body: `${closure.title}: Der Urlaub wird für alle ${closure.people.size} Mitarbeiter entfernt. Eigener Urlaub bleibt bestehen.`,
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyHolidayId.value = closure.firstId;
  try {
    await api.deleteHoliday(closure.firstId);
    await fetchHolidays();
    toast.success("Betriebsferien gelöscht.");
  } catch (error) {
    toast.fromError(error, "Betriebsferien konnten nicht gelöscht werden.");
  } finally {
    busyHolidayId.value = null;
  }
};

const cancelSelectedAppointments = async () => {
  const selected = (conflictingAppointments.value ?? []).filter(
    (appointment) => appointment.selected,
  );
  if (selected.length === 0) {
    toast.info("Keine Termine ausgewählt.");
    return;
  }

  const ok = await confirm({
    title: `${selected.length} Termin(e) stornieren?`,
    body: "Die betroffenen Kunden werden über die Stornierung informiert.",
    confirmLabel: "Stornieren",
    danger: true,
  });
  if (!ok) return;

  cancelling.value = true;
  let cancelled = 0;
  for (const appointment of selected) {
    try {
      await api.cancelAppointmentAdmin(appointment.id);
      cancelled += 1;
    } catch {
      // Einzelne Fehlschläge dürfen den Rest der Liste nicht blockieren.
    }
  }
  cancelling.value = false;
  conflictSheetOpen.value = false;
  conflictingAppointments.value = null;

  if (cancelled === selected.length) {
    toast.success(`${cancelled} Termin(e) storniert.`);
  } else {
    toast.error(`${cancelled} von ${selected.length} Terminen storniert.`);
  }
};

onMounted(async () => {
  await Promise.all([fetchOpeningHours(), fetchEmployees(), fetchHolidays()]);
});
</script>

<style scoped>
.oh {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.oh__day {
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.oh__day-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.25rem 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.oh__day-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.875rem;
  color: #e5e5e5;
}

.oh__day-summary {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #a3a3a3;
  white-space: nowrap;
}

.oh__day-summary--closed {
  color: #737373;
}

.oh__day-chevron {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  color: #737373;
  transition: transform 180ms ease;
}

.oh__day-chevron--open {
  transform: rotate(90deg);
}

.oh__day-body {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.25rem 0 0.75rem;
}

.oh__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.oh__month {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.oh__month-label {
  font-size: 0.9375rem;
  font-weight: 500;
  color: #e5e5e5;
}

.oh__weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.125rem;
}

.oh__weekdays span {
  text-align: center;
  font-size: 0.625rem;
  text-transform: uppercase;
  color: #737373;
}

.oh__cal {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.1875rem;
}

.oh__cell {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: var(--tap-min, 44px);
  border: 1px solid transparent;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #d4d4d4;
  background-color: rgba(23, 23, 23, 0.7);
  cursor: pointer;
}

.oh__cell--empty {
  pointer-events: none;
  opacity: 0;
}

.oh__cell--selected {
  color: #fff;
  font-weight: 600;
  background-color: var(--admin-gold, #8f6c3f);
}

.oh__cell--approved {
  color: #bbf7d0;
  background-color: rgba(21, 128, 61, 0.35);
}

.oh__cell--pending {
  color: #fde68a;
  background-color: rgba(161, 98, 7, 0.35);
}

.oh__cell--rejected {
  color: #fecaca;
  background-color: rgba(153, 27, 27, 0.35);
}

.oh__cell--today {
  border-color: rgba(143, 108, 63, 0.7);
  color: #fff;
}

.oh__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.oh__legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.6875rem;
  color: #8f8f8f;
}

.oh__dot {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 0.1875rem;
}

.oh__dot--pending {
  background-color: rgba(161, 98, 7, 0.9);
}

.oh__dot--approved {
  background-color: rgba(21, 128, 61, 0.9);
}

.oh__dot--rejected {
  background-color: rgba(153, 27, 27, 0.9);
}

.oh__dot--selected {
  background-color: var(--admin-gold, #8f6c3f);
}

.oh__hint {
  font-size: 0.75rem;
  color: #737373;
}

.oh__actions {
  display: flex;
  gap: 0.5rem;
}

.oh__actions > * {
  flex: 1 1 0;
}

.oh__conflicts {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
