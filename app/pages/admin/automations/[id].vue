<template>
  <div class="admin-page">
    <PageHeader :title="isNew ? 'Neue automatische Mail' : form.name || 'Automatische Mail'" back-to="/admin/automations" />

    <ErrorState v-if="loadError" :message="loadError" @retry="load" />
    <AppSkeleton v-else-if="loading" :lines="4" variant="card" label="Regel wird geladen" />

    <template v-else>
      <SegmentedControl v-model="view" class="am-tabs" :options="viewOptions" aria-label="Ansicht" />

      <form class="am" :class="`am--${view}`" @submit.prevent="save">
        <div class="am__editor">
          <AppSection title="Regel">
            <AppField v-model="form.name" label="Name (nur intern)" required :error="errors.name" />
            <AppSelect v-model="form.type" label="Wann wird verschickt?" :options="AUTOMATION_TYPE_OPTIONS" :error="errors.type" />

            <template v-if="form.type === 'inactive'">
              <div class="am__row">
                <AppField
                  v-model="form.days"
                  label="Nach wie vielen Tagen?"
                  type="number"
                  :min="7"
                  :max="1095"
                  :error="errors.days"
                  hint="60 Tage ≈ 2 Monate"
                />
                <AppField
                  v-model="form.max_days"
                  label="Nur bis (Tage, optional)"
                  type="number"
                  :min="8"
                  :error="errors.max_days"
                  hint="Ältere Kontakte auslassen"
                />
              </div>
              <p class="am__explain">
                Bekommt die Mail, wer seit mindestens {{ form.days || "…" }} Tagen nicht mehr da war und keinen neuen Termin
                gebucht hat – einmal pro Abwesenheit. Kommt die Person wieder und bleibt danach erneut weg, wird sie wieder
                erinnert.
              </p>
            </template>
            <p v-else class="am__explain">
              Bekommt die Mail am Geburtstag (einmal pro Jahr), sofern das Geburtsdatum bei der Kund:in hinterlegt ist.
            </p>

            <p class="am__audience">
              <template v-if="audienceLoading">Wird gezählt …</template>
              <template v-else-if="audience">
                Heute würden <strong>{{ audience.count }}</strong> Kund:innen diese Mail bekommen<template
                  v-if="audience.sample.length"
                >
                  ({{ audience.sample.join(", ") }}<template v-if="audience.count > audience.sample.length"> …</template>)</template>.
              </template>
            </p>

            <AppSwitch
              v-model="form.enabled"
              label="Aktiv"
              hint="Läuft jeden Morgen um 10 Uhr. Pausieren verwirft noch nicht verschickte Mails."
            />
          </AppSection>

          <AppSection title="Mail">
            <AppField v-model="form.subject" label="Betreff" required :error="errors.subject" />
            <p class="am__hint">{vorname} in Betreff und Text wird durch den Vornamen ersetzt. Die Anrede steht automatisch oben.</p>
          </AppSection>

          <AdminNewsletterBuilder v-model="blocks" :errors="errors" />
        </div>

        <div class="am__preview">
          <AdminNewsletterPreview :subject="form.subject" :blocks="blocks" />
        </div>

        <div class="am__side">
          <div class="am__actions">
            <AppButton v-if="!isNew" variant="danger" :disabled="saving" @click="remove">Löschen</AppButton>
            <AppButton :loading="testing" :disabled="saving" @click="sendTest">Test an mich senden</AppButton>
            <AppButton type="submit" variant="primary" :loading="saving" :disabled="testing">Speichern</AppButton>
          </div>

          <AppSection v-if="detail" title="Verlauf">
            <div class="am__stats">
              <div><strong>{{ detail.stats.sent }}</strong><span>gesendet</span></div>
              <div><strong>{{ detail.stats.sent_30d }}</strong><span>letzte 30 Tage</span></div>
              <div><strong>{{ detail.stats.failed }}</strong><span>fehlgeschlagen</span></div>
              <div><strong>{{ detail.stats.pending }}</strong><span>ausstehend</span></div>
            </div>
            <p class="am__hint">
              {{ detail.last_run_at ? `Zuletzt ausgeführt: ${formatDateTime(detail.last_run_at)}` : "Noch nie ausgeführt." }}
            </p>
            <ul v-if="detail.recent_sends.length" class="am__sends">
              <li v-for="send in detail.recent_sends" :key="send.id" class="am__send">
                <div>
                  <p class="am__send-name">{{ send.name || send.email }}</p>
                  <p v-if="send.error" class="am__send-error">{{ send.error }}</p>
                </div>
                <span class="am__send-state" :class="`am__send-state--${send.status}`">
                  {{ SEND_LABELS[send.status] }} · {{ formatDateTime(send.sent_at || send.created_at) }}
                </span>
              </li>
            </ul>
          </AppSection>
        </div>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { AutomationDetail, AutomationPayload, AutomationType, MailBlock } from "~/types/booking";
