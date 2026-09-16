<template>
  <div class="admin-page">
    <PageHeader title="Mitarbeiter anlegen" back-to="/admin/employees" />

    <form class="form" @submit.prevent="submit">
      <AppSection title="Zugang">
        <AppField v-model="form.name" label="Name" autocomplete="name" required :error="errors.name" />
        <AppField v-model="form.display_name" label="Anzeigename" hint="Erscheint im Kalender und online." />
        <AppField v-model="form.email" label="E-Mail" type="email" autocomplete="email" required :error="errors.email" />
        <AppField
          v-model="form.password"
          label="Passwort"
          type="password"
          autocomplete="new-password"
          required
          hint="Mindestens 8 Zeichen."
          :error="errors.password"
        />

        <MultiSelectSheet
          v-model="form.service_ids"
          label="Leistungen"
          placeholder="Keine Leistungen zugeordnet"
          :options="services.map((service) => ({ value: service.id, label: service.name }))"
        />
      </AppSection>

      <div class="form__actions">
        <AppButton variant="secondary" to="/admin/employees">Abbrechen</AppButton>
        <AppButton variant="primary" type="submit" :loading="loading">Anlegen</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import type { Service } from "~/types/booking";

definePageMeta({ layout: "admin", middleware: "auth" });
defineI18nRoute(false);

const api = useBookingApi();
const router = useRouter();
const toast = useToast();
const { isAdmin } = useAuth();

const services = ref<Service[]>([]);
const loading = ref(false);
const errors = ref<Record<string, string>>({});

const form = reactive({
  name: "",
  display_name: "",
  email: "",
  password: "",
  service_ids: [] as number[],
});

onMounted(async () => {
  if (!isAdmin.value) {
    await router.replace("/admin");
    return;
  }
  try {
    services.value = await api.getServices(true);
  } catch {
    services.value = [];
  }
});

const submit = async () => {
  const next: Record<string, string> = {};
  if (!form.name.trim()) next.name = "Name fehlt.";
  if (!form.email.trim()) next.email = "E-Mail fehlt.";
  if (form.password.length < 8) next.password = "Mindestens 8 Zeichen.";
  errors.value = next;
  if (Object.keys(next).length > 0) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  loading.value = true;
  try {
    const employee = await api.createEmployee({ ...form });
    toast.success("Mitarbeiter wurde angelegt.");
    await router.push(`/admin/employees/${employee.id}`);
  } catch (error) {
    toast.fromError(error, "Anlegen fehlgeschlagen.");
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form__actions {
  display: flex;
  gap: 0.5rem;
}

.form__actions > * {
  flex: 1 1 0;
}
</style>
