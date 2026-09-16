<template>
  <div class="admin-page">
    <PageHeader title="Kategorie bearbeiten" :subtitle="form?.name" back-to="/admin/categories" />

    <AppSkeleton v-if="!form" :lines="2" variant="card" label="Kategorie wird geladen" />

    <form v-else class="form" @submit.prevent="saveCategory">
      <AppSection title="Kategorie">
        <AppField v-model="form.name" label="Name" required :error="errors.name" />
        <AppField
          v-model="form.sort_order"
          label="Reihenfolge"
          type="number"
          inputmode="numeric"
          min="0"
          step="1"
          hint="Kleinere Zahlen erscheinen weiter oben."
        />
      </AppSection>

      <div class="form__actions">
        <AppButton variant="secondary" to="/admin/categories">Abbrechen</AppButton>
        <AppButton variant="primary" type="submit" :loading="saving">Speichern</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup>
const api = useBookingApi();
const route = useRoute();
const router = useRouter();
const toast = useToast();

const form = ref(null);
const saving = ref(false);
const errors = ref({});

const { data } = await useAsyncData(`category-${route.params.id}`, async () => {
  const categories = await api.getServiceCategories();
  return categories.find((item) => String(item.id) === String(route.params.id));
});

watchEffect(() => {
  if (data.value) {
    form.value = {
      name: data.value.name,
      sort_order: data.value.sort_order ?? 0,
    };
  }
});

const saveCategory = async () => {
  if (!form.value) return;
  if (!form.value.name.trim()) {
    errors.value = { name: "Name fehlt." };
    return;
  }
  errors.value = {};

  saving.value = true;
  try {
    await api.updateServiceCategory(route.params.id, {
      name: form.value.name,
      sort_order: Number(form.value.sort_order) || 0,
    });
    toast.success("Kategorie wurde gespeichert.");
    await router.push("/admin/categories");
  } catch (error) {
    toast.fromError(error, "Kategorie konnte nicht aktualisiert werden.");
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
