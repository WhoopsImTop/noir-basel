<template>
  <div class="admin-page">
    <PageHeader title="Kunde anlegen" back-to="/admin/reporting" />

    <form class="form" @submit.prevent="saveCustomer">
      <AppSection title="Kontakt">
        <AppField v-model="form.name" label="Name" autocomplete="name" required :error="errors.name" />
        <AppField v-model="form.email" label="E-Mail" type="email" autocomplete="email" required :error="errors.email" />
        <AppField v-model="form.phone" label="Telefon" type="tel" autocomplete="tel" required :error="errors.phone" />
      </AppSection>

      <div class="form__actions">
        <AppButton variant="secondary" to="/admin/reporting">Abbrechen</AppButton>
        <AppButton variant="primary" type="submit" :loading="saving">Speichern</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup>
const api = useBookingApi();
const router = useRouter();
const toast = useToast();

const saving = ref(false);
const errors = ref({});
const form = ref({ name: "", email: "", phone: "" });

const saveCustomer = async () => {
  const next = {};
  if (!form.value.name.trim()) next.name = "Name fehlt.";
  if (!form.value.email.trim()) next.email = "E-Mail fehlt.";
  if (!form.value.phone.trim()) next.phone = "Telefon fehlt.";
  errors.value = next;
  if (Object.keys(next).length > 0) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  saving.value = true;
  try {
    await api.createCustomer({ ...form.value });
    toast.success("Kunde wurde erstellt.");
    await router.push("/admin/reporting");
  } catch (error) {
    toast.fromError(error, "Kunde konnte nicht erstellt werden.");
  } finally {
    saving.value = false;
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

<style>
#usercentrics-root {
  display: none;
}
</style>
