<template>
  <div class="calendar">
    <AdminCalendarMonthGrid
      :month="currentMonth"
      :year="currentYear"
      :selected-date="selectedDate"
      :today="today"
      :marked-dates="markedDates"
      :holiday-dates="holidayDates"
      :loading="loading"
      @select="selectDate"
      @prev="goToPreviousMonth"
      @next="goToNextMonth"
      @today="goToToday"
    />

    <SegmentedControl
      v-if="isAdmin"
      :model-value="scope"
      class="calendar__scope"
      aria-label="Terminumfang"
      :options="[
        { value: 'all', label: 'Alle' },
        { value: 'mine', label: 'Nur ich' },
      ]"
      @update:model-value="scope = $event as 'all' | 'mine'"
    />

    <ErrorState v-if="loadError" :message="loadError" :retrying="loading" class="calendar__error" @retry="refresh" />

    <div ref="daySection" class="calendar__day">
      <div class="calendar__day-head">
        <div class="calendar__day-nav">
          <AppIconButton label="Vorheriger Tag" @click="shiftDay(-1)">
            <AppIcon name="chevron-left" />
          </AppIconButton>
          <p class="calendar__day-label">{{ formattedSelectedDate }}</p>
          <AppIconButton label="Nächster Tag" @click="shiftDay(1)">
            <AppIcon name="chevron-right" />
          </AppIconButton>
        </div>

        <SegmentedControl
          :model-value="viewMode"
          aria-label="Tagesansicht"
          :options="[
            { value: 'list', label: 'Liste' },
            { value: 'timeline', label: 'Timeline' },
          ]"
          @update:model-value="viewMode = $event as 'list' | 'timeline'"
        />
      </div>

      <div v-if="dayHolidayNotice" class="calendar__holiday" :class="{ 'calendar__holiday--closure': dayHolidayNotice.closure }">
        <AppIcon name="sun" />
        <div>
          <p class="calendar__holiday-title">{{ dayHolidayNotice.title }}</p>
          <p v-if="dayHolidayNotice.detail" class="calendar__holiday-detail">{{ dayHolidayNotice.detail }}</p>
        </div>
      </div>

      <AdminCalendarDayList
        v-if="viewMode === 'list'"
        :entries="dayEntries"
        :today="today"
        :loading="loading"
        :employees="employees"
        @pay="startPayment"
        @comment="showComment"
      />

      <AdminCalendarTimeline
        v-else
        :entries="dayEntries"
        :selected-date="selectedDate"
        :today="today"
        :loading="loading"
        :employees="employees"
        @open="openEntry"
      />
    </div>

    <AppSheet v-model="paymentSheetOpen" title="Termin bezahlen" :subtitle="paymentSubtitle">
      <AppField
        v-model="amount"
        label="Betrag"
        type="number"
        inputmode="decimal"
        min="0"
        step="0.05"
        :hint="depositPaidForPayment ? 'Gesamtbetrag in CHF inkl. Anzahlung.' : 'Betrag in CHF, den der Kunde bezahlt hat.'"
        :error="amountError"
      />
      <p v-if="depositPaidForPayment" class="calendar__deposit-note">
        Anzahlung CHF {{ depositPaidForPayment }} wurde online bezahlt – vor Ort noch
        <strong>CHF {{ Math.max(0, Number(amount || 0) - depositPaidForPayment) }}</strong> kassieren.
      </p>

      <template #footer>
        <AppButton variant="secondary" @click="paymentSheetOpen = false">Abbrechen</AppButton>
        <AppButton variant="primary" :loading="paying" @click="confirmPayment">Bezahlen</AppButton>
      </template>
    </AppSheet>

    <AppSheet v-model="commentSheetOpen" title="Hinterlegter Kommentar">
      <p class="calendar__comment">{{ commentToShow }}</p>
      <template #footer>
        <AppButton variant="primary" @click="commentSheetOpen = false">Schliessen</AppButton>
      </template>
    </AppSheet>
  </div>
</template>

<script setup lang="ts">
import type { Appointment, Holiday, PauseTime, StaffEmployee } from "~/types/booking";

const REFRESH_INTERVAL_MS = 60_000;

const calendarStore = useCalendarStore();
const api = useBookingApi();
const router = useRouter();
const toast = useToast();
const { isAdmin, getUser, clearSession } = useAuth();

const today = toIsoDate(new Date());
const selectedDate = ref(today);
const currentMonth = ref(new Date().getMonth());
const currentYear = ref(new Date().getFullYear());

const viewMode = ref<"list" | "timeline">("list");
const scope = ref<"all" | "mine">("all");

const appointments = ref<Appointment[]>([]);
const pauseTimes = ref<PauseTime[]>([]);
/** Urlaub im sichtbaren Monat – fehlte früher ganz im Kalender (Buchung war trotzdem gesperrt). */
const holidays = ref<Holiday[]>([]);
/** Namen für Spuren/Badges – Pausen liefern vom Backend nur die user_id. */
const employees = ref<StaffEmployee[]>([]);
const loading = ref(false);
const loadError = ref("");

const daySection = ref<HTMLElement | null>(null);

