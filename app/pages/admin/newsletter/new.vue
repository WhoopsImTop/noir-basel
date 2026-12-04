<template>
  <div class="admin-page">
    <PageHeader title="Newsletter schreiben" back-to="/admin/newsletter" />

    <SegmentedControl v-model="view" class="nl-tabs" :options="viewOptions" aria-label="Ansicht" />

    <form class="nl-form" :class="`nl-form--${view}`" @submit.prevent="send">
      <div class="nl-form__editor">
        <AppSection title="Inhalt">
          <AppField v-model="form.subject" label="Betreff" required :error="errors.subject" />
          <p class="nl-form__hint">Die Anrede „Guten Tag Vorname Nachname,“ steht automatisch über dem ersten Block.</p>
        </AppSection>

        <AdminNewsletterBuilder v-model="blocks" :errors="errors" />
      </div>

      <div class="nl-form__preview">
        <AdminNewsletterPreview :subject="form.subject" :blocks="blocks" />
      </div>

      <div class="nl-form__send">
        <AppSection title="Versand">
          <p class="nl-form__audience">
            <template v-if="audiencePending">Empfänger werden gezählt …</template>
            <template v-else-if="audienceCount !== null">
              Geht an <strong>{{ audienceCount }}</strong> Kund:innen mit gültiger E-Mail-Adresse. Gesperrte und abgemeldete
              Kund:innen sind ausgeschlossen. Jede Mail enthält einen Abmeldelink.
            </template>
            <template v-else>Anzahl Empfänger konnte nicht geladen werden.</template>
          </p>
          <p class="nl-form__hint">
            Verschickt wird in Paketen von rund 40 Mails pro Minute. Den Fortschritt siehst du nach dem Start.
          </p>

          <AppSwitch v-model="scheduleLater" label="Später senden" hint="Die Empfänger werden erst zum geplanten Zeitpunkt ermittelt." />
          <AppField
            v-if="scheduleLater"
            v-model="scheduledLocal"
            label="Versand am"
            type="datetime-local"
            :min="minSchedule"
            :error="errors.scheduled_at"
          />

          <div class="nl-form__actions">
            <AppButton :loading="testing" :disabled="sending" @click="sendTest">Test an mich senden</AppButton>
            <AppButton type="submit" variant="primary" :loading="sending" :disabled="testing || (!scheduleLater && !audienceCount)">
              {{ submitLabel }}
            </AppButton>
          </div>
        </AppSection>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { isApiError } from "~/utils/api";
import type { MailBlock, NewsletterPayload } from "~/types/booking";
import { cleanMailBlocks, createMailBlock, fieldErrorsFrom, validateMailBlocks, withBlockIds } from "~/utils/mailBlocks";

const api = useBookingApi();
const toast = useToast();
const router = useRouter();
const { confirm } = useConfirm();

const form = reactive({ subject: "" });
/** Startvorlage: Überschrift, Text, Button – alles verschieb- und löschbar. */
const blocks = ref<MailBlock[]>([createMailBlock("heading"), createMailBlock("text"), createMailBlock("button")]);
const view = ref<"edit" | "preview">("edit");

