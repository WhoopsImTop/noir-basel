<template>
  <div class="admin-page">
    <PageHeader title="Buchung bearbeiten" :subtitle="subtitle" :back-to="`/admin/bookees/${route.params.id}`" />

    <AppSkeleton v-if="loading" :lines="5" variant="card" label="Buchung wird geladen" />

    <ErrorState v-else-if="loadError" :message="loadError" :retrying="loading" @retry="fetchAppointment" />

    <form v-else-if="appointment" class="edit" @submit.prevent="save">
      <AppSection title="Termin">
        <div class="edit__grid">
          <AppField v-model="appointment.date" label="Datum" type="date" required :error="errors.date" />
          <AppField v-model="appointment.time" label="Uhrzeit" type="time" required :error="errors.time" />
        </div>

        <AppSelect
          v-if="isAdmin && staffEmployees.length > 0"
          v-model="appointment.employee_id"
          label="Mitarbeiter"
          numeric
          :options="staffEmployees.map((employee) => ({
            value: employee.id,
            label: employee.staff_name || employee.display_name || employee.name,
          }))"
        />

        <MultiSelectSheet
          v-model="bookedServices"
          label="Leistungen"
          placeholder="Leistungen wählen"
          :options="serviceOptions"
          :error="errors.services"
        />

        <AppField
          v-model="appointment.edited_duration"
          label="Eigene Dauer"
          type="number"
          inputmode="numeric"
          min="0"
          step="5"
          placeholder="Dauer in Minuten"
          hint="Leer lassen, um die Dauer der Leistungen zu übernehmen."
        />
      </AppSection>

      <AppSection title="Kunde">
        <AppField v-model="appointment.customer.name" label="Name" autocomplete="name" required :error="errors.name" />
        <AppField v-model="appointment.customer.email" label="E-Mail" type="email" autocomplete="email" />
        <AppField v-model="details.phone" label="Telefon" type="tel" autocomplete="tel" />
        <AppField v-model="details.notes" label="Notiz" textarea :rows="3" />
        <AppField v-model="details.instagram" label="Instagram" />
        <AppField v-model="details.birthday" label="Geburtstag" />
      </AppSection>

      <div class="edit__actions">
        <AppButton variant="secondary" :to="`/admin/bookees/${route.params.id}`">Abbrechen</AppButton>
        <AppButton variant="primary" type="submit" :loading="saving">Speichern</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup>
const route = useRoute();
const router = useRouter();
const api = useBookingApi();
const toast = useToast();
const { isAdmin, canEditAppointments, getUser } = useAuth();

const loading = ref(true);
const loadError = ref("");
const saving = ref(false);
const errors = ref({});
const appointment = ref(null);
const bookedServices = ref([]);
const staffEmployees = ref([]);
const services = ref([]);

const details = computed(() => appointment.value?.customer?.customer_details ?? {});

const subtitle = computed(() => appointment.value?.customer?.name || undefined);

const serviceOptions = computed(() =>
  services.value.map((service) => ({
    value: service.id,
    label: service.name,
    hint: service.step ? `${service.step} Min` : undefined,
  })),
);

const fetchStaff = async () => {
  if (!isAdmin.value) return;
  try {
    const employees = await api.getEmployees();
    staffEmployees.value = Array.isArray(employees) ? employees : [];
  } catch {
    staffEmployees.value = [];
  }
};

const fetchServices = async () => {
  try {
    services.value = await api.getServices(true);
  } catch {
    services.value = [];
  }
};

const fetchAppointment = async () => {
  loading.value = true;
  loadError.value = "";
  try {
    const data = await api.getAppointment(route.params.id);

    const me = getUser();
    const isOwn =
      me && data?.employee_id != null ? Number(data.employee_id) === Number(me.id) : false;
    if (!isAdmin.value && !(canEditAppointments.value && isOwn)) {
      await router.replace(`/admin/bookees/${route.params.id}`);
      return;
    }

    // Die API liefert customer_details je nach Kunde auch mal als null.
    data.customer = data.customer ?? {};
    data.customer.customer_details = data.customer.customer_details ?? {};

    appointment.value = data;
    bookedServices.value = (data.services || []).map((service) => service.id);
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : "Buchung konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const validate = () => {
  const next = {};
  if (!appointment.value.date) next.date = "Datum fehlt.";
  if (!appointment.value.time) next.time = "Uhrzeit fehlt.";
  if (bookedServices.value.length === 0) next.services = "Mindestens eine Leistung wählen.";
  if (!appointment.value.customer?.name?.trim()) next.name = "Name fehlt.";
  errors.value = next;
  return Object.keys(next).length === 0;
};

const save = async () => {
  if (!validate()) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  saving.value = true;
  try {
    await api.updateAppointment(appointment.value.id, {
      service_ids: bookedServices.value,
      date: appointment.value.date,
      time: appointment.value.time,
      edited_duration: appointment.value.edited_duration,
      name: appointment.value.customer.name,
      email: appointment.value.customer.email,
      phone: details.value.phone,
      notes: details.value.notes,
      instagram: details.value.instagram,
      birthday: details.value.birthday,
      user_id: appointment.value.user_id,
      employee_id: appointment.value.employee_id,
    });
    toast.success("Buchung wurde geändert.");
    await router.push(`/admin/bookees/${appointment.value.id}`);
  } catch (error) {
    toast.fromError(error, "Änderung fehlgeschlagen.");
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  await Promise.all([fetchAppointment(), fetchServices(), fetchStaff()]);
});
</script>

<style scoped>
.edit {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.edit__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.edit__actions {
  display: flex;
  gap: 0.5rem;
}

.edit__actions > * {
  flex: 1 1 0;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
