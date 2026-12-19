<template>
  <div class="admin-page">
    <PageHeader title="Statistiken" :subtitle="periodLabel" back-to="/admin/reporting" />

    <div class="stats">
      <SegmentedControl
        :model-value="period"
        aria-label="Zeitraum"
        :options="[
          { value: 'month', label: 'Monat' },
          { value: 'year', label: 'Jahr' },
        ]"
        @update:model-value="onPeriodChange(String($event))"
      />

      <div class="stats__filters" :class="{ 'stats__filters--year': period === 'year' }">
        <AppSelect
          v-if="period === 'month'"
          :model-value="selectedMonth"
          label="Monat"
          numeric
          :options="MONTH_NAMES.map((name, index) => ({ value: index + 1, label: name }))"
          @update:model-value="onMonthChange(Number($event))"
        />
        <AppSelect
          :model-value="selectedYear"
          label="Jahr"
          numeric
          :options="yearOptions"
          @update:model-value="onYearChange(Number($event))"
        />
        <AppSelect
          class="stats__filter-wide"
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

      <!-- Umsatz (Monat) -->
      <AppSection v-if="period === 'month'" title="Umsatz">
        <AppSkeleton v-if="loading" :lines="3" variant="text" label="Umsatz wird geladen" />
        <template v-else>
          <div class="stats__hero">
            <span class="stats__hero-label">Brutto</span>
            <span class="stats__hero-value">{{ formatChf(data.gross) }}</span>
            <span class="stats__trends">
              <span v-if="data.previous_month_change != null" :class="trendClass(data.previous_month_change)">
                {{ formatTrend(data.previous_month_change) }} zum Vormonat
              </span>
              <span v-if="data.last_year_change != null" :class="trendClass(data.last_year_change)">
                {{ formatTrend(data.last_year_change) }} zum Vorjahr
              </span>
            </span>
          </div>

          <dl class="stats__grid">
            <div>
              <dt>Netto (exkl. {{ vatLabel }} MWST)</dt>
              <dd>{{ formatChf(data.net) }}</dd>
            </div>
            <div>
              <dt>MWST</dt>
              <dd>{{ formatChf(data.tax) }}</dd>
            </div>
            <div>
              <dt>Brutto bis heute</dt>
              <dd>{{ formatChf(data.revenue_until_today) }}</dd>
            </div>
            <div>
              <dt>Systemgebühr (2.5 %)</dt>
              <dd>{{ formatChf((data.gross || 0) * 0.025) }}</dd>
            </div>
          </dl>
        </template>
      </AppSection>

      <AppSection v-if="period === 'month'" title="Umsatz nach Kalenderwoche">
        <AppSkeleton v-if="loading" :lines="1" variant="card" label="Diagramm wird geladen" />
        <div v-show="!loading" class="stats__chart">
          <canvas ref="revenueChart" />
        </div>
      </AppSection>

      <!-- Umsatz (Jahr) -->
      <AppSection v-if="period === 'year'" :title="`Jahresumsatz ${selectedYear}`">
        <AppSkeleton v-if="loading" :lines="3" variant="text" label="Jahresumsatz wird geladen" />
        <template v-else>
          <div class="stats__hero">
            <span class="stats__hero-label">Brutto {{ selectedYear }}{{ isCurrentYear ? " (inkl. bereits gebuchter Termine)" : "" }}</span>
            <span class="stats__hero-value">{{ formatChf(data.year_gross) }}</span>
            <span class="stats__trends">
              <span v-if="data.year_change != null" :class="trendClass(data.year_change)">
                {{ formatTrend(data.year_change) }} zum Vorjahr{{ isCurrentYear ? ` (${comparablePeriod})` : "" }}
              </span>
            </span>
          </div>

          <dl class="stats__grid">
            <div>
              <dt>Netto (exkl. {{ vatLabel }} MWST)</dt>
              <dd>{{ formatChf((data.year_gross || 0) / (1 + (data.vat_rate ?? 0.081))) }}</dd>
            </div>
            <div>
              <dt>MWST</dt>
              <dd>{{ formatChf((data.year_gross || 0) - (data.year_gross || 0) / (1 + (data.vat_rate ?? 0.081))) }}</dd>
            </div>
            <div>
              <dt>Systemgebühr (2.5 %)</dt>
              <dd>{{ formatChf((data.year_gross || 0) * 0.025) }}</dd>
            </div>
            <div>
              <dt>Vorjahr {{ selectedYear - 1 }} gesamt</dt>
              <dd>{{ formatChf(data.previous_year_gross) }}</dd>
            </div>
            <div v-if="isCurrentYear">
              <dt>Vorjahr {{ comparablePeriod }}</dt>
              <dd>{{ formatChf(data.previous_year_same_period) }}</dd>
            </div>
            <div>
              <dt>Ø pro Monat</dt>
              <dd>{{ formatChf(averagePerMonth) }}</dd>
            </div>
            <div>
              <dt>Stärkster Monat</dt>
              <dd>{{ bestMonth ? `${bestMonth.name} · ${formatChf(bestMonth.value)}` : "—" }}</dd>
            </div>
          </dl>

          <div class="stats__chart stats__chart--year">
            <canvas ref="yearChart" />
          </div>
          <p class="stats__legend">
            <span class="stats__legend-item"><span class="stats__swatch" /> {{ selectedYear }}</span>
            <span class="stats__legend-item"><span class="stats__swatch stats__swatch--prev" /> {{ selectedYear - 1 }}</span>
          </p>
        </template>
      </AppSection>

      <!-- Buchungen -->
      <AppSection title="Buchungen">
        <AppSkeleton v-if="loading" :lines="3" variant="text" label="Buchungen werden geladen" />
        <dl v-else class="stats__grid">
          <div>
            <dt>Termine</dt>
            <dd>{{ data.total_bookings ?? 0 }}</dd>
          </div>
          <div>
            <dt>Auslastung</dt>
            <dd>{{ data.utilization != null ? `${formatNumber(data.utilization)} %` : "—" }}</dd>
            <span class="stats__muted">gebuchte von verfügbaren Arbeitsstunden</span>
          </div>
          <div>
            <dt>Stornoquote</dt>
            <dd>{{ formatNumber(data.cancellation_rate) }} %</dd>
            <span class="stats__muted">{{ data.cancellations ?? 0 }} storniert, davon {{ data.late_cancellations ?? 0 }} kurzfristig</span>
          </div>
          <div>
            <dt>Kunden</dt>
            <dd>{{ data.unique_customers ?? 0 }}</dd>
            <span class="stats__muted">{{ formatNumber(data.returning_customer_rate) }} % Stammkunden</span>
          </div>
          <div v-if="!selectedEmployeeId">
            <dt>Neukunden</dt>
            <dd>
              {{ Math.round(data.new_customers_this_month ?? 0) }}
              <span class="stats__growth" :class="trendClass(growthRate)">{{ formatTrend(growthRate) }}</span>
            </dd>
            <span class="stats__muted">{{ period === "year" ? "Vorjahr" : "Vormonat" }}: {{ Math.round(data.new_customers_last_month ?? 0) }}</span>
          </div>
        </dl>
      </AppSection>

      <!-- Mitarbeiter -->
      <AppSection v-if="!selectedEmployeeId && (loading || employeeRows.length > 0)" title="Nach Mitarbeiter" flush>
        <AppSkeleton v-if="loading" :lines="2" variant="card" label="Mitarbeiter werden geladen" />
        <template v-else>
          <div v-for="row in employeeRows" :key="row.id ?? 'none'" class="stats__bar-row">
            <div class="stats__bar-head">
              <span class="stats__bar-name">{{ row.name }}</span>
              <span class="stats__bar-value">{{ formatChf(row.revenue) }}</span>
            </div>
            <div class="stats__bar" aria-hidden="true">
              <span class="stats__bar-fill" :style="{ width: `${barWidth(row.revenue, maxEmployeeRevenue)}%` }" />
            </div>
            <span class="stats__muted">
              {{ row.bookings }} Termine{{ row.utilization != null ? ` · ${formatNumber(row.utilization)} % Auslastung` : "" }}
            </span>
          </div>
        </template>
      </AppSection>

      <!-- Leistungen -->
      <AppSection title="Nach Leistung" flush>
        <AppSkeleton v-if="loading" :lines="3" variant="card" label="Leistungen werden geladen" />
        <EmptyState v-else-if="serviceRows.length === 0" :title="period === 'year' ? 'Keine Buchungen in diesem Jahr' : 'Keine Buchungen in diesem Monat'" />
        <template v-else>
          <div v-for="row in serviceRows" :key="row.id" class="stats__bar-row">
            <div class="stats__bar-head">
              <span class="stats__bar-name">{{ row.name }}</span>
              <span class="stats__bar-value">{{ formatChf(row.revenue) }}</span>
            </div>
            <div class="stats__bar" aria-hidden="true">
              <span class="stats__bar-fill" :style="{ width: `${barWidth(row.revenue, maxServiceRevenue)}%` }" />
            </div>
            <span class="stats__muted">{{ row.bookings }} × gebucht · {{ formatNumber(share(row.revenue)) }} % vom Umsatz</span>
          </div>
        </template>
      </AppSection>
    </div>
  </div>
