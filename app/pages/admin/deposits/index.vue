<template>
  <div class="admin-page">
    <PageHeader title="Anzahlungen" subtitle="Online-Anzahlung über Stripe bei der Buchung" back-to="/admin/services" />

    <ErrorState v-if="settingsError && !settings" :message="settingsError.message" @retry="refreshSettings" />
    <AppSkeleton v-else-if="!settings" :lines="4" variant="card" label="Einstellungen werden geladen" />

    <template v-else>
      <p v-if="!settings.stripe_configured" class="dep-alert dep-alert--warn" role="status">
        Stripe ist auf dem Server noch nicht eingerichtet. Damit Anzahlungen funktionieren, braucht der Server
        <code>STRIPE_SECRET</code> und <code>STRIPE_WEBHOOK_SECRET</code> (siehe <code>.env.example</code>).
      </p>
      <p v-else-if="!settings.webhook_configured" class="dep-alert dep-alert--warn" role="status">
        Der Stripe-Webhook fehlt (<code>STRIPE_WEBHOOK_SECRET</code>). Zahlungen werden trotzdem erkannt, sobald
        Kund:innen auf die Zahlungsseite zurückkehren – mit Webhook aber zuverlässiger.
      </p>
      <p v-if="settings.stripe_configured && settings.test_mode" class="dep-alert" role="status">
        Testmodus: Es fliesst kein echtes Geld (Testkarte 4242 4242 4242 4242).
      </p>

      <form class="dep-form" @submit.prevent="save">
        <AppSection title="Einstellungen">
          <AppSwitch
            v-model="form.enabled"
            label="Anzahlungen verlangen"
            :disabled="!settings.stripe_configured"
            hint="Gilt nur für Online-Buchungen. Termine, die das Team im Admin anlegt, brauchen keine Anzahlung."
          />

          <AppField
            v-model="form.min_total"
            label="Ab Gesamtbetrag (CHF)"
            type="number"
            min="0"
            step="1"
            placeholder="Keine Grenze"
            :error="errors.min_total"
            hint="Buchungen ab diesem Betrag (nach Gutschein) zahlen eine Anzahlung. Leer lassen, wenn nur einzelne Leistungen eine verlangen."
          />

          <SegmentedControl v-model="form.type" :options="typeOptions" aria-label="Art der Anzahlung" />
          <AppField
            v-model="form.value"
            :label="form.type === 'percent' ? 'Höhe (% vom Gesamtbetrag)' : 'Höhe (CHF)'"
            type="number"
            min="1"
            :max="form.type === 'percent' ? 100 : undefined"
            step="1"
            required
            :error="errors.value"
            :hint="form.type === 'percent' ? 'Wird auf ganze Franken gerundet.' : 'Höchstens der Gesamtbetrag der Buchung.'"
          />

          <AppField
            v-model="form.refund_hours"
            label="Kostenlos stornierbar bis (Stunden vor Termin)"
            type="number"
            min="0"
            step="1"
            required
            :error="errors.refund_hours"
            hint="Storniert die Kundin/der Kunde früher, wird die Anzahlung automatisch erstattet – später bleibt sie beim Salon. Sagt der Salon ab, wird immer erstattet."
          />

          <p class="dep-note">
            Leistungen, die immer eine Anzahlung brauchen, markierst du unter
            <NuxtLink to="/admin/services">Leistungen</NuxtLink> mit „Anzahlung erforderlich“.
            Während der Zahlung ist der Termin {{ settings.hold_minutes }} Minuten reserviert; wird nicht bezahlt, wird er
            automatisch wieder frei.
          </p>

          <p v-if="example" class="dep-note">Beispiel: {{ example }}</p>

          <AppButton type="submit" variant="primary" block :loading="saving">Speichern</AppButton>
        </AppSection>
      </form>

      <AppSection title="Letzte Anzahlungen" flush>
        <AppSkeleton v-if="entriesPending && !entries.length" :lines="3" label="Anzahlungen werden geladen" />
        <EmptyState v-else-if="!entries.length" title="Noch keine Anzahlungen" />
        <div v-else class="dep-list">
          <ListRow
            v-for="entry in entries"
            :key="entry.id"
            :title="entry.customer_name || 'Unbekannt'"
            :subtitle="entrySubtitle(entry)"
            :to="`/admin/bookees/${entry.id}`"
          >
            <template #trailing>
              <span class="dep-state" :class="`dep-state--${entry.deposit_status}`">{{ STATUS_LABELS[entry.deposit_status] }}</span>
            </template>
          </ListRow>
        </div>
      </AppSection>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { DepositEntry, DepositSettings, DepositStatus } from "~/types/booking";
import { isApiError } from "~/utils/api";
import { fieldErrorsFrom } from "~/utils/mailBlocks";

const api = useBookingApi();
const toast = useToast();

