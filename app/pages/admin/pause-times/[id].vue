<template>
  <div class="admin-page">
    <PageHeader title="Pause" :subtitle="pause?.name || undefined" back-to="/admin" />

    <AppSkeleton v-if="loading" :lines="4" variant="card" label="Pause wird geladen" />

    <ErrorState v-else-if="loadError" :message="loadError" :retrying="loading" @retry="fetchPause" />

    <form v-else-if="pause" class="pause" @submit.prevent="save">
      <p v-if="createdInfo" class="pause__created" role="status">{{ createdInfo }}</p>

      <AppSection title="Details">
        <AppSelect
          v-if="isAdmin && staffEmployees.length > 0"
          v-model="pause.user_id"
          label="Mitarbeiter"
          numeric
          :options="staffEmployees.map((employee) => ({
            value: employee.id,
            label: employee.staff_name || employee.display_name || employee.name,
          }))"
        />

        <AppField v-model="pause.name" label="Name" placeholder="Pause" />
        <AppField v-model="pause.date" label="Datum" type="date" required :error="errors.date" />

        <div class="pause__grid">
          <AppField v-model="pause.start_time" label="Startzeit" type="time" required :error="errors.start_time" />
          <AppField v-model="pause.end_time" label="Endzeit" type="time" required :error="errors.end_time" />
        </div>
      </AppSection>

      <AppSection title="Wiederholung">
        <AppSelect
          v-model="pause.recurring_type"
          label="Wiederholen"
          :options="[
            { value: '', label: 'Nein' },
            { value: 'daily', label: 'Täglich' },
            { value: 'weekly', label: 'Wöchentlich' },
            { value: 'monthly', label: 'Monatlich' },
          ]"
        />
        <AppField
          v-if="pause.recurring_type"
          v-model="pause.recurring_end_date"
          label="Ende der Wiederholung"
          type="date"
          :error="errors.recurring_end_date"
        />
        <p v-if="isSeries" class="pause__note">
          Änderungen gelten für alle Termine dieser Serie.
        </p>
      </AppSection>

      <div class="pause__actions">
        <AppButton variant="primary" type="submit" block :loading="saving">Speichern</AppButton>
        <AppButton variant="danger" block :loading="deleting" @click="removePause">Pause löschen</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup>
const route = useRoute();
const router = useRouter();
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin, canCancelAppointments } = useAuth();
const { askAboutConflicts } = useConflictPrompt();

const loading = ref(true);
const loadError = ref("");
const saving = ref(false);
const deleting = ref(false);
const errors = ref({});
const pause = ref(null);
const staffEmployees = ref([]);

/** Wiederkehrende Pausen kommen als `<id>-<instanz>` aus dem Kalender. */
const pauseId = computed(() => String(route.params.id).split("-")[0]);
const isSeries = computed(() => !!pause.value?.recurring_type);

/** „Erstellt von … am …“ – bei alten Pausen ist der Ersteller nicht bekannt. */
const createdInfo = computed(() => {
  if (!pause.value?.created_at) return "";
  const when = new Date(pause.value.created_at).toLocaleString("de-DE");
  return pause.value.created_by_name
    ? `Erstellt von ${pause.value.created_by_name} am ${when}`
    : `Erstellt am ${when}`;
});

const fetchStaff = async () => {
  if (!isAdmin.value) return;
  try {
    const employees = await api.getEmployees();
    staffEmployees.value = (Array.isArray(employees) ? employees : []).filter(
      (employee) => employee.is_active !== false || employee.id === pause.value?.user_id,
    );
  } catch {
    staffEmployees.value = [];
  }
};

