<template>
  <AppSection title="Änderungshistorie" flush>
    <div class="history">
      <button v-if="!open" type="button" class="history__toggle" @click="show">Verlauf anzeigen</button>

      <template v-else>
        <AppSkeleton v-if="loading" :lines="2" variant="card" label="Verlauf wird geladen" />
        <p v-else-if="error" class="history__empty">{{ error }}</p>
        <p v-else-if="entries.length === 0" class="history__empty">
          Noch keine Einträge. Änderungen werden ab jetzt aufgezeichnet.
        </p>
        <ol v-else class="history__list">
          <li v-for="entry in entries" :key="entry.id" class="history__item">
            <p class="history__head">
              <span class="history__action" :class="`history__action--${entry.action}`">{{ actionLabel(entry.action) }}</span>
              <span class="history__meta">{{ formatDate(entry.created_at) }} · {{ entry.actor_name || "Unbekannt" }}</span>
            </p>
            <ul v-if="entry.changes" class="history__changes">
              <li v-for="(change, field) in entry.changes" :key="field">
                <span class="history__field">{{ fieldLabel(String(field)) }}:</span>
                <template v-if="change.masked"> geändert</template>
                <template v-else> {{ formatValue(String(field), change.old) }} → {{ formatValue(String(field), change.new) }}</template>
              </li>
            </ul>
          </li>
        </ol>
      </template>
    </div>
  </AppSection>
</template>

<script setup lang="ts">
import type { ActivityEntry } from "~/types/booking";

const props = defineProps<{ kind: "appointment" | "customer"; subjectId: number | string }>();

const api = useBookingApi();
const open = ref(false);
const loading = ref(false);
const error = ref("");
const entries = ref<ActivityEntry[]>([]);

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    entries.value =
      props.kind === "appointment"
        ? await api.getAppointmentHistory(props.subjectId)
        : await api.getCustomerHistory(props.subjectId);
  } catch {
    error.value = "Verlauf konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const show = () => {
  open.value = true;
  load();
};

/** Nach einer Änderung auf der Seite den Verlauf neu laden (falls geöffnet). */
const reload = () => {
  if (open.value) load();
};
defineExpose({ reload });

const ACTIONS: Record<string, string> = {
  created: "Angelegt",
  updated: "Geändert",
  cancelled: "Storniert",
  deleted: "Gelöscht",
  paid: "Bezahlt",
};

const FIELDS: Record<string, string> = {
  date: "Datum",
  time: "Uhrzeit",
  employee_id: "Mitarbeiter",
  edited_duration: "Dauer (Min.)",
  amount: "Betrag",
  discount_amount: "Rabatt",
  cancelled: "Storniert",
  isPayed: "Bezahlt",
  name: "Name",
  email: "E-Mail",
  services: "Leistungen",
  comment: "Kommentar",
  isBlocked: "Blockiert",
  newsletter_unsubscribed_at: "Newsletter abgemeldet",
  newsletter_consent_at: "Newsletter-Einwilligung",
  phone: "Telefon",
  birthday: "Geburtstag",
  instagram: "Instagram",
  notes: "Notizen",
  media_id: "Bild",
};

const actionLabel = (action: string) => ACTIONS[action] ?? action;
const fieldLabel = (field: string) => FIELDS[field] ?? field;

const formatValue = (field: string, value: unknown) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ja" : "Nein";
  if (field === "date" && typeof value === "string") {
    return new Date(`${value}T12:00:00`).toLocaleDateString("de-CH");
  }
  if (field.endsWith("_at") && typeof value === "string") {
    return new Date(value.replace(" ", "T")).toLocaleString("de-CH", { dateStyle: "short", timeStyle: "short" });
  }
  if ((field === "amount" || field === "discount_amount") && typeof value === "number") return `CHF ${value.toFixed(2)}`;
  return String(value);
};

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("de-CH", { dateStyle: "medium", timeStyle: "short" }) : "";
</script>

<style scoped>
.history {
  padding: 0.25rem 0;
}

.history__toggle {
  width: 100%;
  padding: 0.75rem 1rem;
  font-size: 0.8125rem;
  color: #d4d4d4;
  text-align: left;
}

.history__empty {
  padding: 0.75rem 1rem;
  font-size: 0.8125rem;
  color: #a3a3a3;
}

.history__list {
  display: flex;
  flex-direction: column;
}

.history__item {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #2a2a2a;
}

.history__item:last-child {
  border-bottom: none;
}

.history__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.625rem;
}

.history__action {
  padding: 0.0625rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #d4d4d4;
  background-color: #333;
}

.history__action--created,
.history__action--paid {
  color: #bbf7d0;
  background-color: rgba(21, 128, 61, 0.28);
}

.history__action--cancelled,
.history__action--deleted {
  color: #fecaca;
  background-color: rgba(185, 28, 28, 0.3);
}

.history__meta {
  font-size: 0.75rem;
  color: #a3a3a3;
}

.history__changes {
  margin-top: 0.375rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #d4d4d4;
  word-break: break-word;
}

.history__field {
  margin-right: 0.25rem;
  color: #a3a3a3;
}
</style>
