<template>
  <div class="admin-page">
    <PageHeader title="Leistung bearbeiten" :subtitle="serviceData.name" back-to="/admin/services" />

    <div class="edit">
      <form @submit.prevent="updateService">
        <AppSection title="Leistung">
          <AppField v-model="serviceData.name" label="Name" required :error="errors.name" />
          <AppField v-model="serviceData.description" label="Beschreibung" textarea :rows="3" />

          <div class="edit__grid">
            <AppField
              v-model="serviceData.step"
              label="Dauer (Min)"
              type="number"
              inputmode="numeric"
              min="0"
              step="5"
              required
              :disabled="serviceSegments.length > 0"
              :hint="serviceSegments.length > 0 ? 'Wird aus den Phasen berechnet.' : undefined"
              :error="errors.step"
            />
            <AppField
              v-model="serviceData.price"
              label="Listenpreis (CHF)"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.05"
              required
              :error="errors.price"
            />
          </div>

          <ServiceSegmentsEditor v-model="serviceSegments" :fallback-duration="serviceData.step" />

          <AppSwitch
            v-model="serviceData.requires_deposit"
            label="Anzahlung erforderlich"
            hint="Online-Buchungen mit dieser Leistung zahlen immer eine Anzahlung über Stripe – unabhängig vom Betrag. Höhe und Frist unter „Anzahlungen“."
          />

          <p v-if="activeSalePreview" class="edit__sale">
            Aktuell auf der Website:
            <span class="edit__sale-old">{{ serviceData.price }} CHF</span>
            <span class="edit__sale-new">{{ activeSalePreview.price }} CHF</span>
            <span class="edit__sale-range">
              gültig ab {{ activeSalePreview.start_date }}
              <template v-if="activeSalePreview.end_date">
                bis {{ activeSalePreview.end_date }}
              </template>
            </span>
          </p>

          <AppSelect
            v-model="serviceData.category_id"
            label="Kategorie"
            numeric
            placeholder="Keine Kategorie"
            :options="categories.map((category) => ({ value: category.id, label: category.name }))"
          />

          <MultiSelectSheet
            v-model="selectedEmployeeIds"
            label="Mitarbeiter"
            placeholder="Alle Mitarbeiter"
            hint="Nur gewählte Mitarbeiter bieten diese Leistung online an."
            :options="employees.map((employee) => ({
              value: employee.id,
              label: employee.staff_name || employee.display_name || employee.name,
            }))"
          />

          <MultiSelectSheet
            v-model="selectedAddonIds"
            label="Zusatzleistungen (Upselling)"
            placeholder="Keine Vorschläge"
            hint="Werden bei der Online-Buchung nach dieser Leistung als „Passt dazu“ angeboten – in der gewählten Reihenfolge."
            searchable
            search-placeholder="Leistung suchen"
            :options="addonOptions"
          />

          <AppButton variant="primary" type="submit" block :loading="saving">Speichern</AppButton>
        </AppSection>
      </form>

      <AppSection title="Gespeicherte Preisanpassungen" flush>
        <EmptyState
          v-if="allPriceAdjustments.length === 0"
          title="Keine zeitliche Preisanpassung"
          body="Aktionspreise lassen sich unten für einen Zeitraum hinterlegen."
        />

        <template v-else>
          <ListRow
            v-for="adjustment in allPriceAdjustments"
            :key="adjustment.id"
            :title="`${adjustment.price} CHF`"
            :subtitle="`${adjustment.start_date} – ${adjustment.end_date ?? 'unbegrenzt'}`"
          >
            <template #trailing>
              <AppIconButton
                label="Preisanpassung löschen"
                danger
                :disabled="busyAdjustmentId === adjustment.id"
                @click="deletePriceAdjustment(adjustment.id)"
              >
                <AppIcon name="trash" />
              </AppIconButton>
            </template>
          </ListRow>
        </template>
      </AppSection>

      <form @submit.prevent="setPriceAdjustment">
        <AppSection
          title="Preisanpassung hinterlegen"
          description="Temporärer Preis für einen Zeitraum — liegt er unter dem Listenpreis, erscheint online ein Streichpreis."
        >
          <div class="edit__grid">
            <AppField v-model="priceAdjustment.start" label="Von" type="date" required :error="errors.start" />
            <AppField v-model="priceAdjustment.end" label="Bis (optional)" type="date" />
          </div>

          <AppField
            v-model="priceAdjustment.price"
            label="Neuer Preis (CHF)"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.05"
            required
            :error="errors.adjustmentPrice"
          />

          <AppButton variant="secondary" type="submit" block :loading="savingAdjustment">
            Preisanpassung speichern
          </AppButton>
        </AppSection>
      </form>
    </div>
  </div>
</template>

<script setup>
import { isApiError } from "~/utils/api";

const route = useRoute();
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();

const saving = ref(false);
const savingAdjustment = ref(false);
const busyAdjustmentId = ref(null);
const errors = ref({});

const { data: categoriesData } = await useAsyncData("categories-for-service-edit", () =>
  api.getServiceCategories(),
);
const categories = computed(() => categoriesData.value ?? []);

const serviceData = ref({
  name: "",
  description: "",
  step: 0,
  price: 0,
  category_id: null,
  requires_deposit: false,
});

const priceAdjustment = ref({ start: "", end: "", price: 0 });
const allPriceAdjustments = ref([]);
const employees = ref([]);
const selectedEmployeeIds = ref([]);
const serviceSegments = ref([]);
const allServices = ref([]);
const selectedAddonIds = ref([]);

