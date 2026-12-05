<template>
  <div class="admin-page">
    <PageHeader :title="pageTitle" :subtitle="pageSubtitle" back-to="/admin">
      <template v-if="canShowEdit && appointment" #trailing>
        <AppIconButton label="Buchung bearbeiten" :to="`/admin/bookees/edit-${appointment.id}`">
          <AppIcon name="edit" />
        </AppIconButton>
      </template>
    </PageHeader>

    <AppSkeleton v-if="loading" :lines="4" variant="card" label="Buchung wird geladen" />

    <ErrorState v-else-if="loadError" :message="loadError" :retrying="loading" @retry="fetchAppointment" />

    <div v-else-if="appointment" class="detail">
      <div v-if="appointment.cancelled" class="detail__cancelled" role="status">
        {{ appointment.cancellationNotice || "Storniert" }}
        <template v-if="appointment.cancelled_at">
          am {{ new Date(appointment.cancelled_at).toLocaleString("de-DE") }}
        </template>
      </div>

      <AppSection title="Kunde">
        <ListRow
          :title="appointment.customer?.name || 'Unbekannt'"
          :subtitle="appointment.customer?.email"
          :to="appointment.customer?.id ? `/admin/reporting/customer/${appointment.customer.id}` : undefined"
        />

        <div v-if="phone" class="detail__contact">
          <AppButton variant="secondary" :href="`tel:${phone}`">
            <template #icon><span class="detail__btn-icon"><AppIcon name="phone" /></span></template>
            Anrufen
          </AppButton>
          <AppButton variant="secondary" :href="whatsappLink" target="_blank" rel="noopener noreferrer">
            <template #icon><span class="detail__btn-icon"><AppIcon name="message" /></span></template>
            WhatsApp
          </AppButton>
        </div>

        <AppButton
          v-if="isAdmin && appointment.customer?.id"
          variant="secondary"
          block
          @click="showBookingModal = true"
        >
          <template #icon><span class="detail__btn-icon"><AppIcon name="calendar-plus" /></span></template>
          Neuen Termin für diesen Kunden buchen
        </AppButton>

        <dl class="detail__list">
          <div v-if="appointment.booking_phone">
            <dt>Bei Buchung angegeben</dt>
            <dd><a :href="`tel:${appointment.booking_phone}`">{{ appointment.booking_phone }}</a></dd>
          </div>
          <div v-if="details.notes">
            <dt>Notiz</dt>
            <dd class="detail__notes">{{ details.notes }}</dd>
          </div>
          <div v-if="details.instagram">
            <dt>Instagram</dt>
            <dd>{{ details.instagram }}</dd>
          </div>
          <div v-if="details.birthday">
            <dt>Geburtstag</dt>
            <dd>{{ details.birthday }}</dd>
          </div>
        </dl>
      </AppSection>

      <AppSection title="Termin">
        <dl class="detail__list">
          <div>
            <dt>Datum</dt>
            <dd>{{ formattedDate }}</dd>
          </div>
          <div>
            <dt>Uhrzeit</dt>
            <dd>{{ appointment.time }}</dd>
          </div>
          <div v-if="employeeName">
            <dt>Mitarbeiter</dt>
            <dd>{{ employeeName }}</dd>
          </div>
          <div>
            <dt>Dauer</dt>
            <dd>
              <span :class="{ 'detail__struck': !!appointment.edited_duration }">
                {{ baseDuration }} Minuten
              </span>
              <template v-if="appointment.edited_duration">
                · {{ appointment.edited_duration }} Minuten
              </template>
            </dd>
          </div>
        </dl>
      </AppSection>

      <AppSection v-if="segmentPlan.length > 1" title="Ablauf">
        <ul class="detail__plan">
          <li
            v-for="entry in segmentPlan"
            :key="entry.position"
            class="detail__plan-row"
            :class="{ 'detail__plan-row--gap': entry.is_gap }"
          >
            <span class="detail__plan-time">{{ entry.start }} – {{ entry.end }}</span>
            <span class="detail__plan-name">
              {{ entry.label || (entry.is_gap ? "Pause" : `Phase ${entry.position + 1}`) }}
            </span>
            <span class="detail__plan-who">
              {{ entry.is_gap ? "niemand gebunden" : entry.employee_name || employeeName || "—" }}
            </span>
          </li>
        </ul>
        <p v-if="canShowEdit" class="detail__note">
          Phasen und zuständige Mitarbeiter lassen sich über «Buchung bearbeiten» ändern.
        </p>
      </AppSection>

      <AppSection title="Preis">
        <ul class="detail__services">
          <li
            v-for="(item, index) in pricingItems"
            :key="`${item.type}-${item.id ?? index}`"
            :class="{ 'detail__line--fee': item.type === 'time_fee', 'detail__line--discount': item.type === 'discount' }"
          >
            <span>
              {{ item.name }}
              <span v-if="item.employee_price" class="detail__tag">Mitarbeiterpreis</span>
            </span>
            <span>{{ formatLinePrice(item) }}</span>
          </li>
        </ul>

        <div class="detail__total">
          <span>Total</span>
          <span>{{ formatChf(totalPrice) }}</span>
        </div>

        <p class="detail__note">
          <template v-if="appointment.pricing?.time_fee">
            Zeitzuschlag: {{ appointment.pricing.time_fee.label }}.
          </template>
          <template v-if="appointment.isPayed">Als bezahlt markiert ({{ formatChf(appointment.amount) }}).</template>
          <template v-else>Noch nicht bezahlt.</template>
        </p>

        <AppButton
          v-if="isAdmin && appointment.isPayed"
          variant="ghost"
          size="sm"
          :loading="unpaying"
          @click="revertPayment"
        >
          Zahlung zurücknehmen
        </AppButton>
      </AppSection>

      <!-- Online-Anzahlung (Stripe) -->
      <AppSection v-if="appointment.deposit_status" title="Anzahlung">
        <p class="detail__note">
          <template v-if="appointment.deposit_status === 'pending'">
            {{ formatChf(appointment.deposit_amount) }} noch nicht bezahlt – der Termin ist nur reserviert und wird
            automatisch freigegeben, wenn die Zahlung ausbleibt.
          </template>
          <template v-else-if="appointment.deposit_status === 'paid'">
            {{ formatChf(appointment.deposit_amount) }} online bezahlt<template v-if="appointment.deposit_paid_at">
              am {{ formatDateTime(appointment.deposit_paid_at) }}</template>.
            <template v-if="!appointment.cancelled && !appointment.isPayed">
              Vor Ort noch {{ formatChf(Math.max(0, totalPrice - appointment.deposit_amount)) }} kassieren (beim Bezahlen den
              Gesamtbetrag inkl. Anzahlung eintragen).
            </template>
            <template v-else-if="appointment.cancelled">Wurde bei der Stornierung einbehalten.</template>
          </template>
          <template v-else-if="appointment.deposit_status === 'refunded'">
            {{ formatChf(appointment.deposit_amount) }} zurückerstattet<template v-if="appointment.deposit_refunded_at">
              am {{ formatDateTime(appointment.deposit_refunded_at) }}</template>.
          </template>
          <template v-else-if="appointment.deposit_status === 'refund_failed'">
            Rückerstattung von {{ formatChf(appointment.deposit_amount) }} ist bei Stripe fehlgeschlagen. Bitte erneut versuchen
            oder im Stripe-Dashboard prüfen.
          </template>
          <template v-else>Anzahlung wurde nicht bezahlt, der Termin wurde freigegeben.</template>
        </p>

        <AppButton
          v-if="isAdmin && ['paid', 'refund_failed'].includes(appointment.deposit_status)"
          variant="ghost"
          size="sm"
          :loading="refunding"
          @click="refundDeposit"
        >
          Anzahlung zurückerstatten
        </AppButton>
      </AppSection>

      <AppButton
        v-if="canShowCancel && !appointment.cancelled"
        variant="danger"
        block
        :loading="cancelling"
        @click="cancelAppointment"
      >
        Termin stornieren
      </AppButton>

      <AdminActivityHistory kind="appointment" :subject-id="route.params.id" />
    </div>

    <BookingModal
      v-if="showBookingModal && appointment?.customer?.id"
      start-with-appointment
      :customer="appointment.customer"
      @closeModal="showBookingModal = false"
      @fetchAppointments="onBooked"
    />
  </div>