const STATUS_LABELS: Record<DepositStatus, string> = {
  pending: "Offen",
  paid: "Bezahlt",
  refunded: "Erstattet",
  refund_failed: "Erstattung fehlgeschlagen",
  expired: "Nicht bezahlt",
};

const typeOptions = [
  { value: "percent", label: "Prozent" },
  { value: "fixed", label: "Fester Betrag" },
];

const {
  data: settings,
  error: settingsError,
  refresh: refreshSettings,
} = await useAsyncData("admin-deposit-settings", () => api.getDepositSettings(), { server: false });
const {
  data: entriesData,
  status: entriesStatus,
  refresh: refreshEntries,
} = await useAsyncData("admin-deposits", () => api.getDeposits(), { server: false });
const entries = computed<DepositEntry[]>(() => entriesData.value ?? []);
const entriesPending = computed(() => entriesStatus.value === "idle" || entriesStatus.value === "pending");

/** Zahlenfelder liefern Zahlen oder "" (leer); beim Speichern umgewandelt. */
const form = reactive<{
  enabled: boolean;
  min_total: number | string;
  type: DepositSettings["type"];
  value: number | string;
  refund_hours: number | string;
}>({ enabled: false, min_total: "", type: "percent", value: 30, refund_hours: 24 });
watch(
  settings,
  (value) => {
    if (!value) return;
    form.enabled = value.enabled;
    form.min_total = value.min_total ?? "";
    form.type = value.type;
    form.value = value.value;
    form.refund_hours = value.refund_hours;
  },
  { immediate: true },
);

const errors = ref<Record<string, string>>({});
const saving = ref(false);

const chf = (amount: number) => `CHF ${amount.toLocaleString("de-CH", { maximumFractionDigits: 2 })}`;

/** Rechenbeispiel, damit die Einstellung greifbar ist. */
const example = computed(() => {
  const value = Number(form.value);
  if (!(value > 0)) return "";
  const minTotal = form.min_total === "" ? null : Number(form.min_total);
  const total = Math.max(minTotal ?? 0, 100);
  const deposit = form.type === "percent" ? Math.round((total * value) / 100) : Math.min(value, total);
  const condition = minTotal == null ? "eine Buchung mit markierter Leistung" : `eine Buchung über ${chf(total)}`;
  return `${condition} zahlt ${chf(deposit)} online an, ${chf(total - deposit)} bar vor Ort.`;
});

const save = async () => {
  const next: Record<string, string> = {};
  const value = Number(form.value);
  if (!(value >= 1)) next.value = "Bitte mindestens 1 angeben.";
  else if (form.type === "percent" && value > 100) next.value = "Höchstens 100 %.";
  if (form.min_total !== "" && !(Number(form.min_total) >= 0)) next.min_total = "Bitte einen Betrag ab 0 angeben.";
  if (!(Number(form.refund_hours) >= 0)) next.refund_hours = "Bitte 0 oder mehr Stunden angeben.";
  errors.value = next;
  if (Object.keys(next).length) return;

  saving.value = true;
  try {
    settings.value = await api.updateDepositSettings({
      enabled: form.enabled,
      min_total: form.min_total === "" ? null : Number(form.min_total),
      type: form.type,
      value,
      refund_hours: Math.round(Number(form.refund_hours)),
    });
    toast.success(form.enabled ? "Anzahlungen sind aktiv." : "Einstellungen gespeichert.");
  } catch (error) {
    if (isApiError(error) && error.status === 422) errors.value = fieldErrorsFrom(error.payload);
    toast.fromError(error, "Einstellungen konnten nicht gespeichert werden.");
  } finally {
    saving.value = false;
  }
};

const formatDate = (date: string, time: string) =>
  `${new Date(`${date}T00:00:00`).toLocaleDateString("de-CH", { day: "numeric", month: "short", year: "numeric" })}, ${time}`;

const entrySubtitle = (entry: DepositEntry) =>
  [formatDate(entry.date, entry.time), `${chf(entry.deposit_amount)} von ${chf(entry.amount)}`, entry.employee_name]
    .filter(Boolean)
    .join(" · ");

// Nach einer Rückerstattung im Termin zurück: Liste aktualisieren.
onActivated(() => refreshEntries());
</script>

<style scoped>
.dep-alert {
  margin-bottom: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #d4d4d4;
}

.dep-alert--warn {
  border-color: rgba(234, 179, 8, 0.4);
  background: rgba(234, 179, 8, 0.08);
  color: #fef3c7;
}

.dep-alert code {
  font-size: 0.8125rem;
}

.dep-form {
  margin-bottom: 1.25rem;
}

.dep-note {
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #a3a3a3;
}

.dep-note a {
  color: #fff;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.dep-list {
  display: flex;
  flex-direction: column;
}

.dep-state {
  font-size: 0.75rem;
  white-space: nowrap;
  color: #a3a3a3;
}

.dep-state--paid {
  color: #86efac;
}

.dep-state--pending {
  color: #fde68a;
}

.dep-state--refund_failed {
  color: #fca5a5;
}
</style>