import { isApiError } from "~/utils/api";
import { AUTOMATION_TEMPLATES, AUTOMATION_TYPE_OPTIONS } from "~/utils/automations";
import { cleanMailBlocks, fieldErrorsFrom, validateMailBlocks, withBlockIds } from "~/utils/mailBlocks";

const api = useBookingApi();
const toast = useToast();
const route = useRoute();
const router = useRouter();
const { confirm } = useConfirm();

const isNew = computed(() => route.params.id === "new");
const loading = ref(!isNew.value);
const loadError = ref("");
const detail = ref<AutomationDetail | null>(null);
const saving = ref(false);
const testing = ref(false);
const errors = ref<Record<string, string>>({});
const view = ref<"edit" | "preview">("edit");
const viewOptions = [
  { value: "edit", label: "Bearbeiten" },
  { value: "preview", label: "Vorschau" },
];

const SEND_LABELS: Record<string, string> = { sent: "Gesendet", failed: "Fehlgeschlagen", pending: "Ausstehend" };

const form = reactive({
  name: "",
  type: "inactive" as AutomationType,
  enabled: false,
  days: 60 as number | string | null,
  max_days: 365 as number | string | null,
  subject: "",
});
const blocks = ref<MailBlock[]>([]);

const applyPayload = (payload: AutomationPayload) => {
  form.name = payload.name;
  form.type = payload.type;
  form.enabled = payload.enabled;
  form.days = payload.days ?? 60;
  form.max_days = payload.max_days ?? "";
  form.subject = payload.subject;
  blocks.value = withBlockIds(payload.blocks);
};

