<template>
  <PullToRefresh :refreshing="refreshing" @refresh="pullRefresh">
    <div class="admin-page">
      <PageHeader title="Kalender" :subtitle="isAdmin ? 'Alle Termine und Pausen' : 'Deine Termine'">
        <template #trailing>
          <AppIconButton :label="isAdmin ? 'Termin oder Pause anlegen' : 'Pause anlegen'" @click="showModal = true">
            <AppIcon name="plus" :stroke-width="2" />
          </AppIconButton>
        </template>
      </PageHeader>

      <ClientOnly>
        <CalendarComponent ref="calendar" />
        <template #fallback>
          <AppSkeleton :lines="5" variant="card" label="Kalender wird geladen" />
        </template>
      </ClientOnly>

      <AdminCalendarFeedCard title="Apple Kalender" class="admin-index__feed" />

      <BookingModal
        v-if="showModal"
        :pause-only="!isAdmin"
        @closeModal="showModal = false"
        @fetchAppointments="onBookingSaved"
      />
    </div>
  </PullToRefresh>
</template>

<script setup lang="ts">
const calendarStore = useCalendarStore();
const { isAdmin } = useAuth();

const calendar = ref<{ refresh: () => Promise<void> } | null>(null);
const showModal = ref(false);
const refreshing = ref(false);

const pullRefresh = async () => {
  refreshing.value = true;
  try {
    await calendar.value?.refresh();
  } finally {
    refreshing.value = false;
  }
};

const onBookingSaved = () => {
  showModal.value = false;
  calendarStore.triggerRefresh();
};

</script>

<style scoped>
.admin-index__feed {
  margin-top: 1.5rem;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
