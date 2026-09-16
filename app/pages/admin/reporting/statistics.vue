<template>
  <div class="admin-page">
    <PageHeader title="Statistiken" :subtitle="MONTH_NAMES[selectedMonth - 1]" back-to="/admin/reporting" />

    <div class="stats">
      <div class="stats__filters">
        <AppSelect
          :model-value="selectedMonth"
          label="Monat"
          numeric
          :options="MONTH_NAMES.map((name, index) => ({ value: index + 1, label: name }))"
          @update:model-value="onMonthChange(Number($event))"
        />
        <AppSelect
          :model-value="selectedEmployeeId"
          label="Mitarbeiter"
          placeholder="Alle Mitarbeiter"
          :options="employees.map((employee) => ({
            value: String(employee.id),
            label: employee.staff_name || employee.display_name || employee.name,
          }))"
          @update:model-value="onEmployeeChange(String($event))"
        />
      </div>

      <AppSection title="Umsatz nach Kalenderwoche">
        <AppSkeleton v-if="loading" :lines="1" variant="card" label="Diagramm wird geladen" />
        <div v-show="!loading" class="stats__chart">
          <canvas ref="revenueChart" />
        </div>
      </AppSection>

      <AppSection title="Kennzahlen">
        <AppSkeleton v-if="loading" :lines="3" variant="text" label="Kennzahlen werden geladen" />

        <dl v-else class="stats__grid">
          <div>
            <dt>Monatsbrutto</dt>
            <dd>{{ formatChf(revenueData.gross) }}</dd>
          </div>
          <div>
            <dt>Brutto bis heute</dt>
            <dd>{{ formatChf(revenueData.revenue_until_today) }}</dd>
          </div>
          <div>
            <dt>Systemgebühr</dt>
            <dd>{{ formatChf((revenueData.gross || 0) * 0.025) }}</dd>
          </div>
          <div>
            <dt>Buchungen</dt>
            <dd>
              {{ revenueData.total_bookings ?? 0 }}
              <span class="stats__muted">
                von {{ parseInt(String(revenueData.total_possible_bookings)) || 0 }}
                {{ bookingPercentage }}
              </span>
            </dd>
          </div>
          <div v-if="!selectedEmployeeId">
            <dt>Neukunden letzter Monat</dt>
            <dd>{{ Math.round(revenueData.new_customers_last_month ?? 0) }}</dd>
          </div>
          <div v-if="!selectedEmployeeId">
            <dt>Neukunden aktueller Monat</dt>
            <dd>
              {{ Math.round(revenueData.new_customers_this_month ?? 0) }}
              <span class="stats__growth" :class="growthClass">{{ growthLabel }}</span>
            </dd>
          </div>
        </dl>
      </AppSection>

      <AppSection title="Beliebte Leistungen" flush>
        <AppSkeleton v-if="loading" :lines="3" variant="card" label="Leistungen werden geladen" />

        <EmptyState
          v-else-if="rankedPopularServices.length === 0"
          title="Keine Buchungen in diesem Monat"
        />

        <template v-else>
          <ListRow
            v-for="(service, index) in rankedPopularServices"
            :key="service.id"
            :title="service.name"
            :subtitle="`${service.bookings_count} Buchungen`"
          >
            <template #leading>
              <span class="stats__rank">{{ index + 1 }}</span>
            </template>
          </ListRow>
        </template>
      </AppSection>
    </div>
  </div>
</template>

<script setup>
import Chart from "chart.js/auto";

const MONTH_NAMES = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const api = useBookingApi();
const toast = useToast();

const selectedMonth = ref(new Date().getMonth() + 1);
const selectedEmployeeId = ref("");
const employees = ref([]);
const revenueData = ref({});
const loading = ref(true);

const revenueChart = ref(null);
let chartInstance = null;

const weekCharts = computed(() => {
  const weekly = revenueData.value.weekly_revenue ?? {};
  const charts = Object.entries(weekly)
    .slice(0, 4)
    .map(([label, value]) => ({ label, value: Number(value) || 0 }));

  while (charts.length < 4) {
    charts.push({ label: "—", value: 0 });
  }
  return charts;
});

const rankedPopularServices = computed(() =>
  (revenueData.value.popular_services ?? [])
    .filter((service) => service.bookings_count > 0)
    .sort((a, b) => b.bookings_count - a.bookings_count),
);

const bookingPercentage = computed(() => {
  const total = revenueData.value.total_bookings;
  const possible = revenueData.value.total_possible_bookings;
  return total && possible ? `(${Math.round((total / possible) * 100)}%)` : "";
});

const growthRate = computed(() => Number(revenueData.value.customer_growth_rate ?? 0));
const growthLabel = computed(() => `${growthRate.value.toFixed(1)}%`);
const growthClass = computed(() => {
  if (growthRate.value > 0) return "stats__growth--up";
  if (growthRate.value < 0) return "stats__growth--down";
  return "";
});

const formatChf = (value) => `${Math.round(Number(value) || 0)} CHF`;

const destroyChart = () => {
  chartInstance?.destroy();
  chartInstance = null;
};

const renderChart = () => {
  if (!revenueChart.value) return;
  destroyChart();

  chartInstance = new Chart(revenueChart.value.getContext("2d"), {
    type: "bar",
    data: {
      labels: weekCharts.value.map((week, index) =>
        week.label === "—" ? `KW ${index + 1}` : `ab ${week.label}`,
      ),
      datasets: [
        {
          label: "Umsatz (CHF)",
          data: weekCharts.value.map((week) => week.value),
          backgroundColor: "#8f6c3f",
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: (ctx) => `${Math.round(ctx.parsed.y)} CHF` },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          // Auf 375px kollidieren gedrehte Labels — lieber kürzen als kippen.
          ticks: { color: "#a3a3a3", maxRotation: 0, autoSkip: false, font: { size: 10 } },
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#a3a3a3", font: { size: 10 }, callback: (value) => `${value}` },
        },
      },
    },
  });
};

const fetchData = async () => {
  loading.value = true;
  try {
    revenueData.value = await api.getRevenueReport(selectedMonth.value, {
      employee_id: selectedEmployeeId.value ? Number(selectedEmployeeId.value) : null,
    });
  } catch (error) {
    toast.fromError(error, "Statistiken konnten nicht geladen werden.");
    revenueData.value = {};
  } finally {
    loading.value = false;
  }
  await nextTick();
  renderChart();
};

const onMonthChange = (month) => {
  selectedMonth.value = month;
  fetchData();
};

const onEmployeeChange = (value) => {
  selectedEmployeeId.value = value;
  fetchData();
};

onMounted(async () => {
  try {
    employees.value = await api.getEmployees();
  } catch {
    employees.value = [];
  }
  await fetchData();
});

onBeforeUnmount(destroyChart);
</script>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.stats__filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.stats__chart {
  position: relative;
  height: 14rem;
}

.stats__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem;
}

.stats__grid dt {
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  color: #8f8f8f;
}

.stats__grid dd {
  margin-top: 0.125rem;
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.stats__muted {
  display: block;
  font-size: 0.6875rem;
  color: #8f8f8f;
}

.stats__growth {
  margin-left: 0.25rem;
  font-size: 0.6875rem;
}

.stats__growth--up {
  color: #86efac;
}

.stats__growth--down {
  color: #fca5a5;
}

.stats__rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 9999px;
  font-size: 0.6875rem;
  color: #d4d4d4;
  background-color: #333;
}

@media (min-width: 640px) {
  .stats__chart {
    height: 16rem;
  }
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