const formattedSelectedDate = computed(() =>
  new Date(`${selectedDate.value}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }),
);

const monthBounds = computed(() => {
  const lastDay = new Date(currentYear.value, currentMonth.value + 1, 0).getDate();
  return {
    start: toIsoDate(new Date(currentYear.value, currentMonth.value, 1)),
    end: toIsoDate(new Date(currentYear.value, currentMonth.value, lastDay)),
  };
});

const markedDates = computed(() => {
  const dates = new Set<string>();
  for (const entry of [...appointments.value, ...pauseTimes.value]) {
    dates.add(entry.date);
  }
  return dates;
});

const holidayDay = (holiday: Holiday) => String(holiday.date ?? "").slice(0, 10);

const holidayDates = computed(() => {
  const map = new Map<string, "holiday" | "closure">();
  for (const holiday of holidays.value) {
    if (holiday.status !== "approved") continue;
    const day = holidayDay(holiday);
    if (holiday.closure_group) map.set(day, "closure");
    else if (!map.has(day)) map.set(day, "holiday");
  }
  return map;
});

const holidayName = (holiday: Holiday) => {
  const employee = holiday.user ?? employees.value.find((candidate) => candidate.id === holiday.user_id);
  return employee?.display_name || employee?.name || "Mitarbeiter";
};

const dayHolidayNotice = computed(() => {
  const today = holidays.value.filter(
    (holiday) => holidayDay(holiday) === selectedDate.value && holiday.status !== "rejected",
  );
  if (today.length === 0) return null;

  const approved = today.filter((holiday) => holiday.status === "approved");
  const pending = today.filter((holiday) => holiday.status === "pending");
  const pendingText = pending.length ? `Antrag offen: ${pending.map(holidayName).join(", ")}` : "";

  if (approved.some((holiday) => holiday.closure_group)) {
    return { closure: true, title: "Betriebsferien – Salon geschlossen", detail: pendingText };
  }
  if (approved.length === 0) {
    return { closure: false, title: "Urlaubsantrag", detail: pendingText };
  }
  return {
    closure: false,
    title: `Urlaub: ${approved.map(holidayName).join(", ")}`,
    detail: pendingText,
  };
});

const dayEntries = computed(() =>
  sortEntriesByStart(
    expandAppointmentSegments([
      ...appointments.value.filter((entry) => entry.date === selectedDate.value),
      ...pauseTimes.value.filter((entry) => entry.date === selectedDate.value),
    ]),
  ),
);

const handleUnauthorized = async (error: unknown): Promise<boolean> => {
  if (isApiError(error) && error.status === 401) {
    clearSession();
    await navigateTo("/admin/auth/login");
    return true;
  }
  return false;
};

const load = async () => {
  loading.value = true;
  loadError.value = "";

  const { start, end } = monthBounds.value;
  const user = getUser();
  const effectiveScope = isAdmin.value ? scope.value : "mine";

  try {
    const ownId = effectiveScope === "mine" && user?.id ? user.id : undefined;
    const [nextAppointments, nextPauses, nextHolidays] = await Promise.all([
      api.getBookees(start, end, { scope: effectiveScope }),
      // Nur der sichtbare Monat – wiederkehrende Pausen werden serverseitig für diesen Zeitraum aufgelöst.
      api.getPauseTimes(ownId, start, end),
      // Urlaub darf den Kalender nicht blockieren, falls die Abfrage scheitert.
      api.getHolidays({ start, end, user_id: ownId }).catch(() => [] as Holiday[]),
    ]);
    appointments.value = nextAppointments;
    pauseTimes.value = nextPauses;
    holidays.value = nextHolidays;
  } catch (error) {
    if (await handleUnauthorized(error)) return;
    loadError.value = error instanceof Error ? error.message : "Termine konnten nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const refresh = () => load();

const selectDate = (date: string) => {
  selectedDate.value = date;
  calendarStore.setCurrentDate(date);
};

const syncMonthTo = (date: string) => {
  const parsed = new Date(`${date}T12:00:00`);
  const changed = parsed.getMonth() !== currentMonth.value || parsed.getFullYear() !== currentYear.value;
  currentMonth.value = parsed.getMonth();
  currentYear.value = parsed.getFullYear();
  return changed;
};

const shiftDay = async (offset: number) => {
  const next = shiftIsoDate(selectedDate.value, offset);
  selectDate(next);
  if (syncMonthTo(next)) {
    await load();
  }
};

const stepMonth = async (offset: number) => {
  const reference = new Date(currentYear.value, currentMonth.value + offset, 1);
  currentMonth.value = reference.getMonth();
  currentYear.value = reference.getFullYear();

  // Auswahl auf denselben Tag im neuen Monat ziehen, damit die Tagesansicht folgt.
  const day = Number(selectedDate.value.split("-")[2]);
  const lastDay = new Date(currentYear.value, currentMonth.value + 1, 0).getDate();
  selectDate(toIsoDate(new Date(currentYear.value, currentMonth.value, Math.min(day, lastDay))));

  await load();
};

const goToNextMonth = () => stepMonth(1);
const goToPreviousMonth = () => stepMonth(-1);

const goToToday = async () => {
  selectDate(today);
  if (syncMonthTo(today)) {
    await load();
  }
};

const openEntry = (entry: Appointment | PauseTime) => {
  router.push(entryDetailPath(entry));
};

/* Bezahlen */
const paymentSheetOpen = ref(false);
const appointmentToPay = ref<Appointment | null>(null);
const amount = ref<number | string>(0);
const amountError = ref("");
const paying = ref(false);

const paymentSubtitle = computed(() => appointmentToPay.value?.customer?.name || undefined);
/** Online bezahlte Anzahlung des Termins (für den Hinweis "vor Ort noch … kassieren"). */
const depositPaidForPayment = computed(() => {
  const appointment = appointmentToPay.value;
  return appointment?.deposit_status === "paid" ? Number(appointment.deposit_amount) || 0 : 0;
});

const startPayment = (appointment: Appointment) => {
  appointmentToPay.value = appointment;
  amountError.value = "";
  amount.value =
    appointment.amount ??
    (appointment.services || []).reduce((total, service) => total + service.price, 0);
  paymentSheetOpen.value = true;
};

const confirmPayment = async () => {
  const appointment = appointmentToPay.value;
  if (!appointment) return;

  const value = Number(amount.value);
  if (!Number.isFinite(value) || value < 0) {
    amountError.value = "Bitte einen Betrag von 0 oder mehr eingeben.";
    return;
  }

  amountError.value = "";
  paying.value = true;
  appointment.loading = true;

  try {
    const data = await api.markAsPaid(appointment.id, value);
    if (data.success === false) {
      toast.error("Termin konnte nicht als bezahlt markiert werden.");
      return;
    }
    appointment.isPayed = true;
    appointment.amount = value;
    paymentSheetOpen.value = false;
    toast.success("Termin wurde als bezahlt markiert.");
  } catch (error) {
    if (await handleUnauthorized(error)) return;
    toast.fromError(error, "Fehler beim Bezahlen.");
  } finally {
    paying.value = false;
    appointment.loading = false;
  }
};

/* Kommentar */
const commentSheetOpen = ref(false);
const commentToShow = ref("");

const showComment = (comment: string) => {
  commentToShow.value = comment;
  commentSheetOpen.value = true;
};

watch(scope, () => load());
watch(() => calendarStore.refreshTick, () => load());

useSwipe(daySection, {
  onLeft: () => shiftDay(1),
  onRight: () => shiftDay(-1),
});

let refreshTimer: ReturnType<typeof setInterval> | null = null;

const onVisibilityChange = () => {
  if (document.visibilityState === "visible") {
    load();
  }
};

const loadEmployees = async () => {
  try {
    employees.value = await api.getEmployees();
  } catch {
    // Ohne Liste greifen die Namen aus den Terminen; der Kalender selbst soll nicht scheitern.
  }
};

onMounted(async () => {
  calendarStore.setCurrentDate(selectedDate.value);
  loadEmployees();
  await load();
  document.addEventListener("visibilitychange", onVisibilityChange);
  refreshTimer = setInterval(() => {
    if (document.visibilityState === "visible") {
      load();
    }
  }, REFRESH_INTERVAL_MS);
});

onUnmounted(() => {
  document.removeEventListener("visibilitychange", onVisibilityChange);
  if (refreshTimer) clearInterval(refreshTimer);
});

defineExpose({ refresh, loading });
</script>

<style scoped>
.calendar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.calendar__scope,
.calendar__error {
  margin-top: -0.25rem;
}

.calendar__day {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  touch-action: pan-y;
}

.calendar__day-head {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
}

.calendar__day-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem;
}

.calendar__day-label {
  flex: 1 1 auto;
  min-width: 0;
  text-align: center;
  font-size: 0.875rem;
  font-weight: 500;
  color: #e5e5e5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calendar__deposit-note {
  margin-top: 0.75rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #d4d4d4;
}

.calendar__deposit-note strong {
  color: #fff;
}

.calendar__comment {
  font-size: 0.875rem;
  line-height: 1.6;
  color: #d4d4d4;
  overflow-wrap: anywhere;
}

.calendar__holiday {
  display: flex;
  gap: 0.625rem;
  align-items: flex-start;
  margin-bottom: 0.75rem;
  padding: 0.75rem 0.875rem;
  border: 1px solid rgba(96, 165, 250, 0.35);
  border-radius: 0.75rem;
  background-color: rgba(59, 130, 246, 0.1);
  color: #bfdbfe;
}

.calendar__holiday :deep(svg) {
  width: 1.125rem;
  height: 1.125rem;
  flex-shrink: 0;
  margin-top: 0.0625rem;
}

.calendar__holiday--closure {
  border-color: rgba(96, 165, 250, 0.6);
  background-color: rgba(59, 130, 246, 0.2);
}

.calendar__holiday-title {
  font-size: 0.875rem;
  font-weight: 500;
  color: #fff;
}

.calendar__holiday-detail {
  margin-top: 0.125rem;
  font-size: 0.75rem;
  color: #bfdbfe;
}
</style>
