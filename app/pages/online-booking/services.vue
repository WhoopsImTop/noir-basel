<template>
  <section class="booking-shell mx-auto max-w-[700px] px-4 pb-16 pt-32 sm:pt-36 md:pb-20 md:pt-40">
    <BookingSteps :current="1" />

    <p v-if="errorMessage" class="mb-4 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
      {{ errorMessage }}
    </p>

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
          class="mt-3 flex flex-wrap items-center justify-between gap-2 border border-neutral-700 bg-neutral-900/60 px-3 py-2 text-sm text-neutral-200"
        >
          <span>
            {{
              t("bookingFlow.selectService.withEmployee", {
                name: lockedEmployee.staff_name || lockedEmployee.display_name || lockedEmployee.name,
              })
            }}
          </span>
          <NuxtLink
            :to="localePath('/online-booking')"
            class="text-xs uppercase tracking-[0.14em] text-gold-500 hover:text-gold-400"
          >
            {{ t("bookingFlow.selectDate.changeEmployee") }}
          </NuxtLink>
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
import { isApiError, toCsv } from "~/utils/api";

const { t, locale } = useI18n();
const localePath = useLocalePath();
const api = useBookingApi();
const router = useRouter();
const route = useRoute();

const services = ref<Service[]>([]);
const errorMessage = ref("");
const priceHint = ref("");
const lockedEmployee = ref<StaffEmployee | null>(null);
const loading = ref(true);

const employeeIdFromQuery = computed(() => {
  const raw = Number(route.query.employee);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
});

const loadData = async () => {
  if (!employeeIdFromQuery.value) {
    await navigateTo(localePath("/online-booking"));
    return;
  }

  loading.value = true;
  errorMessage.value = "";

  try {
    const [serviceRows, settings, team] = await Promise.all([
      api.getServices(),
      api.getSettings(["early_bird_time", "late_booker_time"]),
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
  if (!employeeIdFromQuery.value || !serviceIds.length) return;

  await router.push({
    path: localePath(`/online-booking/date-${toCsv(serviceIds)}`),
    query: { employee: String(employeeIdFromQuery.value) },
  });
};

onMounted(loadData);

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
