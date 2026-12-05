<template>
  <div class="admin-page">
    <PageHeader title="Leistung anlegen" back-to="/admin/services" />

    <form class="form" @submit.prevent="saveService">
      <AppSection title="Leistung">
        <AppField v-model="form.name" label="Name" placeholder="z. B. Herrenschnitt" required :error="errors.name" />
        <AppField v-model="form.description" label="Beschreibung" textarea :rows="3" />

        <div class="form__grid">
          <AppField
            v-model="form.step"
            label="Dauer (Min)"
            type="number"
            inputmode="numeric"
            min="0"
            step="5"
            required
            :disabled="formSegments.length > 0"
            :hint="formSegments.length > 0 ? 'Wird aus den Phasen berechnet.' : undefined"
            :error="errors.step"
          />
          <AppField
            v-model="form.price"
            label="Preis (CHF)"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.05"
            required
            :error="errors.price"
          />
        </div>

        <AppSelect
          v-model="form.category_id"
          label="Kategorie"
          numeric
          placeholder="Keine Kategorie"
          :options="categories.map((category) => ({ value: category.id, label: category.name }))"
        />

        <ServiceSegmentsEditor v-model="formSegments" :fallback-duration="form.step" />
        <AppSwitch
          v-model="form.requires_deposit"
          label="Anzahlung erforderlich"
          hint="Online-Buchungen mit dieser Leistung zahlen immer eine Anzahlung über Stripe – unabhängig vom Betrag. Höhe und Frist unter „Anzahlungen“."
        />
      </AppSection>

      <div class="form__actions">
        <AppButton variant="secondary" to="/admin/services">Abbrechen</AppButton>
        <AppButton variant="primary" type="submit" :loading="saving">Speichern</AppButton>
      </div>
    </form>
  </div>
</template>

<script setup>
const api = useBookingApi();
const router = useRouter();
const toast = useToast();

const { data: categoriesData } = await useAsyncData("categories-for-service", () =>
  api.getServiceCategories(),
);
const categories = computed(() => categoriesData.value ?? []);

const saving = ref(false);
const errors = ref({});

const form = ref({
  name: "",
  description: "",
  step: 30,
  price: 0,
  category_id: null,
  requires_deposit: false,
});
const formSegments = ref([]);

watch(
  formSegments,
  (segments) => {
    if (segments.length > 0) {
      form.value.step = segments.reduce((sum, segment) => sum + Number(segment.duration_minutes || 0), 0);
    }
  },
  { deep: true },
);

const validate = () => {
  const next = {};
  if (!form.value.name.trim()) next.name = "Name fehlt.";
  if (!(Number(form.value.step) > 0)) next.step = "Dauer muss grösser als 0 sein.";
  if (!(Number(form.value.price) >= 0)) next.price = "Preis darf nicht negativ sein.";
  if (formSegments.value.some((segment) => !(Number(segment.duration_minutes) > 0))) {
    next.step = "Alle Phasen brauchen eine Dauer grösser als 0.";
  }
  errors.value = next;
  return Object.keys(next).length === 0;
};

const saveService = async () => {
  if (!validate()) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  saving.value = true;
  try {
    await api.createService({
      name: form.value.name,
      description: form.value.description,
      step: Number(form.value.step),
      price: Number(form.value.price),
      category_id: form.value.category_id || null,
      requires_deposit: !!form.value.requires_deposit,
      segments: formSegments.value.map((segment) => ({
        duration_minutes: Number(segment.duration_minutes),
        is_gap: !!segment.is_gap,
        label: segment.label?.trim() || null,
      })),
    });
    toast.success("Leistung wurde erstellt.");
    await router.push("/admin/services");
  } catch (error) {
    toast.fromError(error, "Leistung konnte nicht erstellt werden.");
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

.form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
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
