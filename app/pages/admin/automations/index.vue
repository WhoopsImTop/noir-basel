<template>
  <div class="admin-page">
    <PageHeader title="Automatische Mails" subtitle="Laufen jeden Morgen um 10 Uhr" back-to="/admin/newsletter">
      <template #trailing>
        <AppIconButton label="Neue Regel" to="/admin/automations/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
    </PageHeader>

    <ErrorState v-if="error" :message="error.message" :retrying="loading" @retry="refresh" />

    <AppSkeleton v-else-if="loading && rules.length === 0" :lines="2" variant="card" label="Regeln werden geladen" />

    <template v-else>
      <div v-if="rules.length" class="rules">
        <NuxtLink v-for="rule in rules" :key="rule.id" :to="`/admin/automations/${rule.id}`" class="rules__card">
          <div class="rules__head">
            <p class="rules__name">{{ rule.name }}</p>
            <span class="rules__state" :class="rule.enabled ? 'rules__state--on' : 'rules__state--off'">
              {{ rule.enabled ? "Aktiv" : "Pausiert" }}
            </span>
          </div>
          <p class="rules__meta">{{ describeRule(rule) }}</p>
          <p class="rules__meta">
            {{ rule.stats.sent }} gesendet
            <template v-if="rule.stats.sent_30d"> · {{ rule.stats.sent_30d }} in den letzten 30 Tagen</template>
            <template v-if="rule.stats.failed"> · {{ rule.stats.failed }} fehlgeschlagen</template>
            <template v-if="rule.stats.pending"> · {{ rule.stats.pending }} ausstehend</template>
          </p>
        </NuxtLink>
      </div>

      <AppSection :title="rules.length ? 'Weitere Vorlagen' : 'Mit einer Vorlage starten'">
        <ListRow
          v-for="template in AUTOMATION_TEMPLATES"
          :key="template.key"
          :title="template.title"
          :subtitle="template.description"
          :to="`/admin/automations/new?template=${template.key}`"
        />
      </AppSection>

      <p class="rules__note">
        Automatische Mails gehen nur an Kund:innen mit Newsletter-Einwilligung und enthalten denselben Abmeldelink.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { AUTOMATION_TEMPLATES, describeRule } from "~/utils/automations";

const api = useBookingApi();

const { data, status, error, refresh } = await useAsyncData("admin-automations", () => api.getAutomations(), {
  server: false,
});
const loading = computed(() => status.value === "idle" || status.value === "pending");
const rules = computed(() => data.value ?? []);
</script>

<style scoped>
.rules {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.rules__card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.875rem 1rem;
  border: 1px solid var(--admin-border-soft, #333);
  border-radius: 0.75rem;
  background-color: var(--admin-surface, #1f1f1f);
}

.rules__card:hover {
  border-color: var(--admin-gold, #8f6c3f);
}

.rules__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.rules__name {
  font-size: 0.9375rem;
  color: #fff;
}

.rules__state {
  flex-shrink: 0;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.rules__state--on {
  color: #86efac;
  background: rgba(34, 197, 94, 0.12);
}

.rules__state--off {
  color: #a3a3a3;
  background: #2a2a2a;
}

.rules__meta {
  font-size: 0.8125rem;
  color: #a3a3a3;
}

.rules__note {
  margin-top: 1rem;
  font-size: 0.75rem;
  color: #737373;
}
</style>
