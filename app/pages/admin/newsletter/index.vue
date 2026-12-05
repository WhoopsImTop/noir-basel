<template>
  <div class="admin-page">
    <PageHeader title="Newsletter" subtitle="E-Mail an alle oder ausgewählte Kund:innen">
      <template #trailing>
        <AppIconButton label="Neuer Newsletter" to="/admin/newsletter/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
    </PageHeader>

    <NuxtLink to="/admin/automations" class="newsletters__auto">
      <span class="newsletters__auto-icon"><AppIcon name="zap" /></span>
      <span class="newsletters__auto-text">
        <span class="newsletters__auto-title">Automatische Mails</span>
        <span class="newsletters__auto-sub">z. B. Erinnerung nach 2 Monaten ohne Besuch, Geburtstagsgruss</span>
      </span>
      <AppIcon name="chevron-right" class="newsletters__auto-chevron" />
    </NuxtLink>

    <ErrorState v-if="error" :message="error.message" :retrying="loading" @retry="refresh" />

    <AppSkeleton v-else-if="loading && newsletters.length === 0" :lines="3" variant="card" label="Newsletter werden geladen" />

    <EmptyState v-else-if="newsletters.length === 0" title="Noch kein Newsletter verschickt">
      <AppButton variant="primary" to="/admin/newsletter/new">Newsletter schreiben</AppButton>
    </EmptyState>

    <div v-else class="newsletters">
      <NuxtLink
        v-for="newsletter in newsletters"
        :key="newsletter.id"
        :to="`/admin/newsletter/${newsletter.id}`"
        class="newsletters__card"
      >
        <div class="newsletters__head">
          <p class="newsletters__subject">{{ newsletter.subject }}</p>
          <span class="newsletters__state" :class="`newsletters__state--${newsletter.status}`">
            {{ STATUS_LABELS[newsletter.status] }}
          </span>
        </div>
        <p v-if="newsletter.status === 'scheduled'" class="newsletters__meta">
          Geplant für {{ formatDate(newsletter.scheduled_at) }}<template v-if="newsletter.audience === 'selected'"> · {{ newsletter.audience_size }} ausgewählte Kund:innen</template>
        </p>
        <template v-else>
          <p class="newsletters__meta">
            {{ formatDate(newsletter.created_at) }} · {{ newsletter.counts.total }} Empfänger<template v-if="newsletter.audience === 'selected'"> (Auswahl)</template>
          </p>
          <AdminNewsletterProgress :counts="newsletter.counts" />
        </template>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
const api = useBookingApi();

// Nur im Browser laden: das Token liegt im localStorage, serverseitig gäbe es "Unauthorized".
const { data, status, error, refresh } = await useAsyncData("admin-newsletters", () => api.getNewsletters(), {
  server: false,
});
// "idle" (Server/Hydration) wie "pending" behandeln, sonst rendern Server und Browser Unterschiedliches.
const loading = computed(() => status.value === "idle" || status.value === "pending");

const newsletters = computed(() => data.value ?? []);

const STATUS_LABELS: Record<string, string> = {
  scheduled: "Geplant",
  sending: "Wird gesendet",
  completed: "Abgeschlossen",
};

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("de-CH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

// Solange noch verschickt wird, die Zähler regelmässig aktualisieren.
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    if (newsletters.value.some((newsletter) => newsletter.status !== "completed")) refresh();
  }, 10_000);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.newsletters__auto {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding: 0.875rem 1rem;
  border: 1px solid var(--admin-border-soft, #333);
  border-radius: 0.75rem;
  background-color: var(--admin-surface, #1f1f1f);
}

.newsletters__auto:hover {
  border-color: var(--admin-gold, #8f6c3f);
}

.newsletters__auto-icon {
  width: 2.25rem;
  height: 2.25rem;
  flex-shrink: 0;
  padding: 0.5rem;
  border-radius: 0.625rem;
  color: var(--admin-gold-bright, #d4a574);
  background: rgba(212, 165, 116, 0.1);
}

.newsletters__auto-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.newsletters__auto-title {
  font-size: 0.9375rem;
  color: #fff;
}

.newsletters__auto-sub {
  font-size: 0.75rem;
  color: #a3a3a3;
}

.newsletters__auto-chevron {
  width: 1.125rem;
  height: 1.125rem;
  color: #737373;
}

.newsletters {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.newsletters__card {
  display: block;
  padding: 0.875rem 1rem;
  border: 1px solid #2a2a2a;
  border-radius: 0.75rem;
  background-color: #1a1a1a;
  color: inherit;
  text-decoration: none;
}

.newsletters__card:active {
  background-color: #222;
}

.newsletters__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.newsletters__subject {
  font-size: 0.9375rem;
  font-weight: 500;
  color: #fff;
}

.newsletters__meta {
  margin: 0.25rem 0 0.75rem;
  font-size: 0.75rem;
  color: #a3a3a3;
}

.newsletters__state {
  flex-shrink: 0;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}

.newsletters__state--sending {
  color: #fde68a;
  background-color: rgba(180, 83, 9, 0.3);
}

.newsletters__state--scheduled {
  color: #bfdbfe;
  background-color: rgba(37, 99, 235, 0.28);
}

.newsletters__state--completed {
  color: #bbf7d0;
  background-color: rgba(21, 128, 61, 0.28);
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
