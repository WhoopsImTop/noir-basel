<template>
  <AppSheet
    :model-value="true"
    :title="sheetTitle"
    :subtitle="sheetSubtitle"
    :size="appointmentType === '' ? 'auto' : 'full'"
    @update:model-value="closeModal"
  >
    <!-- Schritt 1: Was soll angelegt werden? -->
    <div v-if="appointmentType === ''" class="bm__choice">
      <ListRow
        title="Pause hinzufügen"
        subtitle="Zeit blockieren, optional wiederkehrend"
        clickable
        @click="appointmentType = 'pause'"
      >
        <template #leading>
          <span class="bm__icon"><AppIcon name="pause" /></span>
        </template>
      </ListRow>

      <ListRow
        v-if="isAdmin"
        title="Termin hinzufügen"
        subtitle="Kunde, Leistungen und Uhrzeit"
        clickable
        @click="appointmentType = 'termin'"
      >
        <template #leading>
          <span class="bm__icon"><AppIcon name="calendar-plus" /></span>
        </template>
      </ListRow>
    </div>

    <!-- Pause -->
    <div v-else-if="appointmentType === 'pause'" class="bm__form">
      <MultiSelectSheet
        v-if="isAdmin && pauseStaffEmployees.length > 0"
        v-model="pauseUserIds"
        label="Mitarbeiter"
        placeholder="Mitarbeiter wählen"
        select-all
        hint="Admins können die Pause für mehrere oder alle Mitarbeiter gleichzeitig eintragen."
        :error="errors.pauseUserIds"
        :options="pauseStaffEmployees.map((employee) => ({ value: employee.id, label: employeeName(employee) }))"
      />

      <AppField v-model="date" label="Datum" type="date" required :error="errors.date" />

      <div class="bm__grid">
        <AppField v-model="startTime" label="Startzeit" type="time" required :error="errors.startTime" />
        <AppField v-model="endTime" label="Endzeit" type="time" required :error="errors.endTime" />
      </div>

      <div class="bm__chips" role="group" aria-label="Dauer schnell setzen">
        <button
          v-for="option in endTimeOptions"
          :key="option.value"
          type="button"
          class="bm__chip"
          @click="setEndTime(option.value)"
        >
          {{ option.label }}
        </button>
      </div>

      <AppField v-model="pauseName" label="Name der Pause" placeholder="Pause" />

      <AppSelect
        v-model="recurring_type"
        label="Wiederholen"
        :options="[
          { value: '', label: 'Nein' },
          { value: 'daily', label: 'Täglich' },
          { value: 'weekly', label: 'Wöchentlich' },
          { value: 'monthly', label: 'Monatlich' },
        ]"
      />

      <AppField
        v-if="recurring_type"
        v-model="recurring_end_date"
        label="Ende der Wiederholung"
        type="date"
      />
    </div>

    <!-- Termin -->
    <div v-else class="bm__form">
      <AppField
        v-model="appointmentBooking.date"
        label="Datum"
        type="date"
        required
        :error="errors.date"
      />

      <AppSelect
        v-model="appointmentBooking.employee_id"
        label="Mitarbeiter"
        numeric
        placeholder="Mitarbeiter wählen"
        :options="staffEmployees.map((employee) => ({
          value: employee.id,
          label: employeeName(employee) + (suggestedEmployeeId === employee.id ? ' (Vorschlag)' : ''),
        }))"
      />

      <MultiSelectSheet
        v-model="appointmentBooking.service_ids"
        label="Leistungen"
        placeholder="Leistungen wählen"
        :options="serviceOptions"
        :error="errors.services"
      />

      <AppointmentSegmentsEditor
        v-if="appointmentBooking.service_ids.length > 0"
        v-model="customSegments"
        :seed="segmentSeed"
        :employees="employeeOptions"
        :default-employee-label="mainEmployeeLabel"
        :start-time="appointmentBooking.time"
        switch-label="Phasen &amp; Pausen festlegen"
        switch-hint="z. B. Färben oder Dauerwelle: Einwirkzeit, Pause und Auswaschen selbst planen – einzelne Phasen können anderen Mitarbeitern zugewiesen werden."
      />

      <SegmentedControl
        :model-value="createForOwnCustomer ? 'new' : 'existing'"
        aria-label="Kundenauswahl"
        :options="[
          { value: 'new', label: 'Neuer Kunde' },
          { value: 'existing', label: 'Bestandskunde' },
        ]"
        @update:model-value="createForOwnCustomer = $event === 'new'"
      />

      <template v-if="createForOwnCustomer">
        <AppField
          v-model="appointmentBooking.name"
          label="Name"
          autocomplete="name"
          required
          :error="errors.name"
        />
        <AppField
          v-model="appointmentBooking.email"
          label="E-Mail"
          type="email"
          autocomplete="email"
          required
          :error="errors.email"
        />
        <AppField
          v-model="appointmentBooking.phone"
          label="Telefon"
          type="tel"
          autocomplete="tel"
          required
          :error="errors.phone"
        />
      </template>

      <template v-else>
        <div v-if="appointmentBooking.customer_id !== null" class="bm__selected">
          <span class="bm__selected-text">{{ selectedCustomerLabel }}</span>
          <AppIconButton label="Auswahl aufheben" @click="clearSelectedCustomer">
            <AppIcon name="close" />
          </AppIconButton>
        </div>

        <template v-else>
          <AppField
            v-model="searchQuery"
            label="Kunde suchen"
            type="search"
            placeholder="Name oder E-Mail (mind. 2 Zeichen)"
            :error="errors.customer"
          />

          <AppSkeleton v-if="customerSearchLoading" :lines="2" variant="text" label="Kunden werden gesucht" />

          <div v-else-if="searchResults.length > 0" class="bm__results">
            <ListRow
              v-for="customer in searchResults"
              :key="customer.id"
              :title="customer.name"
              :subtitle="customer.email"
              clickable
              @click="selectCustomer(customer)"
            />
          </div>

          <p v-else-if="searchQuery.trim().length >= 2" class="bm__empty">Keine Kunden gefunden.</p>
        </template>
      </template>

      <div class="bm__slots-block">
        <span class="bm__label">Startzeit</span>

        <div v-if="availableTimes.length > 0" class="bm__chips bm__chips--scroll">
          <button
            v-for="time in availableTimes"
            :key="time"
            type="button"
            class="bm__chip"
            :class="{ 'bm__chip--active': appointmentBooking.time === time }"
            @click="appointmentBooking.time = time"
          >
            {{ time }}
          </button>
        </div>
        <p v-else class="bm__empty">Keine freien Slots — Zeit unten manuell setzen.</p>

        <AppField
          v-model="appointmentBooking.time"
          label="Uhrzeit manuell"
          type="time"
          step="900"
          :error="errors.time"
        />
      </div>

      <AppSection v-if="showCheckout" title="Preisübersicht">
        <ul class="bm__price-list">
          <li v-for="(item, index) in checkoutItems" :key="`${item.id ?? 'x'}-${index}`">
            <span>{{ item.name }}</span>
            <span>{{ formatChf(item.price) }}</span>
          </li>
        </ul>

        <div class="bm__price-summary">
          <p v-if="checkoutSubtotal != null">
            <span>Zwischensumme</span>
            <span>{{ formatChf(checkoutSubtotal) }}</span>
          </p>
          <p v-if="checkoutDiscount > 0" class="bm__discount">
            <span>Rabatt</span>
            <span>−{{ formatChf(checkoutDiscount) }}</span>
          </p>
          <p class="bm__total">
            <span>Total</span>
            <span>{{ formatChf(checkoutTotal) }}</span>
          </p>
        </div>

        <div class="bm__voucher">
          <AppField v-model="voucherCodeInput" label="Gutscheincode" placeholder="CODE" />
          <AppButton
            variant="secondary"
            :disabled="!voucherCodeInput"
            :loading="voucherApplying"
            @click="applyAdminVoucher"
          >
            Einlösen
          </AppButton>
        </div>

        <p v-if="voucherMessage" class="bm__voucher-msg" :class="voucherOk ? 'bm__voucher-msg--ok' : 'bm__voucher-msg--error'">
          {{ voucherMessage }}
        </p>

        <AppButton v-if="appliedVoucherCode" variant="ghost" size="sm" @click="clearAdminVoucher">
          Gutschein entfernen
        </AppButton>
      </AppSection>

      <AppField
        v-if="customSegments.length === 0"
        v-model="appointmentBooking.edited_duration"
        label="Eigene Dauer"
        type="number"
        inputmode="numeric"
        min="0"
        step="5"
        hint="Optional — überschreibt die Dauer der Leistungen (Minuten)."
      />
    </div>

    <template v-if="appointmentType !== ''" #footer>
      <AppButton v-if="!pauseOnly" variant="secondary" @click="goBack">Zurück</AppButton>
      <AppButton v-else variant="secondary" @click="closeModal">Abbrechen</AppButton>
      <AppButton variant="primary" :loading="saving" @click="submit">
        {{ appointmentType === "pause" ? "Speichern" : "Buchen" }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<script setup>
import { isApiError } from "~/utils/api";

const emit = defineEmits(["closeModal", "fetchAppointments"]);
const props = defineProps({
  pauseOnly: {
    type: Boolean,
    default: false,
  },
  /** Öffnet direkt das Termin-Formular (statt der Auswahl Pause/Termin). */
  startWithAppointment: {
    type: Boolean,
    default: false,
  },
  /** Bestandskunde, für den der Termin gebucht wird (z. B. aus der Kundenansicht). */
  customer: {
    type: Object,
    default: null,
  },
});

const customerStore = useCustomerStore();
const calendarStore = useCalendarStore();
const toast = useToast();
const api = useBookingApi();
const { user, isAdmin, canCancelAppointments } = useAuth();
const { askAboutConflicts } = useConflictPrompt();

const roundToNextQuarterHour = (value) => {
  const date = new Date(value);
  const roundedMinutes = Math.ceil(date.getMinutes() / 15) * 15;
  if (roundedMinutes === 60) {
    date.setHours(date.getHours() + 1);
    date.setMinutes(0);
  } else {
    date.setMinutes(roundedMinutes);
  }
  return date;
};

const formatTime = (date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const currentRoundedTime = roundToNextQuarterHour(new Date());

const endTimeOptions = [
  { label: "15 Min", value: 15 },
  { label: "30 Min", value: 30 },
  { label: "45 Min", value: 45 },
  { label: "60 Min", value: 60 },
  { label: "120 Min", value: 120 },
];

const convertTimeToDate = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
};

const setEndTime = (minutes) => {
  const startTimeDate = convertTimeToDate(startTime.value);
  endTime.value = formatTime(new Date(startTimeDate.getTime() + minutes * 60000));
};

const toLocalIsoDate = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${parsed.getFullYear()}-${month}-${day}`;
};

const defaultBookingDate = toLocalIsoDate(new Date());
const preselectedDate = toLocalIsoDate(calendarStore.currentDate) ?? defaultBookingDate;

const date = ref(preselectedDate);
const startTime = ref(formatTime(currentRoundedTime));
const endTime = ref(formatTime(currentRoundedTime));
const appointmentType = ref(props.pauseOnly ? "pause" : props.startWithAppointment ? "termin" : "");
const services = ref([]);
const pauseName = ref("");
const recurring_type = ref("");
const recurring_end_date = ref("");
const pauseStaffEmployees = ref([]);
const pauseUserIds = ref(user.value?.id ? [user.value.id] : []);

const searchQuery = ref("");
const searchResults = ref([]);
const customerSearchLoading = ref(false);
let customerSearchDebounceTimer = null;

const appointmentBooking = ref({
  service_ids: [],
  name: "",
  email: "",
  phone: "",
  date: preselectedDate,
  time: "09:00",
  edited_duration: "",
  customer_id: null,
  employee_id: null,
});

const availableTimes = ref([]);
const customSegments = ref([]);
const staffEmployees = ref([]);
const suggestedEmployeeId = ref(null);
const createForOwnCustomer = ref(true);
const checkoutItems = ref([]);
const checkoutSubtotal = ref(null);
const checkoutDiscount = ref(0);
const checkoutTotal = ref(0);
const voucherCodeInput = ref("");
const appliedVoucherCode = ref("");
const voucherApplying = ref(false);
const voucherMessage = ref("");
const voucherOk = ref(false);
const saving = ref(false);
const errors = ref({});

const sheetTitle = computed(() => {
  if (props.pauseOnly || appointmentType.value === "pause") return "Pause hinzufügen";
  if (appointmentType.value === "termin") return "Termin hinzufügen";
  return "Hinzufügen";
});

const sheetSubtitle = computed(() => {
  if (appointmentType.value === "") return "Was möchtest du anlegen?";
  const iso = appointmentType.value === "pause" ? date.value : appointmentBooking.value.date;
  if (!iso) return undefined;
  return new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
});

const employeeName = (employee) =>
  employee.staff_name || employee.display_name || employee.name;

const serviceOptions = computed(() =>
  services.value.map((service) => ({
    value: service.id,
    label: service.name,
    hint: service.step ? `${service.step} Min` : undefined,
    trailing: formatChf(service.price),
  })),
);

const employeeOptions = computed(() =>
  staffEmployees.value.map((employee) => ({ value: employee.id, label: employeeName(employee) })),
);

const mainEmployeeLabel = computed(() => {
  const main = staffEmployees.value.find((employee) => employee.id === appointmentBooking.value.employee_id);
  return main ? `Wie Hauptmitarbeiter (${employeeName(main)})` : "Wie Hauptmitarbeiter";
});

const selectedServices = computed(() =>
  services.value.filter((service) =>
    appointmentBooking.value.service_ids.some((id) => Number(id) === service.id),
  ),
);

/** Vorschlag für die Phasen: die der Leistung (falls genau eine gewählt), sonst ein Block. */
const segmentSeed = computed(() => {
  const only = selectedServices.value.length === 1 ? selectedServices.value[0] : null;
  if (only?.segments?.length) {
    return [...only.segments]
      .sort((a, b) => a.position - b.position)
      .map((segment) => ({
        duration_minutes: segment.duration_minutes,
        is_gap: !!segment.is_gap,
        label: segment.label ?? "",
        employee_id: null,
      }));
  }
  const total = selectedServices.value.reduce((sum, service) => sum + (service.step || 0), 0);
  return [{ duration_minutes: total || 30, is_gap: false, label: "", employee_id: null }];
});

const segmentPayload = () =>
  customSegments.value.map((segment) => ({
    duration_minutes: Number(segment.duration_minutes),
    is_gap: !!segment.is_gap,
    label: segment.label?.trim() || null,
    employee_id: segment.is_gap ? null : segment.employee_id || null,
  }));

const showCheckout = computed(
  () =>
    appointmentBooking.value.service_ids.length > 0 &&
    !!appointmentBooking.value.date &&
    !!appointmentBooking.value.time,
);

const formatChf = (value) =>
  new Intl.NumberFormat("de-CH", {
    style: "currency",
    currency: "CHF",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const selectedCustomerLabel = computed(() => {
  const customer = customerStore.selectedCustomer;
  if (customer?.name) return customer.name;
  const id = appointmentBooking.value.customer_id;
  return id ? `Kunde ID ${id}` : "";
});

const bookingEmail = () => {
  if (createForOwnCustomer.value) {
    return appointmentBooking.value.email || "";
  }
  const id = appointmentBooking.value.customer_id;
  if (!id) return "";
  if (customerStore.selectedCustomer?.id === id) {
    return customerStore.selectedCustomer.email ?? "";
  }
  return searchResults.value.find((customer) => customer.id === id)?.email ?? "";
};

const applyCheckoutResponse = (response) => {
  checkoutItems.value = response.items ?? [];
  checkoutSubtotal.value =
    response.subtotal ??
    checkoutItems.value
      .filter((item) => (item.price ?? 0) >= 0)
      .reduce((total, item) => total + (item.price || 0), 0);
  checkoutDiscount.value = response.discount ?? 0;
  checkoutTotal.value =
    response.total ?? checkoutItems.value.reduce((total, item) => total + (item.price || 0), 0);
};

const loadAdminCheckout = async () => {
  const ids = appointmentBooking.value.service_ids;
  if (!ids?.length || !appointmentBooking.value.date || !appointmentBooking.value.time) {
    checkoutItems.value = [];
    checkoutSubtotal.value = null;
    checkoutDiscount.value = 0;
    checkoutTotal.value = 0;
    return;
  }
  try {
    const response = await api.getCheckout(
      ids.map(Number),
      appointmentBooking.value.date,
      appointmentBooking.value.time,
      {
        voucherCode: appliedVoucherCode.value || undefined,
        email: bookingEmail() || undefined,
        employeeId: appointmentBooking.value.employee_id || undefined,
      },
    );
    applyCheckoutResponse(response);
  } catch {
    checkoutItems.value = [];
  }
};

const applyAdminVoucher = async () => {
  const ids = appointmentBooking.value.service_ids;
  if (!ids?.length || !appointmentBooking.value.date || !appointmentBooking.value.time) return;

  voucherApplying.value = true;
  voucherMessage.value = "";
  voucherOk.value = false;
  try {
    const result = await api.validateVoucher({
      code: voucherCodeInput.value,
      email: bookingEmail() || undefined,
      service_ids: ids.map(Number),
      date: appointmentBooking.value.date,
      time: appointmentBooking.value.time,
      // Rabatt auf Basis des Mitarbeiterpreises prüfen (nicht des Listenpreises).
      employee_id: appointmentBooking.value.employee_id || undefined,
    });
    appliedVoucherCode.value = result.code;
    voucherCodeInput.value = result.code;
    voucherOk.value = true;
    voucherMessage.value = `Gutschein «${result.voucher_name}» angewendet`;
    applyCheckoutResponse(result);
  } catch (error) {
    appliedVoucherCode.value = "";
    voucherMessage.value = isApiError(error) ? error.message : "Gutschein ungültig";
  } finally {
    voucherApplying.value = false;
  }
};

const clearAdminVoucher = async () => {
  appliedVoucherCode.value = "";
  voucherCodeInput.value = "";
  voucherMessage.value = "";
  voucherOk.value = false;
  await loadAdminCheckout();
};

const runCustomerSearch = async () => {
  const term = searchQuery.value.trim();
  if (term.length < 2) {
    searchResults.value = [];
    customerStore.setSearchResults([]);
    return;
  }
  customerSearchLoading.value = true;
  try {
    const response = await api.searchCustomers({ q: term, lite: true, per_page: 20 });
    searchResults.value = response.data;
    customerStore.setSearchResults(response.data);
  } catch {
    searchResults.value = [];
    customerStore.setSearchResults([]);
  } finally {
    customerSearchLoading.value = false;
  }
};

watch(searchQuery, () => {
  if (customerSearchDebounceTimer) clearTimeout(customerSearchDebounceTimer);
  customerSearchDebounceTimer = setTimeout(runCustomerSearch, 300);
});

const selectCustomer = (customer) => {
  appointmentBooking.value.customer_id = customer.id;
  customerStore.setSelectedCustomer(customer);
  errors.value = { ...errors.value, customer: undefined };
};

const clearSelectedCustomer = () => {
  appointmentBooking.value.customer_id = null;
  customerStore.setSelectedCustomer(null);
};

const validatePause = () => {
  const next = {};
  if (!date.value) next.date = "Datum fehlt.";
  if (!startTime.value) next.startTime = "Startzeit fehlt.";
  if (!endTime.value) next.endTime = "Endzeit fehlt.";
  if (startTime.value && endTime.value && endTime.value <= startTime.value) {
    next.endTime = "Endzeit muss nach der Startzeit liegen.";
  }
  if (isAdmin.value && pauseUserIds.value.length === 0) {
    next.pauseUserIds = "Mindestens einen Mitarbeiter wählen.";
  }
  errors.value = next;
  return Object.keys(next).length === 0;
};

const validateAppointment = () => {
  const next = {};
  if (appointmentBooking.value.service_ids.length === 0) {
    next.services = "Mindestens eine Leistung wählen.";
  }
  if (!appointmentBooking.value.date) next.date = "Datum fehlt.";
  if (!appointmentBooking.value.time) next.time = "Uhrzeit fehlt.";

  if (customSegments.value.length > 0) {
    const invalid = customSegments.value.some((segment) => !(Number(segment.duration_minutes) > 0));
    if (invalid) next.services = "Jede Phase braucht eine Dauer grösser als 0.";
    else if (customSegments.value.every((segment) => segment.is_gap)) {
      next.services = "Mindestens eine Phase muss aktiv sein.";
    }
  }

  if (createForOwnCustomer.value) {
    if (!appointmentBooking.value.name?.trim()) next.name = "Name fehlt.";
    if (!appointmentBooking.value.email?.trim()) next.email = "E-Mail fehlt.";
    if (!appointmentBooking.value.phone?.trim()) next.phone = "Telefon fehlt.";
  } else if (!appointmentBooking.value.customer_id) {
    next.customer = "Bitte einen Kunden auswählen.";
  }

  errors.value = next;
  return Object.keys(next).length === 0;
};

const saveFreeTime = async () => {
  const start = new Date(`1970-01-01T${startTime.value}:00Z`);
  const end = new Date(`1970-01-01T${endTime.value}:00Z`);

  const postBody = {
    date: date.value,
    start_time: start.toISOString().substr(11, 5),
    end_time: end.toISOString().substr(11, 5),
    duration: (end - start) / 60000,
    name: pauseName.value?.trim() || "Pause",
    customer_id: null,
    ...(isAdmin.value
      ? { user_ids: pauseUserIds.value.length ? pauseUserIds.value : (user.value?.id ? [user.value.id] : []) }
      : { user_id: user.value?.id ?? undefined }),
  };

  if (recurring_type.value) {
    postBody.recurring_type = recurring_type.value;
    postBody.recurring_day = new Date(date.value).getUTCDay();
  }
  if (recurring_end_date.value) {
    postBody.recurring_end_date = recurring_end_date.value;
  }

  try {
    const { conflicts } = await api.getPauseConflicts(postBody);
    if (conflicts.length > 0) {
      const cancelIds = await askAboutConflicts({
        title: `${conflicts.length} Termin(e) in der Pause`,
        body: recurring_type.value
          ? "Diese Termine fallen in die Pause (Wiederholungen bis ein Jahr im Voraus)."
          : "Diese Termine fallen in die Pause.",
        conflicts,
        actionLabel: "Pause speichern",
        canCancel: canCancelAppointments.value,
      });
      if (cancelIds === null) return;
      if (cancelIds.length > 0) postBody.cancel_appointment_ids = cancelIds;
    }

    await api.createPause(postBody);
    toast.success("Pause erfolgreich hinzugefügt.");
    emit("fetchAppointments");
    closeModal();
  } catch (error) {
    toast.fromError(error, "Pause konnte nicht erstellt werden.");
  }
};

const bookAnAppointment = async () => {
  const payload = { ...appointmentBooking.value };
  if (payload.customer_id === null || createForOwnCustomer.value === true) {
    delete payload.customer_id;
  }
  if (appliedVoucherCode.value) {
    payload.voucher_code = appliedVoucherCode.value;
  }
  if (!payload.employee_id) {
    payload.employee_id = user.value?.id || undefined;
  }
  if (customSegments.value.length > 0) {
    payload.segments = segmentPayload();
    delete payload.edited_duration;
  }

  try {
    await api.createAdminAppointment(payload);
    toast.success("Termin erfolgreich hinzugefügt.");
    emit("fetchAppointments");
    closeModal();
  } catch (error) {
    toast.fromError(error, "Termin konnte nicht erstellt werden.");
  }
};

const submit = async () => {
  if (saving.value) return;

  const isPause = appointmentType.value === "pause";
  if (isPause ? !validatePause() : !validateAppointment()) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  saving.value = true;
  try {
    await (isPause ? saveFreeTime() : bookAnAppointment());
  } finally {
    saving.value = false;
  }
};

const goBack = () => {
  errors.value = {};
  appointmentType.value = "";
};

const fetchServices = async () => {
  try {
    services.value = await api.getServices();
  } catch {
    services.value = [];
  }
};

const fetchPauseStaff = async () => {
  try {
    const employees = await api.getEmployees();
    // Deaktivierte Mitarbeiter können weder Pausen noch Termine bekommen.
    const list = (Array.isArray(employees) ? employees : []).filter((employee) => employee.is_active !== false);
    staffEmployees.value = list;

    if (isAdmin.value) {
      pauseStaffEmployees.value = list;
      const stillValid = pauseUserIds.value.every((id) => list.some((employee) => employee.id === id));
      if (pauseUserIds.value.length === 0 || !stillValid) {
        pauseUserIds.value = user.value?.id ? [user.value.id] : (list[0]?.id ? [list[0].id] : []);
      }
    }

    if (
      appointmentBooking.value.employee_id == null ||
      !list.some((employee) => employee.id === appointmentBooking.value.employee_id)
    ) {
      appointmentBooking.value.employee_id = user.value?.id ?? list[0]?.id ?? null;
    }
  } catch {
    pauseStaffEmployees.value = [];
    staffEmployees.value = [];
  }
};

const getAvailableTimes = async () => {
  if (!appointmentBooking.value.service_ids.length || !appointmentBooking.value.date) {
    availableTimes.value = [];
    return;
  }

  try {
    const times = await api.getAdminTimes(
      appointmentBooking.value.service_ids,
      appointmentBooking.value.date,
      appointmentBooking.value.employee_id,
      customSegments.value.length > 0 ? segmentPayload() : null,
    );
    const payload = Array.isArray(times) ? { times } : times ?? {};
    availableTimes.value = payload.times ?? [];

    if (Array.isArray(payload.employees) && payload.employees.length) {
      suggestedEmployeeId.value = payload.suggested_employee_id ?? payload.employee_id ?? null;
      const stillValid = staffEmployees.value.some(
        (employee) => employee.id === appointmentBooking.value.employee_id,
      );
      if (!stillValid) {
        appointmentBooking.value.employee_id =
          suggestedEmployeeId.value ??
          (!isAdmin.value && user.value?.id ? user.value.id : null) ??
          staffEmployees.value[0]?.id ??
          null;
      }
    }

    if (
      availableTimes.value.length &&
      !availableTimes.value.includes(appointmentBooking.value.time)
    ) {
      appointmentBooking.value.time = availableTimes.value[0];
    }
  } catch {
    availableTimes.value = [];
  }

  await loadAdminCheckout();
};

// Slots hängen an Datum, Mitarbeiter und Leistungen — früher musste der Nutzer
// diese Änderungen über `@change`-Handler pro Feld auslösen.
watch(
  () => [
    appointmentBooking.value.date,
    appointmentBooking.value.employee_id,
    appointmentBooking.value.service_ids,
    customSegments.value,
  ],
  () => getAvailableTimes(),
  { deep: true },
);

// Wechseln die Leistungen, passen sich die Phasen dem neuen Vorschlag an.
watch(
  () => appointmentBooking.value.service_ids,
  (ids) => {
    if (customSegments.value.length === 0) return;
    customSegments.value = ids.length === 0 ? [] : segmentSeed.value.map((segment) => ({ ...segment }));
  },
  { deep: true },
);

watch(
  () => [
    appointmentBooking.value.time,
    appointmentBooking.value.email,
    appointmentBooking.value.customer_id,
  ],
  () => loadAdminCheckout(),
  { deep: true },
);

onMounted(() => {
  fetchServices();
  fetchPauseStaff();

  if (props.customer?.id) {
    createForOwnCustomer.value = false;
    selectCustomer(props.customer);
  }
});

const closeModal = () => {
  customerStore.clearSearch();
  emit("closeModal");
};
</script>

<style scoped>
.bm__choice {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
}

.bm__form {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.bm__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.bm__icon {
  display: inline-flex;
  width: 1.25rem;
  height: 1.25rem;
  color: #a3a3a3;
}

.bm__label {
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.bm__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.bm__chips--scroll {
  flex-wrap: nowrap;
  overflow-x: auto;
  padding-bottom: 0.25rem;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.bm__chips--scroll::-webkit-scrollbar {
  display: none;
}

.bm__chip {
  flex-shrink: 0;
  min-height: var(--tap-min, 44px);
  padding-inline: 0.875rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #e5e5e5;
  background-color: #262626;
  scroll-snap-align: start;
  cursor: pointer;
}

.bm__chip--active {
  border-color: var(--admin-gold, #8f6c3f);
  color: #fff;
  background-color: var(--admin-gold, #8f6c3f);
}

.bm__slots-block {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding-top: 0.25rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
}

.bm__selected {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.5rem 0.5rem 0.875rem;
  border: 1px solid var(--admin-gold, #8f6c3f);
  border-radius: 0.625rem;
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.bm__selected-text {
  min-width: 0;
  font-size: 0.875rem;
  color: #f5f5f5;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bm__results {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  max-height: 15rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.bm__empty {
  font-size: 0.8125rem;
  color: #737373;
}

.bm__price-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.bm__price-list li {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.8125rem;
  color: #e5e5e5;
}

.bm__price-summary {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
}

.bm__price-summary p {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.75rem;
  color: #8f8f8f;
}

.bm__discount {
  color: #86efac !important;
}

.bm__total {
  font-size: 0.9375rem !important;
  font-weight: 500;
  color: #fff !important;
}

.bm__voucher {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
}

.bm__voucher > :first-child {
  flex: 1 1 auto;
}

.bm__voucher-msg {
  font-size: 0.75rem;
}

.bm__voucher-msg--ok {
  color: #86efac;
}

.bm__voucher-msg--error {
  color: #fca5a5;
}
</style>
