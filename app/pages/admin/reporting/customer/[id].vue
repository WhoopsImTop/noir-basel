<template>
  <div class="admin-page">
    <PageHeader
      :title="customerData?.name || 'Kunde'"
      :subtitle="customerData?.email"
      back-to="/admin/reporting"
    />

    <AppSkeleton v-if="loading" :lines="5" variant="card" label="Kunde wird geladen" />

    <ErrorState v-else-if="loadError" :message="loadError" :retrying="loading" @retry="fetchCustomer" />

    <div v-else-if="customerData" class="cust">
      <div v-if="badges.length > 0" class="cust__badges">
        <span
          v-for="badge in badges"
          :key="badge.label"
          class="cust__badge"
          :class="badge.className"
        >
          {{ badge.label }}
        </span>
      </div>

      <AppButton v-if="isAdmin" variant="primary" block @click="showBookingModal = true">
        Neuen Termin für diesen Kunden buchen
      </AppButton>

      <form @submit.prevent="updateCustomerDetails">
        <AppSection title="Stammdaten">
          <AppField v-model="customerData.name" label="Name" autocomplete="name" required :error="errors.name" />
          <AppField v-model="customerData.email" label="E-Mail" type="email" autocomplete="email" />
          <AppField :model-value="details.phone" label="Telefon" type="tel" readonly />
          <AppField v-model="customerData.comment" label="Kommentar (intern)" textarea :rows="3" />

          <dl v-if="details.birthday || details.instagram" class="cust__meta">
            <div v-if="details.birthday">
              <dt>Geburtstag</dt>
              <dd>{{ details.birthday }}</dd>
            </div>
            <div v-if="details.instagram">
              <dt>Instagram</dt>
              <dd>
                <a
                  class="cust__link"
                  :href="`https://instagram.com/${details.instagram}`"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ details.instagram }}
                </a>
              </dd>
            </div>
          </dl>

          <AppButton variant="primary" type="submit" block :loading="saving">Speichern</AppButton>
        </AppSection>
      </form>

      <AppSection title="Übersicht">
        <div class="cust__stats">
          <div>
            <span class="cust__stat-value">{{ bookedAppointments.length }}</span>
            <span class="cust__stat-label">Termine</span>
          </div>
          <div>
            <span class="cust__stat-value">{{ cancelledAppointments.length }}</span>
            <span class="cust__stat-label">Storniert</span>
          </div>
          <div>
            <span class="cust__stat-value">{{ income }}</span>
            <span class="cust__stat-label">CHF Umsatz</span>
          </div>
        </div>
      </AppSection>

      <AppSection title="Gebuchte Termine" flush>
        <EmptyState v-if="bookedAppointments.length === 0" title="Noch keine Termine" />

        <template v-else>
          <ListRow
            v-for="appointment in bookedAppointments"
            :key="appointment.id"
            :title="appointmentTitle(appointment)"
            :subtitle="(appointment.services || []).map((service) => service.name).join(', ')"
            :to="`/admin/bookees/${appointment.id}`"
          />
        </template>
      </AppSection>

      <AppSection v-if="cancelledAppointments.length > 0" title="Stornierte Termine" flush>
        <ListRow
          v-for="appointment in cancelledAppointments"
          :key="appointment.id"
          :title="appointmentTitle(appointment)"
          :subtitle="(appointment.services || []).map((service) => service.name).join(', ')"
          :to="`/admin/bookees/${appointment.id}`"
        />
      </AppSection>

      <AdminActivityHistory v-if="isAdmin" kind="customer" :subject-id="route.params.id" />

      <AppButton variant="danger" block :loading="blocking" @click="handleBlockCustomer">
        {{ customerData.isBlocked ? "Blockierung aufheben" : "Kunde blockieren" }}
      </AppButton>
    </div>

    <BookingModal
      v-if="showBookingModal && customerData?.id"
      start-with-appointment
      :customer="customerData"
      @closeModal="showBookingModal = false"
      @fetchAppointments="onBooked"
    />
  </div>
</template>

<script setup>
import { isLoyalCustomer, isNewCustomer } from "~/utils/customer";

const route = useRoute();
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();

const { isAdmin } = useAuth();
const customerData = ref(null);
const showBookingModal = ref(false);
const loading = ref(true);
const loadError = ref("");
const saving = ref(false);
const blocking = ref(false);
const errors = ref({});