</template>

<script setup>
/** Chart.js erst laden, wenn ein Diagramm gezeichnet wird (hält das Admin-Bundle klein). */
let Chart = null;
const loadChart = async () => {
  Chart ??= (await import("chart.js/auto")).default;
  return Chart;
};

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

/** Erstes Jahr mit Buchungen im System. */
const FIRST_YEAR = 2024;

const api = useBookingApi();
const toast = useToast();

const now = new Date();
const PERIOD_STORAGE_KEY = "noir-stats-period";

/** Zuletzt gewählte Ansicht merken (nur Komfort; ohne Speicher gilt «Monat»). */
const readStoredPeriod = () => {
  try {
    return localStorage.getItem(PERIOD_STORAGE_KEY) === "year" ? "year" : "month";
  } catch {
    return "month";
  }
};

const period = ref("month");
const selectedMonth = ref(now.getMonth() + 1);
const selectedYear = ref(now.getFullYear());
const selectedEmployeeId = ref("");
const employees = ref([]);
const data = ref({});
const loading = ref(true);

/**
 * Bereits geladene Berichte (pro Zeitraum/Mitarbeiter) bleiben für die Sitzung im Speicher:
 * Beim Zurückwechseln erscheinen sie sofort und werden im Hintergrund aktualisiert.
 */
