<template>
  <div class="admin-page">
    <PageHeader :title="newsletter?.subject || 'Newsletter'" :subtitle="subtitle" back-to="/admin/newsletter" />

    <ErrorState v-if="error && !newsletter" :message="error.message" :retrying="status === 'pending'" @retry="refresh" />

    <AppSkeleton v-else-if="!newsletter" :lines="3" variant="card" label="Newsletter wird geladen" />

    <template v-else>
      <AppSection v-if="newsletter.status === 'scheduled'" title="Geplant">
        <p class="nl-note nl-note--first">
          Wird am {{ formatDate(newsletter.scheduled_at) }} verschickt<template v-if="newsletter.audience === 'selected'">
            an {{ newsletter.audience_size }} ausgewählte Kund:innen</template>. Die Empfänger werden erst dann ermittelt.
        </p>
        <AppButton variant="danger" block :loading="cancelling" @click="cancelScheduled">Versand absagen</AppButton>
      </AppSection>

      <AppSection v-else title="Status">
        <div class="nl-stats">
          <div class="nl-stats__item">
            <span class="nl-stats__value">{{ newsletter.counts.total }}</span>
            <span class="nl-stats__label">Empfänger</span>
          </div>
          <div class="nl-stats__item">
            <span class="nl-stats__value nl-stats__value--ok">{{ newsletter.counts.sent }}</span>
            <span class="nl-stats__label">Gesendet</span>
          </div>
          <div class="nl-stats__item">
            <span class="nl-stats__value nl-stats__value--fail">{{ newsletter.counts.failed }}</span>
            <span class="nl-stats__label">Fehlgeschlagen</span>
          </div>
          <div class="nl-stats__item">
            <span class="nl-stats__value">{{ newsletter.counts.pending }}</span>
            <span class="nl-stats__label">Ausstehend</span>
          </div>
        </div>
        <AdminNewsletterProgress :counts="newsletter.counts" />
        <p class="nl-note">
          <template v-if="newsletter.status === 'sending'">
            Wird gesendet … die Zahlen aktualisieren sich automatisch.
          </template>
          <template v-else>Abgeschlossen {{ formatDate(newsletter.finished_at) }}.</template>
          „Gesendet“ heisst: unser Mailserver hat die Mail angenommen. Unzustellbare Adressen melden sich teils erst
          später per Rückläufer-Mail.
        </p>
      </AppSection>

      <AppSection v-if="newsletter.failed_recipients.length" title="Fehlgeschlagen">
        <ul class="nl-failed">
          <li v-for="recipient in newsletter.failed_recipients" :key="recipient.id" class="nl-failed__row">
            <p class="nl-failed__who">{{ recipient.name || recipient.email }}</p>
            <p class="nl-failed__email">{{ recipient.email }}</p>
            <p v-if="recipient.error" class="nl-failed__error">{{ recipient.error }}</p>
          </li>
        </ul>
        <AppButton :loading="retrying" block @click="retry">Fehlgeschlagene erneut senden</AppButton>
      </AppSection>

      <AppSection title="Inhalt">
        <AdminNewsletterPreview :subject="newsletter.subject" :blocks="newsletter.blocks" />
        <AppButton :to="`/admin/newsletter/new?from=${newsletter.id}`" block>Als Vorlage für neuen Newsletter</AppButton>
      </AppSection>
    </template>
  </div>
</template>

<script setup lang="ts">
const api = useBookingApi();
const toast = useToast();
const route = useRoute();
const id = String(route.params.id);

// Nur im Browser laden: das Token liegt im localStorage.
const { data: newsletter, status, error, refresh } = await useAsyncData(
  `admin-newsletter-${id}`,
  () => api.getNewsletter(id),
  { server: false },
);

const retrying = ref(false);
const cancelling = ref(false);
const { confirm } = useConfirm();
const router = useRouter();

const cancelScheduled = async () => {
  const ok = await confirm({ title: "Geplanten Versand absagen?", confirmLabel: "Absagen", danger: true });
  if (!ok) return;
  cancelling.value = true;
  try {
    await api.cancelNewsletter(id);
    toast.success("Versand abgesagt.");
    await router.replace("/admin/newsletter");
  } catch (err) {
    toast.fromError(err, "Absagen fehlgeschlagen.");
  } finally {
    cancelling.value = false;
  }
};

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("de-CH", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

const subtitle = computed(() => {
  if (!newsletter.value) return undefined;
  const by = newsletter.value.created_by_name ? ` von ${newsletter.value.created_by_name}` : "";
  const audience = newsletter.value.audience === "selected" ? " · an ausgewählte Kund:innen" : "";
  if (newsletter.value.status === "scheduled") return `Geplant${by}${audience}`;
  return `Gestartet ${formatDate(newsletter.value.created_at)}${by}${audience}`;
});

const retry = async () => {
  retrying.value = true;
  try {
    const { retried } = await api.retryFailedNewsletter(id);
    toast.success(retried ? `${retried} Mail(s) werden erneut gesendet.` : "Keine Mails zum erneuten Senden.");
    await refresh();
  } catch (err) {
    toast.fromError(err, "Erneutes Senden fehlgeschlagen.");
  } finally {
    retrying.value = false;
  }
};

// Während des Versands alle 5 Sekunden aktualisieren.
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    if (newsletter.value?.status !== "completed" && status.value !== "pending") refresh();
  }, 5_000);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.nl-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  margin-bottom: 0.875rem;
}

.nl-stats__item {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.nl-stats__value {
  font-size: 1.5rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.nl-stats__value--ok {
  color: #4ade80;
}

.nl-stats__value--fail {
  color: #f87171;
}

.nl-stats__label {
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  color: #a3a3a3;
}

.nl-note {
  margin-top: 0.875rem;
  font-size: 0.75rem;
  line-height: 1.5;
  color: #a3a3a3;
}

.nl-note--first {
  margin: 0 0 0.875rem;
}

.nl-failed {
  display: flex;
  flex-direction: column;
  margin-bottom: 0.75rem;
}

.nl-failed__row {
  padding: 0.625rem 0;
  border-bottom: 1px solid #2a2a2a;
}

.nl-failed__row:last-child {
  border-bottom: none;
}

.nl-failed__who {
  font-size: 0.875rem;
  color: #fff;
}

.nl-failed__email {
  font-size: 0.75rem;
  color: #a3a3a3;
}

.nl-failed__error {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #fca5a5;
  word-break: break-word;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
