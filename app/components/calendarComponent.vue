<template>
  <div class="calendar">
    <AdminCalendarMonthGrid
      :month="currentMonth"
      :year="currentYear"
      :selected-date="selectedDate"
      :today="today"
      :marked-dates="markedDates"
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

      <AdminCalendarDayList
        v-if="viewMode === 'list'"
        :entries="dayEntries"
        :today="today"
        :loading="loading"
        @pay="startPayment"
        @comment="showComment"
      />

      <AdminCalendarTimeline
        v-else
        :entries="dayEntries"
        :selected-date="selectedDate"
        :today="today"
        :loading="loading"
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
        hint="Betrag in CHF, den der Kunde bezahlt hat."
        :error="amountError"
      />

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
import type { Appointment, PauseTime } from "~/types/booking";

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
    const [nextAppointments, nextPauses] = await Promise.all([
      api.getBookees(start, end, { scope: effectiveScope }),
      // Nur der sichtbare Monat – wiederkehrende Pausen werden serverseitig für diesen Zeitraum aufgelöst.
      api.getPauseTimes(effectiveScope === "mine" && user?.id ? user.id : undefined, start, end),
    ]);
    appointments.value = nextAppointments;
    pauseTimes.value = nextPauses;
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

onMounted(async () => {
  calendarStore.setCurrentDate(selectedDate.value);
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

.calendar__comment {
  font-size: 0.875rem;
  line-height: 1.6;
  color: #d4d4d4;
  overflow-wrap: anywhere;
}
</style>