const reportCache = useState("admin-stats-report-cache", () => ({}));
let requestSeq = 0;

const revenueChart = ref(null);
const yearChart = ref(null);
let chartInstance = null;
let yearChartInstance = null;

const yearOptions = computed(() => {
  const years = [];
  for (let year = now.getFullYear(); year >= FIRST_YEAR; year -= 1) {
    years.push({ value: year, label: String(year) });
  }
  return years;
});

const vatLabel = computed(() => `${formatNumber((data.value.vat_rate ?? 0.081) * 100)} %`);
const growthRate = computed(() => Number(data.value.customer_growth_rate ?? 0));

const serviceRows = computed(() => (data.value.revenue_by_service ?? []).filter((row) => row.bookings > 0));
const employeeRows = computed(() => data.value.revenue_by_employee ?? []);
const maxServiceRevenue = computed(() => Math.max(0, ...serviceRows.value.map((row) => row.revenue)));
const maxEmployeeRevenue = computed(() => Math.max(0, ...employeeRows.value.map((row) => row.revenue)));

const isCurrentYear = computed(() => selectedYear.value === now.getFullYear());
const periodLabel = computed(() =>
  period.value === "year" ? String(selectedYear.value) : `${MONTH_NAMES[selectedMonth.value - 1]} ${selectedYear.value}`,
);
const comparableMonths = computed(() => Number(data.value.year_comparable_months ?? 12));
const comparablePeriod = computed(() =>
  comparableMonths.value >= 12 ? "Jan–Dez" : `Jan–${MONTH_NAMES[comparableMonths.value - 1].slice(0, 3)}`,
);
const yearMonthly = computed(() => (data.value.year_monthly ?? []).map((value) => Number(value) || 0));
const averagePerMonth = computed(() => {
  const months = yearMonthly.value.slice(0, comparableMonths.value);
  return months.length ? months.reduce((sum, value) => sum + value, 0) / months.length : 0;
});
const bestMonth = computed(() => {
  let best = null;
  yearMonthly.value.forEach((value, index) => {
    if (value > 0 && (!best || value > best.value)) best = { name: MONTH_NAMES[index], value };
  });
  return best;
});

