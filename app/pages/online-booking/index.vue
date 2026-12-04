<template>
  <section class="booking-shell px-4 mx-auto max-w-[700px] pb-16 pt-32 sm:pt-36 md:pb-20 md:pt-40">
    <BookingSteps :current="1" />

    <p v-if="errorMessage" class="mb-4 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
      {{ errorMessage }}
    </p>

    <BookingWelcomeBack v-if="!lockedEmployee" :rebook="rebook" @rebook="rebookLast" />

    <BookingServiceStep
      :services="services"
      :loading="loading"
      :price-hint="priceHint"
      :locked-employee="lockedEmployee"
      @continue="goToDateSelection"
    >
      <template #employee>
        <p
          v-if="lockedEmployee"
          class="mt-3 border border-neutral-700 bg-neutral-900/60 px-3 py-2 text-sm text-neutral-200"
        >
          {{
            t("bookingFlow.selectService.withEmployee", {
              name: lockedEmployee.staff_name || lockedEmployee.display_name || lockedEmployee.name,
            })
          }}
        </p>
      </template>
    </BookingServiceStep>

    <div class="mt-4 border border-neutral-800 bg-[#0A0A0A]/85 p-4">
      <h2 class="text-lg font-semibold text-neutral-200">{{ t("bookingFlow.selectService.infoTitle") }}</h2>
      <hr class="mt-2 mb-4 border-neutral-800" />
      <p class="text-sm text-neutral-400">{{ t("bookingFlow.selectService.infoText") }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Service, StaffEmployee } from "~/types/booking";
import type { LastBooking } from "~/composables/useBookingProfile";
import { isApiError, toCsv } from "~/utils/api";

const { t, locale } = useI18n();
const localePath = useLocalePath();
const api = useBookingApi();
const router = useRouter();
const route = useRoute();

const services = ref<Service[]>([]);
const loading = ref(true);
const errorMessage = ref("");
const priceHint = ref("");
const lockedEmployee = ref<StaffEmployee | null>(null);

const employeeIdFromQuery = computed(() => {
  const raw = Number(route.query.employee);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
});

const loadData = async () => {
  errorMessage.value = "";
  try {
    const [serviceRows, settings, team] = await Promise.all([
      api.getServices(),
      api.getSettings(["early_bird_time", "late_booker_time"]),
      employeeIdFromQuery.value ? api.getTeamEmployees() : Promise.resolve(null),
    ]);

    if (employeeIdFromQuery.value && team) {
      lockedEmployee.value =
        (team.employees || []).find((employee) => employee.id === employeeIdFromQuery.value) || null;
      if (lockedEmployee.value) {
        const allowed = new Set((lockedEmployee.value.services || []).map((service) => service.id));
        services.value = allowed.size
          ? serviceRows.filter((service) => allowed.has(service.id))
          : serviceRows;
      } else {
        services.value = serviceRows;
      }
    } else {
      lockedEmployee.value = null;
      services.value = serviceRows;
    }

    const early = settings.early_bird_time;
    const late = settings.late_booker_time;
    if (early || late) {
      priceHint.value = t("bookingFlow.selectService.priceHint", {
        early: early || "—",
        late: late || "—",
      });
    } else {
      priceHint.value = "";
    }
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.selectService.errorLoad");
  } finally {
    loading.value = false;
  }
};

const goToDateSelection = async (serviceIds: number[]) => {
  const servicesCsv = toCsv(serviceIds);
  // Team-Deep-Link: Barber bereits gewählt → direkt Termin
  if (employeeIdFromQuery.value) {
    await router.push({
      path: localePath(`/online-booking/date-${servicesCsv}`),
      query: { employee: String(employeeIdFromQuery.value) },
    });
    return;
  }
  await router.push({
    path: localePath(`/online-booking/barber-${servicesCsv}`),
  });
};

// ---------------------------------------------------------------- Wiederkehrende Kund:innen

const bookingProfile = useBookingProfile();

/**
 * "Wieder buchen" nur, wenn es alle Leistungen der letzten Buchung noch gibt. Bietet der Barber
 * sie nicht mehr alle an, geht es über die Barber-Auswahl.
 */
const rebook = computed<LastBooking | null>(() => {
  const last = bookingProfile.lastBooking.value;
  if (!last?.serviceIds.length || !services.value.length) return null;
  const byId = new Map(services.value.map((service) => [service.id, service]));
  const current = last.serviceIds.map((id) => byId.get(id));
  if (current.some((service) => !service)) return null;
  const employeeStillOffers =
    last.employeeId != null &&
    current.every((service) => !service!.employee_ids?.length || service!.employee_ids.includes(last.employeeId!));
  return {
    ...last,
    serviceNames: current.map((service) => service!.name),
    employeeId: employeeStillOffers ? last.employeeId : null,
    employeeName: employeeStillOffers ? last.employeeName : null,
  };
});

const rebookLast = async (last: LastBooking) => {
  const servicesCsv = toCsv(last.serviceIds);
  if (last.employeeId) {
    await router.push({
      path: localePath(`/online-booking/date-${servicesCsv}`),
      query: { employee: String(last.employeeId) },
    });
    return;
  }
  await router.push({ path: localePath(`/online-booking/barber-${servicesCsv}`) });
};

onMounted(() => {
  bookingProfile.load();
  loadData();
});

useHead(() => ({
  title: t("bookingFlow.selectService.seoTitle"),
  htmlAttrs: {
    lang: toBcp47Locale(locale.value),
  },
  meta: [
    { name: "description", content: t("bookingFlow.selectService.seoDescription") },
    { property: "og:title", content: t("bookingFlow.selectService.seoTitle") },
    { property: "og:description", content: t("bookingFlow.selectService.seoDescription") },
  ],
}));
</script>
