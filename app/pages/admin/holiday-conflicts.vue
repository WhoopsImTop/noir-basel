<template>
  <div class="admin-page">
    <PageHeader title="Termine im Urlaub" subtitle="Noch nicht storniert oder umgebucht" back-to="/admin" />

    <AppSkeleton v-if="!loaded" :lines="3" variant="card" label="Termine werden geladen" />

    <EmptyState
      v-else-if="conflicts.length === 0"
      title="Alles erledigt"
      body="Kein Termin liegt mehr in einem Urlaub oder in den Betriebsferien."
    />

    <template v-else>
      <p class="hc__intro">
        Diese Termine liegen an Tagen mit genehmigtem Urlaub. Bitte stornieren oder auf einen anderen Mitarbeiter bzw.
        Tag umbuchen – solange erinnert die App täglich daran.
      </p>
      <AppSection v-for="day in days" :key="day.date" :title="formatDay(day.date)" flush>
        <ListRow
          v-for="item in day.items"
          :key="item.id"
          :to="`/admin/bookees/${item.id}`"
          :title="`${item.time} · ${item.customer_name || 'Kunde'}`"
          :subtitle="[item.employee_name, item.services, item.company_closure ? 'Betriebsferien' : 'Urlaub'].filter(Boolean).join(' · ')"
        />
      </AppSection>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { HolidayConflict } from "~/types/booking";

const { conflicts, loaded, refresh } = useHolidayConflicts();

onMounted(refresh);

const days = computed(() => {
  const map = new Map<string, HolidayConflict[]>();
  for (const item of conflicts.value) map.set(item.date, [...(map.get(item.date) ?? []), item]);
  return [...map.entries()].map(([date, items]) => ({ date, items }));
});

const formatDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long" });
</script>

<style scoped>
.hc__intro {
  margin-bottom: 1rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #a3a3a3;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