const load = async () => {
  if (isNew.value) {
    const template = AUTOMATION_TEMPLATES.find((entry) => entry.key === route.query.template) ?? AUTOMATION_TEMPLATES[0]!;
    applyPayload(template.build());
    return;
  }
  loading.value = true;
  loadError.value = "";
  try {
    detail.value = await api.getAutomation(String(route.params.id));
    applyPayload(detail.value);
  } catch (error) {
    loadError.value = isApiError(error) ? error.message : "Regel konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const toNumber = (value: number | string | null) => (value === "" || value === null ? null : Number(value));

const payload = (): AutomationPayload => ({
  name: form.name.trim(),
  type: form.type,
  enabled: form.enabled,
  days: form.type === "inactive" ? toNumber(form.days) : null,
  max_days: form.type === "inactive" ? toNumber(form.max_days) : null,
  subject: form.subject.trim(),
  blocks: cleanMailBlocks(blocks.value),
});

// ---------------------------------------------------------------- Wer wäre heute dabei?

const audience = ref<{ count: number; sample: string[] } | null>(null);
const audienceLoading = ref(false);
let audienceTimer: ReturnType<typeof setTimeout> | null = null;

const refreshAudience = async () => {
  const days = toNumber(form.days);
  if (form.type === "inactive" && (!days || days < 7)) {
    audience.value = null;
    return;
  }
  audienceLoading.value = true;
  try {
    audience.value = await api.getAutomationAudience({
      id: detail.value?.id,
      type: form.type,
      days: form.type === "inactive" ? days : null,
      max_days: form.type === "inactive" ? toNumber(form.max_days) : null,
    });
  } catch {
    audience.value = null;
  } finally {
    audienceLoading.value = false;
  }
};

watch(
  () => [form.type, form.days, form.max_days],
  () => {
    if (audienceTimer) clearTimeout(audienceTimer);
    audienceTimer = setTimeout(refreshAudience, 500);
  },
);

// ---------------------------------------------------------------- Speichern

const validate = () => {
  const next: Record<string, string> = {};
  if (!form.name.trim()) next.name = "Name fehlt.";
  if (!form.subject.trim()) next.subject = "Betreff fehlt.";
  if (form.type === "inactive") {
    const days = toNumber(form.days);
    const max = toNumber(form.max_days);
    if (!days || days < 7) next.days = "Mindestens 7 Tage.";
    if (max !== null && days && max <= days) next.max_days = "Muss grösser sein als die Anzahl Tage.";
  }
  Object.assign(next, validateMailBlocks(blocks.value));
  errors.value = next;
  if (Object.keys(next).length) {
    view.value = "edit";
    toast.error("Bitte die markierten Felder prüfen.");
  }
  return !Object.keys(next).length;
};

const applyServerErrors = (error: unknown) => {
  if (isApiError(error) && error.status === 422) errors.value = fieldErrorsFrom(error.payload);
};

const save = async () => {
  if (saving.value || !validate()) return;
  if (form.enabled && (!detail.value || !detail.value.enabled)) {
    const ok = await confirm({
      title: "Regel aktivieren?",
      body: audience.value
        ? `Beim nächsten Lauf (10 Uhr) bekommen ${audience.value.count} Kund:innen diese Mail. Tipp: vorher eine Test-Mail an dich schicken.`
        : "Ab dem nächsten Lauf um 10 Uhr wird die Mail automatisch verschickt.",
      confirmLabel: "Aktivieren",
    });
    if (!ok) return;
  }

  saving.value = true;
  try {
    if (isNew.value) {
      const created = await api.createAutomation(payload());
      toast.success("Regel gespeichert.");
      await router.replace(`/admin/automations/${created.id}`);
    } else {
      await api.updateAutomation(String(route.params.id), payload());
      toast.success("Regel gespeichert.");
      detail.value = await api.getAutomation(String(route.params.id));
    }
  } catch (error) {
    applyServerErrors(error);
    toast.fromError(error, "Regel konnte nicht gespeichert werden.");
  } finally {
    saving.value = false;
  }
};

const sendTest = async () => {
  const blockErrors = validateMailBlocks(blocks.value);
  if (!form.subject.trim() || Object.keys(blockErrors).length) {
    validate();
    return;
  }
  testing.value = true;
  try {
    const result = await api.sendAutomationTest({ subject: form.subject.trim(), blocks: cleanMailBlocks(blocks.value) });
    toast.success(`Test-Mail an ${result.email} gesendet.`);
  } catch (error) {
    applyServerErrors(error);
    toast.fromError(error, "Test-Mail konnte nicht gesendet werden.");
  } finally {
    testing.value = false;
  }
};

const remove = async () => {
  const ok = await confirm({
    title: "Regel löschen?",
    body: "Die Regel und ihr Versandprotokoll werden gelöscht. Bereits verschickte Mails bleiben natürlich verschickt.",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;
  try {
    await api.deleteAutomation(String(route.params.id));
    toast.success("Regel gelöscht.");
    await router.replace("/admin/automations");
  } catch (error) {
    toast.fromError(error, "Regel konnte nicht gelöscht werden.");
  }
};

const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "–";

onMounted(async () => {
  await load();
  refreshAudience();
});
</script>

<style scoped>
.am-tabs {
  margin-bottom: 1rem;
}

.am {
  display: grid;
  gap: 1.25rem;
}

.am__editor,
.am__side {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
}

.am--edit .am__preview,
.am--preview .am__editor {
  display: none;
}

@media (min-width: 1100px) {
  .am-tabs {
    display: none;
  }

  .am {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
  }

  .am--edit .am__preview,
  .am--preview .am__editor {
    display: flex;
  }

  .am__preview {
    position: sticky;
    top: 1rem;
    grid-row: span 2;
    grid-column: 2;
  }

  .am__editor,
  .am__side {
    grid-column: 1;
  }
}

.am__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.am__explain,
.am__hint {
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #a3a3a3;
}

.am__hint {
  font-size: 0.75rem;
  color: #737373;
}

.am__audience {
  padding: 0.625rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  color: #d4d4d4;
  background: #262626;
}

.am__audience strong {
  color: #fff;
}

.am__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: flex-end;
}

.am__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}

.am__stats div {
  display: flex;
  flex-direction: column;
  padding: 0.625rem;
  border-radius: 0.5rem;
  background: #262626;
}

.am__stats strong {
  font-size: 1.125rem;
  color: #fff;
}

.am__stats span {
  font-size: 0.6875rem;
  color: #a3a3a3;
}

.am__sends {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.am__send {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--admin-border-soft, #333);
}

.am__send:last-child {
  border-bottom: none;
}

.am__send-name {
  font-size: 0.875rem;
  color: #fff;
}

.am__send-error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.am__send-state {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: #a3a3a3;
}

.am__send-state--sent {
  color: #86efac;
}

.am__send-state--failed {
  color: #fca5a5;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