const fetchPause = async () => {
  loading.value = true;
  loadError.value = "";
  try {
    const data = await api.getPauseTime(pauseId.value);
    pause.value = {
      ...data,
      date: data.date ? String(data.date).slice(0, 10) : "",
      start_time: data.start_time ? String(data.start_time).slice(0, 5) : "",
      end_time: data.end_time ? String(data.end_time).slice(0, 5) : "",
      recurring_type: data.recurring_type ?? "",
      recurring_end_date: data.recurring_end_date
        ? String(data.recurring_end_date).slice(0, 10)
        : "",
    };
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : "Pause konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const validate = () => {
  const next = {};
  if (!pause.value.date) next.date = "Datum fehlt.";
  if (!pause.value.start_time) next.start_time = "Startzeit fehlt.";
  if (!pause.value.end_time) next.end_time = "Endzeit fehlt.";
  if (
    pause.value.start_time &&
    pause.value.end_time &&
    pause.value.end_time <= pause.value.start_time
  ) {
    next.end_time = "Endzeit muss nach der Startzeit liegen.";
  }
  if (
    pause.value.recurring_type &&
    pause.value.recurring_end_date &&
    pause.value.recurring_end_date < pause.value.date
  ) {
    next.recurring_end_date = "Ende liegt vor dem Startdatum.";
  }
  errors.value = next;
  return Object.keys(next).length === 0;
};

const save = async () => {
  if (!validate()) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  const startTime = `${pause.value.start_time}:00`;
  const endTime = `${pause.value.end_time}:00`;
  const start = new Date(`1970-01-01T${startTime}Z`);
  const end = new Date(`1970-01-01T${endTime}Z`);

  const postBody = {
    date: pause.value.date,
    start_time: startTime,
    end_time: endTime,
    name: pause.value.name || "Pause",
    duration: (end - start) / 60000,
    user_id: pause.value.user_id,
  };

  if (pause.value.recurring_type) {
    postBody.recurring_type = pause.value.recurring_type;
    postBody.recurring_day = new Date(pause.value.date).getUTCDay();
    postBody.recurring_end_date = pause.value.recurring_end_date || null;
  } else {
    // Explizit null senden, sonst bleibt eine bestehende Wiederholung erhalten.
    postBody.recurring_type = null;
  }

  saving.value = true;
  try {
    const { conflicts } = await api.getPauseConflicts({
      ...postBody,
      recurring_type: postBody.recurring_type || null,
      recurring_end_date: postBody.recurring_end_date || null,
    });
    if (conflicts.length > 0) {
      const cancelIds = await askAboutConflicts({
        title: `${conflicts.length} Termin(e) in der Pause`,
        body: postBody.recurring_type
          ? "Diese Termine fallen in die Pause (Wiederholungen bis ein Jahr im Voraus)."
          : "Diese Termine fallen in die Pause.",
        conflicts,
        actionLabel: "Pause speichern",
        canCancel: canCancelAppointments.value,
      });
      if (cancelIds === null) return;
      if (cancelIds.length > 0) postBody.cancel_appointment_ids = cancelIds;
    }

    await api.updatePause(pauseId.value, postBody);
    toast.success("Pause wurde gespeichert.");
  } catch (error) {
    toast.fromError(error, "Pause konnte nicht gespeichert werden.");
  } finally {
    saving.value = false;
  }
};

const removePause = async () => {
  const ok = await confirm({
    title: "Pause löschen?",
    body: "Bei wiederkehrenden Pausen werden alle Termine dieser Serie entfernt.",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  deleting.value = true;
  try {
    await api.deletePause(pauseId.value);
    toast.success("Pause wurde gelöscht.");
    await router.push("/admin");
  } catch (error) {
    toast.fromError(error, "Löschen fehlgeschlagen.");
  } finally {
    deleting.value = false;
  }
};

onMounted(async () => {
  // Erst die Pause, damit ein ggf. deaktivierter zugewiesener Mitarbeiter in der Auswahl bleibt.
  await fetchPause();
  await fetchStaff();
});
</script>

<style scoped>
.pause {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.pause__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.pause__note {
  font-size: 0.75rem;
  color: #737373;
}

.pause__created {
  padding: 0.625rem 0.875rem;
  border: 1px solid var(--admin-border, #262626);
  border-radius: 0.625rem;
  font-size: 0.8125rem;
  color: #a3a3a3;
}

.pause__actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