const details = computed(() => customerData.value?.customer_details ?? {});

const badges = computed(() => {
  if (!customerData.value) return [];
  const list = [];
  if (isNewCustomer(customerData.value)) list.push({ label: "Neukunde", className: "" });
  if (isLoyalCustomer(customerData.value)) {
    list.push({ label: "Stammkunde", className: "cust__badge--loyal" });
  }
  if (customerData.value.isBlocked) {
    list.push({ label: "Blockiert", className: "cust__badge--blocked" });
  }
  return list;
});

const bookedAppointments = computed(() =>
  (customerData.value?.appointments ?? []).filter((appointment) => !appointment.cancelled),
);

const cancelledAppointments = computed(() =>
  (customerData.value?.appointments ?? []).filter((appointment) => appointment.cancelled),
);

/** Tatsächlich gebuchte/bezahlte Beträge (inkl. Mitarbeiterpreis, Zuschlag, Rabatt); Listenpreise nur als Fallback für Alt-Termine ohne Betrag. */
const income = computed(() =>
  bookedAppointments.value.reduce((total, appointment) => {
    if (appointment.amount != null) return total + Number(appointment.amount);
    return total + (appointment.services || []).reduce((sum, service) => sum + (Number(service.price) || 0), 0);
  }, 0),
);

const appointmentTitle = (appointment) =>
  `${new Date(`${appointment.date}T12:00:00`).toLocaleDateString("de-DE")} · ${appointment.time}`;

const fetchCustomer = async () => {
  loading.value = true;
  loadError.value = "";
  try {
    const data = await api.getCustomer(route.params.id);
    data.customer_details = data.customer_details ?? {};
    customerData.value = data;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : "Kunde konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const updateCustomerDetails = async () => {
  if (!customerData.value.name?.trim()) {
    errors.value = { name: "Name fehlt." };
    return;
  }
  errors.value = {};

  saving.value = true;
  try {
    const updated = await api.updateCustomer(route.params.id, {
      name: customerData.value.name,
      email: customerData.value.email,
      comment: customerData.value.comment,
    });
    updated.customer_details = updated.customer_details ?? {};
    customerData.value = updated;
    toast.success("Kunde wurde gespeichert.");
  } catch (error) {
    toast.fromError(error, "Kunde konnte nicht aktualisiert werden.");
  } finally {
    saving.value = false;
  }
};

const handleBlockCustomer = async () => {
  const blocked = customerData.value.isBlocked;
  const ok = await confirm({
    title: blocked ? "Blockierung aufheben?" : "Kunde blockieren?",
    body: blocked
      ? "Der Kunde kann danach wieder online buchen."
      : "Der Kunde kann danach nicht mehr online buchen.",
    confirmLabel: blocked ? "Aufheben" : "Blockieren",
    danger: !blocked,
  });
  if (!ok) return;

  blocking.value = true;
  try {
    const updated = blocked
      ? await api.unblockCustomer(customerData.value.id)
      : await api.blockCustomer(customerData.value.id);
    updated.customer_details = updated.customer_details ?? {};
    customerData.value = updated;
    toast.success(blocked ? "Blockierung aufgehoben." : "Kunde wurde blockiert.");
  } catch (error) {
    toast.fromError(error, "Aktion fehlgeschlagen.");
  } finally {
    blocking.value = false;
  }
};

const onBooked = () => {
  showBookingModal.value = false;
  fetchCustomer();
};

onMounted(fetchCustomer);
</script>

<style scoped>
.cust {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.cust__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.cust__badge {
  padding: 0.1875rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #d4d4d4;
  background-color: #333;
}

.cust__badge--loyal {
  color: var(--admin-gold-bright, #d4a574);
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.cust__badge--blocked {
  color: #fecaca;
  background-color: var(--admin-danger-soft, rgba(185, 28, 28, 0.14));
}

.cust__meta {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.cust__meta dt {
  font-size: 0.6875rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8f8f8f;
}

.cust__meta dd {
  font-size: 0.875rem;
  color: #e5e5e5;
}

.cust__link {
  color: var(--admin-gold-bright, #d4a574);
  text-decoration: underline;
}

.cust__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  text-align: center;
}

.cust__stat-value {
  display: block;
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.cust__stat-label {
  display: block;
  margin-top: 0.125rem;
  font-size: 0.6875rem;
  color: #8f8f8f;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
