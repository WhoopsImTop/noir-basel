<template>
  <div class="admin-page">
    <PageHeader title="Kunden" :subtitle="total > 0 ? `${total} Kunden` : undefined">
      <template #trailing>
        <AppIconButton label="Neuer Kunde" to="/admin/reporting/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
      <template #actions>
        <AppButton variant="secondary" to="/admin/reporting/statistics">Statistiken</AppButton>
      </template>
    </PageHeader>

    <div class="rep__search">
      <AppField
        v-model="search"
        label="Suche"
        type="search"
        placeholder="Name oder E-Mail"
      />
    </div>

    <AppSkeleton
      v-if="initialLoad || (loading && customers.length === 0)"
      :lines="5"
      variant="card"
      label="Kunden werden geladen"
    />

    <ErrorState
      v-else-if="error"
      message="Kunden konnten nicht geladen werden."
      :retrying="loading"
      @retry="loadCustomers(1)"
    />

    <EmptyState
      v-else-if="customers.length === 0"
      :title="search.trim() ? 'Keine Kunden gefunden' : 'Noch keine Kunden'"
      :body="search.trim() ? 'Andere Schreibweise oder E-Mail versuchen.' : undefined"
    />

    <div v-else class="rep__list">
      <ListRow
        v-for="customer in customers"
        :key="customer.id"
        :title="customer.name"
        :subtitle="customer.email"
        :to="`/admin/reporting/customer/${customer.id}`"
      >
        <template v-if="isNewCustomer(customer) || isLoyalCustomer(customer)" #trailing>
          <span v-if="isNewCustomer(customer)" class="rep__badge">Neu</span>
          <span v-if="isLoyalCustomer(customer)" class="rep__badge rep__badge--loyal">Stamm</span>
        </template>
      </ListRow>

      <AppButton v-if="page < lastPage" variant="secondary" block :loading="loadingMore" @click="loadMore">
        Mehr laden
      </AppButton>

      <p v-else-if="total > 0" class="rep__end">Alle {{ total }} Kunden geladen.</p>
    </div>
  </div>
</template>

<script setup>
import { isLoyalCustomer, isNewCustomer } from "~/utils/customer";

const api = useBookingApi();

const search = ref("");
const customers = ref([]);
const initialLoad = ref(true);
const page = ref(1);
const lastPage = ref(1);
const total = ref(0);
const loading = ref(false);
const loadingMore = ref(false);
const error = ref(false);

const fetchPage = async (targetPage) => {
  const term = search.value.trim();
  return term.length >= 2
    ? api.searchCustomers({ q: term, page: targetPage, lite: true })
    : api.getCustomers({ lite: true, page: targetPage });
};

const loadCustomers = async (targetPage = 1) => {
  loading.value = true;
  error.value = false;
  try {
    const response = await fetchPage(targetPage);
    customers.value = response.data;
    page.value = response.current_page;
    lastPage.value = response.last_page;
    total.value = response.total;
  } catch {
    error.value = true;
    customers.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
};

/** Statt Vor/Zurück wird auf dem Handy die Liste verlängert. */
const loadMore = async () => {
  if (page.value >= lastPage.value || loadingMore.value) return;
  loadingMore.value = true;
  try {
    const response = await fetchPage(page.value + 1);
    customers.value = [...customers.value, ...response.data];
    page.value = response.current_page;
    lastPage.value = response.last_page;
    total.value = response.total;
  } catch {
    error.value = true;
  } finally {
    loadingMore.value = false;
  }
};

let searchDebounceTimer = null;
watch(search, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => loadCustomers(1), 300);
});

/** Die Liste braucht ein Token — sie wird erst im Client geladen. */
onMounted(async () => {
  await loadCustomers(1);
  initialLoad.value = false;
});
</script>

<style scoped>
/* Die Suche bleibt beim Scrollen erreichbar. */
.rep__search {
  position: sticky;
  top: 0;
  z-index: 2;
  margin-bottom: 1rem;
  padding-bottom: 0.75rem;
  background-color: var(--admin-bg, #171717);
}

.rep__list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.rep__badge {
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #d4d4d4;
  background-color: #333;
  white-space: nowrap;
}

.rep__badge--loyal {
  color: var(--admin-gold-bright, #d4a574);
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.rep__end {
  padding-top: 0.5rem;
  text-align: center;
  font-size: 0.75rem;
  color: #737373;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