const addonOptions = computed(() =>
  allServices.value
    .filter((service) => service.id !== Number(route.params.id))
    .map((service) => ({
      value: service.id,
      label: service.name,
      trailing: `${service.step ?? "?"} Min · ${service.price} CHF`,
    })),
);

watch(
  serviceSegments,
  (segments) => {
    if (segments.length > 0) {
      serviceData.value.step = segments.reduce((sum, segment) => sum + Number(segment.duration_minutes || 0), 0);
    }
  },
  { deep: true },
);

const today = toIsoDate(new Date());

const isAdjustmentActive = (adjustment) =>
  adjustment.start_date <= today && (!adjustment.end_date || adjustment.end_date >= today);

const activeSalePreview = computed(() => {
  const active = allPriceAdjustments.value.find(isAdjustmentActive);
  if (!active || Number(active.price) >= Number(serviceData.value.price)) return null;
  return active;
});

const fetchService = async () => {
  serviceData.value = await api.getService(route.params.id);
  selectedEmployeeIds.value = (serviceData.value.employees || []).map((employee) => employee.id);
  selectedAddonIds.value = [...(serviceData.value.addon_ids || [])];
  serviceSegments.value = (serviceData.value.segments || [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((segment) => ({ duration_minutes: segment.duration_minutes, is_gap: segment.is_gap, label: segment.label ?? "" }));
};

const loadEmployees = async () => {
  try {
    employees.value = await api.getEmployees();
  } catch {
    employees.value = [];
  }
};

const loadPriceAdjustments = async () => {
  try {
    const data = await api.getPriceAdjustments(route.params.id);
    allPriceAdjustments.value = Array.isArray(data) ? data : data ? [data] : [];
  } catch (error) {
    // 404 heisst schlicht: für diese Leistung gibt es noch keine Anpassung.
    if (!isApiError(error) || error.status !== 404) {
      console.error(error);
    }
    allPriceAdjustments.value = [];
  }
};

const loadAllServices = async () => {
  try {
    allServices.value = await api.getServices(true);
  } catch {
    allServices.value = [];
  }
};

await fetchService();
await loadEmployees();
await loadAllServices();
await loadPriceAdjustments();

const updateService = async () => {
  const next = {};
  if (!serviceData.value.name?.trim()) next.name = "Name fehlt.";
  if (!(Number(serviceData.value.step) > 0)) next.step = "Dauer muss grösser als 0 sein.";
  if (!(Number(serviceData.value.price) >= 0)) next.price = "Preis darf nicht negativ sein.";
  if (serviceSegments.value.some((segment) => !(Number(segment.duration_minutes) > 0))) {
    next.step = "Alle Phasen brauchen eine Dauer grösser als 0.";
  }
  errors.value = next;
  if (Object.keys(next).length > 0) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  saving.value = true;
  try {
    await api.updateService(route.params.id, {
      name: serviceData.value.name,
      description: serviceData.value.description,
      step: Number(serviceData.value.step),
      price: Number(serviceData.value.price),
      category_id: serviceData.value.category_id || null,
      requires_deposit: !!serviceData.value.requires_deposit,
      segments: serviceSegments.value.map((segment) => ({
        duration_minutes: Number(segment.duration_minutes),
        is_gap: !!segment.is_gap,
        label: segment.label?.trim() || null,
      })),
    });
    await api.syncServiceEmployees(route.params.id, selectedEmployeeIds.value);
    await api.syncServiceAddons(route.params.id, selectedAddonIds.value);
    await fetchService();
    toast.success("Leistung wurde aktualisiert.");
  } catch (error) {
    toast.fromError(error, "Leistung konnte nicht aktualisiert werden.");
  } finally {
    saving.value = false;
  }
};

const setPriceAdjustment = async () => {
  const next = {};
  if (!priceAdjustment.value.start) next.start = "Startdatum fehlt.";
  if (!(Number(priceAdjustment.value.price) > 0)) next.adjustmentPrice = "Preis fehlt.";
  errors.value = next;
  if (Object.keys(next).length > 0) return;

  savingAdjustment.value = true;
  try {
    await api.createPriceAdjustment({
      start_date: priceAdjustment.value.start,
      end_date: priceAdjustment.value.end || null,
      price: Number(priceAdjustment.value.price),
      services_id: Number(route.params.id),
    });
    toast.success("Preisanpassung wurde hinterlegt.");
    priceAdjustment.value = { start: "", end: "", price: 0 };
    await loadPriceAdjustments();
  } catch (error) {
    toast.fromError(error, "Preisanpassung konnte nicht gespeichert werden.");
  } finally {
    savingAdjustment.value = false;
  }
};

const deletePriceAdjustment = async (id) => {
  const ok = await confirm({
    title: "Preisanpassung löschen?",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyAdjustmentId.value = id;
  try {
    await api.deletePriceAdjustment(id);
    allPriceAdjustments.value = allPriceAdjustments.value.filter((item) => item.id !== id);
    toast.success("Preisanpassung wurde gelöscht.");
  } catch (error) {
    toast.fromError(error, "Preisanpassung konnte nicht gelöscht werden.");
  } finally {
    busyAdjustmentId.value = null;
  }
};
</script>

<style scoped>
.edit {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.edit__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.edit__sale {
  font-size: 0.8125rem;
  color: #a3a3a3;
}

.edit__sale-old {
  margin-left: 0.25rem;
  color: #737373;
  text-decoration: line-through;
}

.edit__sale-new {
  margin-left: 0.25rem;
  color: var(--admin-gold-bright, #d4a574);
}

.edit__sale-range {
  display: block;
  margin-top: 0.125rem;
  font-size: 0.6875rem;
  color: #737373;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