const weeks = computed(() =>
  Object.entries(data.value.weekly_revenue ?? {}).map(([label, value]) => ({ label, value: Number(value) || 0 })),
);

const formatChf = (value) =>
  new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF", maximumFractionDigits: 0 }).format(
    Number(value) || 0,
  );

const formatNumber = (value) =>
  new Intl.NumberFormat("de-CH", { maximumFractionDigits: 1 }).format(Number(value) || 0);

const formatTrend = (value) => `${value > 0 ? "+" : ""}${formatNumber(value)} %`;

const trendClass = (value) => {
  if (value > 0) return "stats__growth--up";
  if (value < 0) return "stats__growth--down";
  return "";
};

const barWidth = (value, max) => (max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0);
const share = (value) => (data.value.gross > 0 ? (value / data.value.gross) * 100 : 0);

const destroyChart = () => {
  chartInstance?.destroy();
  chartInstance = null;
  yearChartInstance?.destroy();
  yearChartInstance = null;
};

const axisOptions = {
  x: {
    grid: { display: false },
    ticks: { color: "#a3a3a3", maxRotation: 0, autoSkip: false, font: { size: 10 } },
  },
  y: {
    beginAtZero: true,
    grid: { color: "rgba(255, 255, 255, 0.06)" },
    ticks: { color: "#a3a3a3", font: { size: 10 } },
  },
};

