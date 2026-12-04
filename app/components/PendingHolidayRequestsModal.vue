<template>
  <Teleport to="body">
    <div
      v-if="open && pendingHolidays.length"
      class="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4"
      @click.self="close"
    >
      <div class="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-900 p-5 shadow-xl">
        <h2 class="text-base font-semibold text-neutral-100">Offene Urlaubsanträge</h2>
        <p class="mt-1 text-sm text-neutral-400">
          {{ pendingHolidays.length === 1 ? "1 Antrag wartet" : `${pendingHolidays.length} Anträge warten` }} auf deine Freigabe.
        </p>

        <ul class="mt-4 flex flex-col gap-3">
          <li
            v-for="holiday in pendingHolidays"
            :key="holiday.id"
            class="flex flex-wrap items-center justify-between gap-2 rounded border border-neutral-800 bg-neutral-950/60 px-3 py-2"
          >
            <div class="min-w-0 text-sm text-neutral-200">
              <span class="font-medium">{{ formatDay(holiday.date) }}</span>
              <span class="ml-2 text-xs text-neutral-400">
                {{ employeeName(holiday) }}
              </span>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <button
                type="button"
                class="rounded bg-green-800 px-2 py-1 text-[10px] text-white disabled:opacity-50"
                :disabled="actingId === holiday.id"
                @click="approve(holiday.id)"
              >
                OK
              </button>
              <button
                type="button"
                class="rounded bg-red-900 px-2 py-1 text-[10px] text-white disabled:opacity-50"
                :disabled="actingId === holiday.id"
                @click="reject(holiday.id)"
              >
                Nein
              </button>
            </div>
          </li>
        </ul>

        <div class="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="rounded border border-neutral-600 px-3 py-2 text-xs uppercase text-neutral-300"
            @click="close"
          >
            Später
          </button>
          <button
            type="button"
            class="rounded bg-gold-600 px-3 py-2 text-xs uppercase text-white"
            @click="openAll"
          >
            Alle ansehen
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import type { Holiday } from "~/types/booking";
import { isApiError } from "~/utils/api";

const props = defineProps<{
  open: boolean;
  holidays: Holiday[];
}>();

const emit = defineEmits<{
  close: [];
  updated: [holidays: Holiday[]];
  openAll: [];
}>();

const api = useBookingApi();
const notificationStore = useNotificationStore();
const actingId = ref<number | null>(null);

const pendingHolidays = computed(() =>
  props.holidays.filter((holiday) => holiday.status === "pending"),
);

const toIsoDate = (value?: string | null) => {
  if (!value) return "";
  return String(value).slice(0, 10);
};

const formatDay = (value?: string | null) => {
  const iso = toIsoDate(value);
  if (!iso) return "—";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE");
};

const employeeName = (holiday: Holiday) =>
  holiday.user?.display_name || holiday.user?.staff_name || holiday.user?.name || "Mitarbeiter";

const close = () => emit("close");

const openAll = () => {
  emit("openAll");
  emit("close");
};

const removeHoliday = (id: number) => {
  emit(
    "updated",
    props.holidays.filter((holiday) => holiday.id !== id),
  );
};

const approve = async (id: number) => {
  actingId.value = id;
  try {
    await api.approveHoliday(id);
    notificationStore.showNotification("Urlaub", "Antrag genehmigt");
    removeHoliday(id);
    if (!pendingHolidays.value.length) {
      close();
    }
  } catch (error) {
    notificationStore.showNotification(
      "Fehler",
      isApiError(error) ? error.message : "Genehmigung fehlgeschlagen",
    );
  } finally {
    actingId.value = null;
  }
};

const reject = async (id: number) => {
  actingId.value = id;
  try {
    await api.rejectHoliday(id);
    notificationStore.showNotification("Urlaub", "Antrag abgelehnt");
    removeHoliday(id);
    if (!pendingHolidays.value.length) {
      close();
    }
  } catch (error) {
    notificationStore.showNotification(
      "Fehler",
      isApiError(error) ? error.message : "Ablehnung fehlgeschlagen",
    );
  } finally {
    actingId.value = null;
  }
};
</script>
