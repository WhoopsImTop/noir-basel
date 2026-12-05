<template>
  <section class="booking-shell pb-4">
    <p v-if="errorMessage" class="mt-6 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
      {{ errorMessage }}
    </p>

    <BookingServiceStep
      :services="services"
      :loading="loading"
      :locked-employee="lockedEmployee"
      :initial-selection="initialSelection"
      :name="greetingName"
      @continue="goToDateSelection"
    >
      <template #employee>
        <p
          v-if="lockedEmployee"
          class="mt-4 flex flex-wrap items-center justify-between gap-2 border-l-2 border-gold-500 pl-3 text-sm text-neutral-300"
        >
          <span>
            {{
              t("bookingFlow.selectService.withEmployee", {
                name: lockedEmployee.staff_name || lockedEmployee.display_name || lockedEmployee.name,
              })
            }}
          </span>
          <NuxtLink :to="localePath('/online-booking')" class="text-xs text-gold-500 underline underline-offset-4 hover:text-gold-400">
            {{ t("bookingFlow.selectDate.changeEmployee") }}
          </NuxtLink>
        </p>
      </template>
    </BookingServiceStep>
  </section>
</template>

<script setup lang="ts">
import type { Service, StaffEmployee } from "~/types/booking";
import { isApiError, parseCsvNumbers, toCsv } from "~/utils/api";

definePageMeta({ layout: "booking", bookingStep: 1, pageTransition: { name: "booking-step", mode: "out-in" } });

const { t, locale } = useI18n();
useBookingShell().setBack(null);
const localePath = useLocalePath();
const api = useBookingApi();
const router = useRouter();
const route = useRoute();

const services = ref<Service[]>([]);
const errorMessage = ref("");
const lockedEmployee = ref<StaffEmployee | null>(null);
const loading = ref(true);
const bookingProfile = useBookingProfile();
const greetingName = computed(() => bookingProfile.profile.value?.firstName || null);

/** Vorauswahl nach "Zurück" aus späteren Schritten (?services=1,2). */
const initialSelection = computed(() => parseCsvNumbers(String(route.query.services || "")));

const employeeIdFromQuery = computed(() => {
  const raw = Number(route.query.employee);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
});
/** Merken, dass die Buchung über den Link dieses Stylisten läuft (Zurück führt hierher). */
const { teamEmployee } = useBookingShell();
watchEffect(() => {
  teamEmployee.value = employeeIdFromQuery.value;
});

const loadData = async () => {
  if (!employeeIdFromQuery.value) {
    await navigateTo(localePath("/online-booking"));
    return;
  }

  loading.value = true;
  errorMessage.value = "";

  try {
    const [serviceRows, team] = await Promise.all([
      api.getServices(),
      api.getTeamEmployees(),
    ]);

    lockedEmployee.value =
      (team.employees || []).find((employee) => employee.id === employeeIdFromQuery.value) || null;

    if (!lockedEmployee.value) {
      await navigateTo(localePath("/online-booking"));
      return;
    }

    const allowed = new Set((lockedEmployee.value.services || []).map((service) => service.id));
    const employeePriceById = new Map(
      (lockedEmployee.value.services || []).map((service) => [service.id, service.price]),
    );
    const filtered = allowed.size
      ? serviceRows.filter((service) => allowed.has(service.id))
      : serviceRows;

    services.value = filtered.map((service) => ({
      ...service,
      price: employeePriceById.get(service.id) ?? service.price,
    }));

  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : t("bookingFlow.selectService.errorLoad");
  } finally {
    loading.value = false;
  }
};

const goToDateSelection = async (serviceIds: number[]) => {
  if (!employeeIdFromQuery.value || !serviceIds.length) return;

  await router.push({
    path: localePath(`/online-booking/date-${toCsv(serviceIds)}`),
    query: { employee: String(employeeIdFromQuery.value) },
  });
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