const renderYearChart = () => {
  if (!yearChart.value) return;

  yearChartInstance = new Chart(yearChart.value.getContext("2d"), {
    type: "bar",
    data: {
      labels: MONTH_NAMES.map((name) => name.slice(0, 3)),
      datasets: [
        {
          label: String(selectedYear.value),
          data: yearMonthly.value,
          backgroundColor: "#8f6c3f",
          borderRadius: 3,
        },
        {
          label: String(selectedYear.value - 1),
          data: (data.value.previous_year_monthly ?? []).map((value) => Number(value) || 0),
          backgroundColor: "#4a4a4a",
          borderRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${formatChf(ctx.parsed.y)}` } },
      },
      scales: axisOptions,
    },
  });
};

const renderCharts = async () => {
  await loadChart();
  destroyChart();
  renderChart();
  renderYearChart();
};

const renderChart = () => {
  if (!revenueChart.value) return;

  chartInstance = new Chart(revenueChart.value.getContext("2d"), {
    type: "bar",
    data: {
      labels: weeks.value.map((week) => `ab ${week.label}`),
      datasets: [
        {
          label: "Umsatz (CHF)",
          data: weeks.value.map((week) => week.value),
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
          callbacks: { label: (ctx) => formatChf(ctx.parsed.y) },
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
          grid: { color: "rgba(255, 255, 255, 0.06)" },
          ticks: { color: "#a3a3a3", font: { size: 10 } },
        },
      },
    },
  });
};

const reportKey = () =>
  JSON.stringify([period.value, selectedMonth.value, selectedYear.value, selectedEmployeeId.value || null]);

const fetchData = async () => {
  const key = reportKey();
  const seq = ++requestSeq;
  const cached = reportCache.value[key];

  // Schon einmal geladen: sofort anzeigen, frische Zahlen kommen im Hintergrund.
  if (cached) {
    data.value = cached;
    loading.value = false;
    await nextTick();
    await renderCharts();
  } else {
    loading.value = true;
  }

  try {
    const fresh = await api.getRevenueReport(selectedMonth.value, {
      period: period.value,
      year: selectedYear.value,
      employee_id: selectedEmployeeId.value ? Number(selectedEmployeeId.value) : null,
    });
    reportCache.value[key] = fresh;
    // Inzwischen anderen Zeitraum gewählt? Dann diese (veraltete) Antwort nicht anzeigen.
    if (seq !== requestSeq) return;
    // Unverändert gegenüber der gemerkten Version: Diagramme nicht neu zeichnen.
    if (cached && JSON.stringify(cached) === JSON.stringify(fresh)) return;
    data.value = fresh;
  } catch (error) {
    if (seq !== requestSeq) return;
    if (!cached) {
      toast.fromError(error, "Statistiken konnten nicht geladen werden.");
      data.value = {};
    }
  } finally {
    if (seq === requestSeq) loading.value = false;
  }

  if (seq !== requestSeq) return;
  await nextTick();
  await renderCharts();
};

const onPeriodChange = (value) => {
  period.value = value === "year" ? "year" : "month";
  try {
    localStorage.setItem(PERIOD_STORAGE_KEY, period.value);
  } catch {
    // Speicher nicht verfügbar – Auswahl gilt nur für diese Sitzung.
  }
  destroyChart();
  fetchData();
};

const onMonthChange = (month) => {
  selectedMonth.value = month;
  fetchData();
};

const onYearChange = (year) => {
  selectedYear.value = year;
  fetchData();
};

const onEmployeeChange = (value) => {
  selectedEmployeeId.value = value;
  fetchData();
};

onMounted(() => {
  period.value = readStoredPeriod();
  // Mitarbeiterliste (nur für den Filter) und Bericht parallel laden.
  api
    .getEmployees()
    .then((list) => {
      employees.value = Array.isArray(list) ? list : [];
    })
    .catch(() => {
      employees.value = [];
    });
  fetchData();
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

.stats__filter-wide {
  grid-column: 1 / -1;
}

.stats__filters--year .stats__filter-wide {
  grid-column: auto;
}

.stats__hero {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.stats__hero-label {
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  color: #8f8f8f;
}

.stats__hero-value {
  font-size: 1.75rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.stats__trends {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.875rem;
  font-size: 0.75rem;
  color: #8f8f8f;
}

.stats__chart {
  position: relative;
  height: 14rem;
}

.stats__chart--year {
  margin-top: 1rem;
}

.stats__legend {
  display: flex;
  gap: 1rem;
  margin-top: 0.5rem;
  font-size: 0.6875rem;
  color: #8f8f8f;
}

.stats__legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

.stats__swatch {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 2px;
  background-color: #8f6c3f;
}

.stats__swatch--prev {
  background-color: #4a4a4a;
}

.stats__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem;
}

.stats__grid > div {
  min-width: 0;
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
  margin-top: 0.125rem;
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

.stats__bar-row {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.75rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: var(--admin-surface, #1f1f1f);
}

.stats__bar-row + .stats__bar-row {
  margin-top: 0.5rem;
}

.stats__bar-head {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.875rem;
}

.stats__bar-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #f5f5f5;
}

.stats__bar-value {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.stats__bar {
  height: 0.25rem;
  overflow: hidden;
  border-radius: 9999px;
  background-color: #2f2f2f;
}

.stats__bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background-color: var(--admin-gold, #8f6c3f);
}

@media (min-width: 640px) {
  .stats__filters {
    grid-template-columns: 1fr 1fr 2fr;
  }

  .stats__filters--year {
    grid-template-columns: 1fr 2fr;
  }

  .stats__filter-wide {
    grid-column: auto;
  }

  .stats__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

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
