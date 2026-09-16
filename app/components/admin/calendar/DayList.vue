<template>
  <div>
    <AppSkeleton v-if="loading && entries.length === 0" :lines="4" variant="card" label="Termine werden geladen" />

    <EmptyState
      v-else-if="entries.length === 0"
      title="Keine Termine an diesem Tag"
      body="Über den Plus-Button oben lassen sich Termine und Pausen anlegen."
    />

    <div v-else class="day-list">
      <AdminCalendarAppointmentRow
        v-for="entry in entries"
        :key="entryKey(entry)"
        :entry="entry"
        :today="today"
        @pay="emit('pay', $event)"
        @comment="emit('comment', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Appointment, PauseTime } from "~/types/booking";

defineProps<{
  entries: (Appointment | PauseTime)[];
  today: string;
  loading?: boolean;
}>();

const emit = defineEmits<{
  pay: [Appointment];
  comment: [string];
}>();
</script>

<style scoped>
.day-list {
  display: flex;
  flex-direction: column;
}

.day-list > :last-child {
  border-bottom: none;
}
</style>