</template>

<script setup>
const route = useRoute();
const router = useRouter();
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin, canEditAppointments, canCancelAppointments, getUser } = useAuth();

const loading = ref(true);
const loadError = ref("");
const cancelling = ref(false);
const appointment = ref(null);
const showBookingModal = ref(false);

const details = computed(() => appointment.value?.customer?.customer_details ?? {});
const phone = computed(() => details.value.phone || "");

const pageTitle = computed(() => appointment.value?.customer?.name || "Buchung");

const pageSubtitle = computed(() => {
  const services = (appointment.value?.services || []).map((service) => service.name).join(", ");
  return services || undefined;
});

const formattedDate = computed(() => {
  if (!appointment.value?.date) return "—";
  return new Date(`${appointment.value.date}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
});

const employeeName = computed(() => {
  const employee = appointment.value?.employee;
  if (!employee) return "";
  return employee.display_name || employee.staff_name || employee.name || "";
});

const segmentPlan = computed(() => appointment.value?.segment_plan ?? []);

/** Aufschlüsselung vom Server (Leistungen inkl. Mitarbeiterpreis, Zeitzuschlag, Gutschein). */
const pricingItems = computed(() => {
  const items = appointment.value?.pricing?.items;
  if (items?.length) return items;
  return (appointment.value?.services || []).map((service) => ({ ...service, type: "service" }));
});

const totalPrice = computed(
  () =>
    appointment.value?.pricing?.total ??
    appointment.value?.amount ??
    pricingItems.value.reduce((sum, item) => sum + (Number(item.price) || 0), 0),
);

const formatChf = (value) =>
  new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF", maximumFractionDigits: 2 }).format(
    Number(value) || 0,
  );

const formatLinePrice = (item) => {
  if (item.type === "discount") return `−${formatChf(Math.abs(item.price))}`;
  if (item.type === "time_fee") return `+${formatChf(item.price)}`;
  return formatChf(item.price);
};

const formatDateTime = (iso) =>
  new Date(iso).toLocaleString("de-CH", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const refunding = ref(false);
const refundDeposit = async () => {
  const ok = await confirm({
    title: `Anzahlung von ${formatChf(appointment.value.deposit_amount)} zurückerstatten?`,
    body: "Das Geld geht über Stripe an die Kundin/den Kunden zurück. Das lässt sich nicht rückgängig machen.",
    confirmLabel: "Zurückerstatten",
    danger: true,
  });
  if (!ok) return;

  refunding.value = true;
  try {
    await api.refundDeposit(appointment.value.id);
    toast.success("Anzahlung wurde zurückerstattet.");
    await fetchAppointment();
  } catch (error) {
    toast.fromError(error, "Anzahlung konnte nicht zurückerstattet werden.");
    await fetchAppointment();
  } finally {
    refunding.value = false;
  }
};

const unpaying = ref(false);

const revertPayment = async () => {
  const ok = await confirm({
    title: "Zahlung zurücknehmen?",
    body: "Der Termin gilt danach wieder als offen, der Preis wird neu berechnet.",
    confirmLabel: "Zurücknehmen",
  });
  if (!ok) return;

  unpaying.value = true;
  try {
    await api.markAsUnpaid(appointment.value.id);
    toast.success("Zahlung wurde zurückgenommen.");
    await fetchAppointment();
  } catch (error) {
    toast.fromError(error, "Zahlung konnte nicht zurückgenommen werden.");
  } finally {
    unpaying.value = false;
  }
};

const baseDuration = computed(() => {
  if (appointment.value?.has_custom_segments) {
    return segmentPlan.value.reduce((total, entry) => total + (entry.duration_minutes || 0), 0);
  }
  return (appointment.value?.services || []).reduce((total, service) => total + (service.step || 0), 0);
});

const onBooked = () => {
  showBookingModal.value = false;
};

const isOwnAppointment = computed(() => {
  const me = getUser();
  if (!me || !appointment.value?.employee_id) return false;
  return Number(appointment.value.employee_id) === Number(me.id);
});

const canShowEdit = computed(
  () => isAdmin.value || (canEditAppointments.value && isOwnAppointment.value),
);

const canShowCancel = computed(
  () => isAdmin.value || (canCancelAppointments.value && isOwnAppointment.value),
);

const whatsappLink = computed(() =>
  phone.value ? `https://wa.me/${phone.value.replace(/\D/g, "")}` : "",
);

const fetchAppointment = async () => {
  loading.value = true;
  loadError.value = "";
  try {
    appointment.value = await api.getAppointment(route.params.id);
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : "Buchung konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const cancelAppointment = async () => {
  const ok = await confirm({
    title: "Buchung stornieren?",
    body: ["paid", "refund_failed"].includes(appointment.value.deposit_status)
      ? `Der Kunde wird über die Stornierung informiert und bekommt die Anzahlung von ${formatChf(appointment.value.deposit_amount)} zurück.`
      : "Der Kunde wird über die Stornierung informiert.",
    confirmLabel: "Stornieren",
    danger: true,
  });
  if (!ok) return;

  cancelling.value = true;
  try {
    await api.cancelAppointmentAdmin(appointment.value.id);
    toast.success("Buchung wurde storniert.");
    router.push("/admin");
  } catch (error) {
    toast.fromError(error, "Stornierung fehlgeschlagen.");
  } finally {
    cancelling.value = false;
  }
};

fetchAppointment();
</script>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.detail__cancelled {
  padding: 0.625rem 0.875rem;
  border: 1px solid rgba(185, 28, 28, 0.6);
  border-radius: 0.625rem;
  font-size: 0.8125rem;
  color: #fecaca;
  background-color: var(--admin-danger-soft, rgba(185, 28, 28, 0.14));
}

.detail__contact {
  display: flex;
  gap: 0.5rem;
}

.detail__contact > * {
  flex: 1 1 0;
}

.detail__btn-icon {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
}

.detail__list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.detail__list dt {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8f8f8f;
}

.detail__list dd {
  margin-top: 0.125rem;
  font-size: 0.9375rem;
  color: #e5e5e5;
  overflow-wrap: anywhere;
}

/* Notizen können mehrzeilig sein (z. B. angehängter Kommentar aus der Online-Buchung). */
.detail__notes {
  white-space: pre-line;
}

.detail__struck {
  text-decoration: line-through;
  color: #737373;
}

.detail__services {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.detail__services li {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: #e5e5e5;
}

.detail__line--fee {
  color: #d6b98c !important;
}

.detail__line--discount {
  color: #86efac !important;
}

.detail__tag {
  margin-left: 0.375rem;
  padding: 0.0625rem 0.375rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 999px;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.detail__total {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
  font-size: 0.9375rem;
  font-weight: 500;
  color: #fff;
}

.detail__note {
  font-size: 0.75rem;
  color: #737373;
}

.detail__plan {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.detail__plan-row {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.125rem 0.75rem;
  padding-left: 0.625rem;
  border-left: 3px solid var(--admin-gold, #8f6c3f);
  font-size: 0.875rem;
  color: #e5e5e5;
}

.detail__plan-row--gap {
  border-left-color: #3b82f6;
  color: #a3a3a3;
}

.detail__plan-time {
  font-variant-numeric: tabular-nums;
}

.detail__plan-who {
  grid-column: 2;
  font-size: 0.75rem;
  color: #8f8f8f;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
