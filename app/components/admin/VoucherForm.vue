<template>
  <form class="voucher" @submit.prevent="save">
    <AppSection title="Gutschein">
      <AppField
        :model-value="form.code"
        label="Code"
        placeholder="z. B. NOIR20"
        required
        :error="errors.code"
        @update:model-value="form.code = String($event).toUpperCase()"
      />
      <AppField v-model="form.name" label="Bezeichnung (intern)" required :error="errors.name" />

      <SegmentedControl
        :model-value="form.type"
        aria-label="Gutschein-Typ"
        :options="[
          { value: 'percent', label: 'Prozent' },
          { value: 'fixed', label: 'Fixbetrag' },
        ]"
        @update:model-value="form.type = String($event)"
      />

      <AppField
        v-model="form.value"
        :label="form.type === 'percent' ? 'Wert (%)' : 'Wert (CHF)'"
        type="number"
        inputmode="decimal"
        min="0"
        step="0.01"
        required
        :error="errors.value"
      />

      <AppField
        v-if="form.type === 'percent'"
        v-model="form.max_discount"
        label="Max. Rabatt (CHF)"
        type="number"
        inputmode="decimal"
        min="0"
        hint="Optional — begrenzt den Rabattbetrag nach oben."
      />

      <AppField
        v-model="form.min_cart_total"
        label="Mindestwarenkorb (CHF)"
        type="number"
        inputmode="decimal"
        min="0"
        hint="Optional."
      />

      <AppSwitch v-model="form.is_active" label="Aktiv" hint="Inaktive Codes lassen sich nicht einlösen." />
    </AppSection>

    <AppSection title="Gültigkeit">
      <div class="voucher__grid">
        <AppField v-model="form.valid_from" label="Gültig ab" type="date" />
        <AppField v-model="form.valid_until" label="Gültig bis" type="date" />
      </div>

      <div class="voucher__grid">
        <AppField
          v-model="form.max_redemptions_total"
          label="Max. gesamt"
          type="number"
          inputmode="numeric"
          min="1"
        />
        <AppField
          v-model="form.max_redemptions_per_customer"
          label="Max. pro Kunde"
          type="number"
          inputmode="numeric"
          min="1"
        />
      </div>

      <MultiSelectSheet
        v-model="form.service_ids"
        label="Nur für Leistungen"
        placeholder="Alle Leistungen"
        hint="Leer lassen, damit der Code für alle Leistungen gilt."
        :options="services.map((service) => ({ value: service.id, label: service.name }))"
      />
    </AppSection>

    <AppButton variant="primary" type="submit" block :loading="saving">Speichern</AppButton>
  </form>
</template>

<script setup>
const props = defineProps({
  initial: { type: Object, default: null },
});
const emit = defineEmits(["saved"]);

const api = useBookingApi();
const toast = useToast();

const saving = ref(false);
const services = ref([]);
const errors = ref({});

const emptyForm = () => ({
  code: "",
  name: "",
  type: "percent",
  value: 10,
  min_cart_total: "",
  max_discount: "",
  valid_from: "",
  valid_until: "",
  max_redemptions_total: "",
  max_redemptions_per_customer: "",
  service_ids: [],
  is_active: true,
});

const form = ref(emptyForm());

const applyInitial = (voucher) => {
  if (!voucher) {
    form.value = emptyForm();
    return;
  }
  form.value = {
    code: voucher.code ?? "",
    name: voucher.name ?? "",
    type: voucher.type ?? "percent",
    value: Number(voucher.value) || 0,
    min_cart_total: voucher.min_cart_total ?? "",
    max_discount: voucher.max_discount ?? "",
    valid_from: voucher.valid_from ? String(voucher.valid_from).slice(0, 10) : "",
    valid_until: voucher.valid_until ? String(voucher.valid_until).slice(0, 10) : "",
    max_redemptions_total: voucher.max_redemptions_total ?? "",
    max_redemptions_per_customer: voucher.max_redemptions_per_customer ?? "",
    service_ids: Array.isArray(voucher.service_ids) ? [...voucher.service_ids] : [],
    is_active: voucher.is_active !== false,
  };
};

watch(() => props.initial, applyInitial, { immediate: true });

const toNullableNumber = (value) => {
  if (value === "" || value === null || value === undefined || Number.isNaN(Number(value))) {
    return null;
  }
  return Number(value);
};

const buildPayload = () => ({
  code: String(form.value.code || "").trim(),
  name: String(form.value.name || "").trim(),
  type: form.value.type,
  value: Number(form.value.value) || 0,
  min_cart_total: toNullableNumber(form.value.min_cart_total),
  max_discount: form.value.type === "percent" ? toNullableNumber(form.value.max_discount) : null,
  valid_from: form.value.valid_from || null,
  valid_until: form.value.valid_until || null,
  max_redemptions_total: toNullableNumber(form.value.max_redemptions_total),
  max_redemptions_per_customer: toNullableNumber(form.value.max_redemptions_per_customer),
  service_ids: form.value.service_ids?.length ? [...form.value.service_ids] : null,
  is_active: Boolean(form.value.is_active),
});

const validate = () => {
  const next = {};
  if (!form.value.code?.trim()) next.code = "Code fehlt.";
  if (!form.value.name?.trim()) next.name = "Bezeichnung fehlt.";
  if (!(Number(form.value.value) > 0)) next.value = "Wert muss grösser als 0 sein.";
  if (form.value.type === "percent" && Number(form.value.value) > 100) {
    next.value = "Prozentwert darf höchstens 100 sein.";
  }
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
    const payload = buildPayload();
    if (props.initial?.id) {
      await api.updateVoucher(props.initial.id, payload);
    } else {
      await api.createVoucher(payload);
    }
    toast.success("Gutschein wurde gespeichert.");
    emit("saved");
  } catch (error) {
    toast.fromError(error, "Gutschein konnte nicht gespeichert werden.");
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  try {
    services.value = await api.getServices(true);
  } catch {
    services.value = [];
  }
});
</script>

<style scoped>
.voucher {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.voucher__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}
</style>
