<template>
  <div class="admin-page">
    <PageHeader title="Leistungen" subtitle="Katalog, Dauer und Preise">
      <template #trailing>
        <AppIconButton label="Neue Leistung" to="/admin/services/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
      <template #actions>
        <AppButton variant="secondary" to="/admin/categories">Kategorien</AppButton>
        <AppButton variant="secondary" to="/admin/vouchers">Gutscheine</AppButton>
      </template>
    </PageHeader>

    <div class="catalog">
      <AppSection
        title="Zeitabhängige Preise"
        description="Gelten für alle Leistungen bei Online-Buchungen."
      >
        <div v-for="rule in priceRules" :key="rule.key" class="catalog__rule">
          <p class="catalog__rule-title">{{ rule.label }}</p>
          <div class="catalog__rule-grid">
            <AppField
              :model-value="rule.time.value"
              label="Ab"
              type="time"
              @update:model-value="onRuleChange(rule.timeKey, rule.time, $event)"
            />
            <AppField
              :model-value="rule.price.value"
              label="Preis (CHF)"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.05"
              @update:model-value="onRuleChange(rule.priceKey, rule.price, $event)"
            />
          </div>
        </div>

        <div class="catalog__rule">
          <p class="catalog__rule-title">Überschneidungs-Puffer</p>
          <AppField
            :model-value="lateBookerOverlapBuffer"
            label="Puffer (Min.)"
            type="number"
            inputmode="numeric"
            min="0"
            step="1"
            hint="Reicht eine Buchung durch ihre Dauer um mehr als diesen Puffer in den Late-Booker-Zeitraum hinein, wird ebenfalls der Late-Booker-Preis berechnet — auch wenn sie vorher startet."
            @update:model-value="onRuleChange('late_booker_overlap_buffer_minutes', lateBookerOverlapBuffer, $event)"
          />
        </div>
      </AppSection>

      <AppSection title="Alle Leistungen" flush>
        <AppSkeleton v-if="loading" :lines="4" variant="card" label="Leistungen werden geladen" />

        <EmptyState v-else-if="services.length === 0" title="Noch keine Leistungen angelegt">
          <AppButton variant="primary" to="/admin/services/new">Leistung anlegen</AppButton>
        </EmptyState>

        <template v-else>
          <ListRow
            v-for="service in services"
            :key="service.id"
            :title="service.name"
            :subtitle="serviceSubtitle(service)"
          >
            <template #trailing>
              <AppIconButton label="Bearbeiten" :to="`/admin/services/${service.id}/edit`">
                <AppIcon name="edit" />
              </AppIconButton>
              <AppIconButton
                label="Löschen"
                danger
                :disabled="busyId === service.id"
                @click="deleteService(service.id)"
              >
                <AppIcon name="trash" />
              </AppIconButton>
            </template>
          </ListRow>
        </template>
      </AppSection>
    </div>
  </div>
</template>

<script setup>
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();

const SETTINGS_KEYS = [
  "early_bird_price",
  "late_booker_price",
  "early_bird_time",
  "late_booker_time",
  "late_night_time",
  "late_night_price",
  "late_booker_overlap_buffer_minutes",
];

const earlyBirdTime = ref("");
const earlyBirdPrice = ref(0);
const afterSixTime = ref("");
const afterSixPrice = ref(0);
const lateNightTime = ref("");
const lateNightPrice = ref(0);
const lateBookerOverlapBuffer = ref(30);

const services = ref([]);
const loading = ref(true);
const busyId = ref(null);

const priceRules = computed(() => [
  {
    key: "early",
    label: "Early Bird",
    timeKey: "early_bird_time",
    priceKey: "early_bird_price",
    time: earlyBirdTime,
    price: earlyBirdPrice,
  },
  {
    key: "evening",
    label: "Abends",
    timeKey: "late_booker_time",
    priceKey: "late_booker_price",
    time: afterSixTime,
    price: afterSixPrice,
  },
  {
    key: "night",
    label: "Spätabends",
    timeKey: "late_night_time",
    priceKey: "late_night_price",
    time: lateNightTime,
    price: lateNightPrice,
  },
]);

const serviceSubtitle = (service) =>
  [service.category?.name, `${service.step} Min`, `${service.price} CHF`]
    .filter(Boolean)
    .join(" · ");

const loadSettings = async () => {
  try {
    const data = await api.getSettings(SETTINGS_KEYS, true);
    earlyBirdPrice.value = Number(data.early_bird_price ?? 0);
    afterSixPrice.value = Number(data.late_booker_price ?? 0);
    lateNightPrice.value = Number(data.late_night_price ?? 0);
    earlyBirdTime.value = String(data.early_bird_time ?? "");
    afterSixTime.value = String(data.late_booker_time ?? "");
    lateNightTime.value = String(data.late_night_time ?? "");
    lateBookerOverlapBuffer.value = Number(data.late_booker_overlap_buffer_minutes ?? 30);
  } catch {
    // Ohne Einstellungen bleibt die Liste nutzbar.
  }
};

const fetchServices = async () => {
  loading.value = true;
  try {
    services.value = await api.getServices(true);
  } catch (error) {
    toast.fromError(error, "Leistungen konnten nicht geladen werden.");
  } finally {
    loading.value = false;
  }
};

/** Speichert direkt beim Ändern — ein separater Speichern-Button lohnt hier nicht. */
const onRuleChange = async (key, target, value) => {
  target.value = value;
  try {
    await api.updateSetting(key, value);
    toast.success("Wert aktualisiert.");
  } catch (error) {
    toast.fromError(error, "Wert konnte nicht aktualisiert werden.");
  }
};

const deleteService = async (id) => {
  const ok = await confirm({
    title: "Leistung löschen?",
    body: "Bestehende Buchungen dieser Leistung bleiben erhalten.",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyId.value = id;
  try {
    await api.deleteService(id);
    toast.success("Leistung wurde gelöscht.");
    await fetchServices();
  } catch (error) {
    toast.fromError(error, "Leistung konnte nicht gelöscht werden.");
  } finally {
    busyId.value = null;
  }
};

onMounted(() => {
  loadSettings();
  fetchServices();
});
</script>

<style scoped>
.catalog {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.catalog__rule + .catalog__rule {
  padding-top: 0.75rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
}

.catalog__rule-title {
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  color: #e5e5e5;
}

.catalog__rule-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