// "Als Vorlage verwenden": Inhalt eines früheren Newsletters übernehmen.
const route = useRoute();
onMounted(async () => {
  const from = Number(route.query.from);
  if (!Number.isFinite(from) || from <= 0) return;
  try {
    const source = await api.getNewsletter(from);
    form.subject = source.subject;
    blocks.value = withBlockIds(source.blocks);
  } catch (error) {
    toast.fromError(error, "Vorlage konnte nicht geladen werden.");
  }
});
const viewOptions = [
  { value: "edit", label: "Bearbeiten" },
  { value: "preview", label: "Vorschau" },
];
const scheduleLater = ref(false);
/** Wert des datetime-local-Felds (Ortszeit, ohne Zeitzone). */
const scheduledLocal = ref("");
const toLocalInput = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const minSchedule = computed(() => toLocalInput(new Date(Date.now() + 5 * 60_000)));
const scheduledDate = computed(() => (scheduledLocal.value ? new Date(scheduledLocal.value) : null));
const formatScheduled = (date: Date) =>
  date.toLocaleString("de-CH", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const errors = ref<Record<string, string>>({});
const testing = ref(false);
const sending = ref(false);

const { data: audience, status: audienceStatus } = await useAsyncData(
  "admin-newsletter-audience",
  () => api.getNewsletterAudience(),
  { server: false },
);
const audienceCount = computed(() => audience.value?.count ?? null);
const audiencePending = computed(() => audienceStatus.value === "idle" || audienceStatus.value === "pending");

const validate = () => {
  const next: Record<string, string> = {};
  if (!form.subject.trim()) next.subject = "Betreff fehlt.";
  Object.assign(next, validateMailBlocks(blocks.value));
  if (scheduleLater.value) {
    if (!scheduledDate.value || Number.isNaN(scheduledDate.value.getTime())) next.scheduled_at = "Bitte Datum und Uhrzeit wählen.";
    else if (scheduledDate.value.getTime() < Date.now() + 60_000) next.scheduled_at = "Der Zeitpunkt muss in der Zukunft liegen.";
  }
  errors.value = next;
  if (Object.keys(next).length) {
    view.value = "edit";
    toast.error("Bitte die markierten Felder prüfen.");
  }
  return Object.keys(next).length === 0;
};

const applyServerErrors = (error: unknown) => {
  if (isApiError(error) && error.status === 422) errors.value = fieldErrorsFrom(error.payload);
};

const payload = (): NewsletterPayload => ({
  subject: form.subject.trim(),
  blocks: cleanMailBlocks(blocks.value),
});

const submitLabel = computed(() => {
  if (scheduleLater.value) return "Versand planen";
  return audienceCount.value ? `An ${audienceCount.value} Kund:innen senden` : "Senden";
});

const sendTest = async () => {
  if (!validate()) return;
  testing.value = true;
  try {
    const result = await api.sendNewsletterTest(payload());
    toast.success(`Test-Mail an ${result.email} gesendet.`);
  } catch (error) {
    applyServerErrors(error);
    toast.fromError(error, "Test-Mail konnte nicht gesendet werden.");
  } finally {
    testing.value = false;
  }
};

const send = async () => {
  if (sending.value || !validate()) return;

  const scheduled = scheduleLater.value && scheduledDate.value ? scheduledDate.value : null;
  const ok = await confirm(
    scheduled
      ? {
          title: `Versand für ${formatScheduled(scheduled)} planen?`,
          body: "Bis zum Start kannst du den Newsletter in der Übersicht wieder absagen.",
          confirmLabel: "Planen",
        }
      : {
          title: `Newsletter an ${audienceCount.value} Kund:innen senden?`,
          body: "Der Versand lässt sich nach dem Start nicht mehr stoppen. Tipp: vorher eine Test-Mail an dich schicken.",
          confirmLabel: "Jetzt senden",
        },
  );
  if (!ok) return;

  sending.value = true;
  try {
    const newsletter = await api.createNewsletter({
      ...payload(),
      scheduled_at: scheduled ? scheduled.toISOString() : null,
    });
    toast.success(scheduled ? "Versand geplant." : "Versand gestartet.");
    await router.replace(`/admin/newsletter/${newsletter.id}`);
  } catch (error) {
    applyServerErrors(error);
    toast.fromError(error, "Newsletter konnte nicht gestartet werden.");
  } finally {
    sending.value = false;
  }
};
</script>

<style scoped>
.nl-tabs {
  margin-bottom: 1rem;
}

.nl-form {
  display: grid;
  gap: 1.25rem;
}

.nl-form__editor,
.nl-form__send {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
}

/* Handy: Bearbeiten und Vorschau abwechselnd. */
.nl-form--edit .nl-form__preview,
.nl-form--preview .nl-form__editor {
  display: none;
}

/* Breiter Bildschirm: Baukasten links, Vorschau rechts (mitscrollend). */
@media (min-width: 1100px) {
  .nl-tabs {
    display: none;
  }

  .nl-form {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
  }

  .nl-form--edit .nl-form__preview,
  .nl-form--preview .nl-form__editor {
    display: flex;
  }

  .nl-form__preview {
    position: sticky;
    top: 1rem;
    grid-row: span 2;
    grid-column: 2;
  }

  .nl-form__editor,
  .nl-form__send {
    grid-column: 1;
  }
}

.nl-form__audience {
  font-size: 0.875rem;
  line-height: 1.5;
  color: #d4d4d4;
}

.nl-form__audience strong {
  color: #fff;
}

.nl-form__hint {
  font-size: 0.75rem;
  color: #a3a3a3;
}

.nl-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: flex-end;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
