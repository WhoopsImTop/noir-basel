<template>
  <div class="admin-page">
    <PageHeader
      :title="employee?.staff_name || employee?.display_name || employee?.name || 'Mitarbeiter'"
      :subtitle="employee?.email"
      back-to="/admin/employees"
    />

    <AppSkeleton v-if="loading" :lines="5" variant="card" label="Mitarbeiter wird geladen" />

    <ErrorState v-else-if="!employee" :message="errorMessage" :retrying="loading" @retry="load" />

    <div v-else class="emp">
      <AppSection title="Team-Foto">
        <div class="emp__photo-row">
          <div class="emp__photo">
            <img
              v-if="previewUrl || employee.photo_url"
              :src="previewUrl || employee.photo_url"
              :alt="employee.staff_name || employee.name"
            />
            <span v-else class="emp__photo-empty">Kein Foto</span>
          </div>

          <div class="emp__photo-actions">
            <input
              ref="photoInput"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              class="emp__file"
              @change="onPhotoSelected"
            />

            <AppButton variant="secondary" :disabled="photoUploading" @click="photoInput?.click()">
              <template #icon><span class="emp__btn-icon"><AppIcon name="camera" /></span></template>
              Foto wählen
            </AppButton>

            <AppButton
              v-if="pendingPhoto"
              variant="primary"
              :loading="photoUploading"
              @click="uploadPhoto"
            >
              Hochladen
            </AppButton>

            <AppButton
              v-else-if="employee.photo_url"
              variant="danger"
              :disabled="photoUploading"
              @click="removePhoto"
            >
              Entfernen
            </AppButton>

            <p class="emp__hint">JPEG, PNG oder WebP · max. 5 MB</p>
          </div>
        </div>
      </AppSection>

      <form @submit.prevent="saveProfile">
        <AppSection title="Profil">
          <AppField v-model="form.name" label="Name" autocomplete="name" required :error="errors.name" />
          <AppField v-model="form.display_name" label="Anzeigename" hint="Erscheint im Kalender und online." />
          <AppField v-model="form.email" label="E-Mail" type="email" autocomplete="email" required :error="errors.email" />
          <AppField
            v-model="form.password"
            label="Neues Passwort"
            type="password"
            autocomplete="new-password"
            hint="Leer lassen, um das Passwort nicht zu ändern."
            :error="errors.password"
          />
          <AppField
            v-if="needsCurrentPassword"
            v-model="form.current_password"
            label="Aktuelles Passwort"
            type="password"
            autocomplete="current-password"
            hint="Zur Bestätigung, wenn du dein eigenes Passwort oder deine E-Mail änderst."
            required
            :error="errors.current_password"
          />

          <template v-if="isAdmin">
            <AppSwitch v-model="form.is_active" label="Aktiv / buchbar" />
            <AppSwitch v-model="form.can_edit_appointments" label="Eigene Termine bearbeiten" />
            <AppSwitch v-model="form.can_cancel_appointments" label="Eigene Termine stornieren" />

            <MultiSelectSheet
              v-model="form.service_ids"
              label="Leistungen"
              placeholder="Keine Leistungen zugeordnet"
              :options="services.map((service) => ({ value: service.id, label: service.name }))"
            />
          </template>

          <AppButton variant="primary" type="submit" block :loading="savingProfile">Profil speichern</AppButton>
        </AppSection>

        <AppSection
          v-if="isAdmin && form.service_ids.length"
          title="Preise pro Leistung"
          description="Abweichender Preis für diesen Mitarbeiter — leer lassen für den Listenpreis. Ein Mitarbeiterpreis hat Vorrang vor Preisanpassungen der Leistung. Optional zeitlich befristbar."
        >
          <div v-for="id in form.service_ids" :key="id" class="emp__price-row">
            <div class="emp__price-head">
              <span class="emp__price-name">{{ serviceName(id) }}</span>
              <span class="emp__price-base">Listenpreis {{ serviceBasePrice(id) }} CHF</span>
            </div>

            <AppField
              v-model="getOverride(id).price"
              label="Abweichender Preis (CHF)"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.05"
              :placeholder="String(serviceBasePrice(id))"
            />

            <AppSwitch
              v-model="getOverride(id).restricted"
              label="Zeitlich befristet"
              :disabled="!hasOverridePrice(id)"
            />

            <div v-if="getOverride(id).restricted && hasOverridePrice(id)" class="emp__grid">
              <AppField v-model="getOverride(id).valid_from" label="Gültig ab" type="date" />
              <AppField v-model="getOverride(id).valid_until" label="Gültig bis (optional)" type="date" />
            </div>

            <p v-if="priceStatusLabel(id)" class="emp__hint">{{ priceStatusLabel(id) }}</p>
          </div>

          <AppButton variant="primary" type="submit" block :loading="savingProfile">
            Preise speichern
          </AppButton>
        </AppSection>
      </form>

      <AppSection title="Arbeitszeiten">
        <template v-if="isAdmin">
          <div v-for="hour in hours" :key="hour.day" class="emp__day">
            <button
              type="button"
              class="emp__day-head"
              :aria-expanded="expandedDay === hour.day"
              @click="expandedDay = expandedDay === hour.day ? null : hour.day"
            >
              <span class="emp__day-name">{{ hour.day }}</span>
              <span class="emp__day-summary">
                {{ hour.off_day ? "Frei" : `${hour.from || "—"} – ${hour.to || "—"}` }}
              </span>
              <span class="emp__day-chevron" :class="{ 'emp__day-chevron--open': expandedDay === hour.day }">
                <AppIcon name="chevron-right" />
              </span>
            </button>

            <div v-if="expandedDay === hour.day" class="emp__day-body">
              <div class="emp__grid">
                <AppField v-model="hour.from" label="Von" type="time" :disabled="hour.off_day" />
                <AppField v-model="hour.to" label="Bis" type="time" :disabled="hour.off_day" />
              </div>
              <AppSwitch v-model="hour.off_day" label="Frei" />
            </div>
          </div>

          <AppButton variant="primary" block :loading="savingHours" @click="saveHours">
            Zeiten speichern
          </AppButton>
        </template>

        <template v-else>
          <div v-for="hour in hours" :key="hour.day" class="emp__readonly">
            <span>{{ hour.day }}</span>
            <span>{{ hour.off_day ? "Frei" : `${hour.from || "—"} – ${hour.to || "—"}` }}</span>
          </div>
          <p class="emp__hint">
            Arbeitszeiten ändert der Admin. Urlaub trägst du unter „Zeiten & Urlaub“ ein.
          </p>
        </template>
      </AppSection>

      <AppSection
        title="Kalender"
        :description="isAdmin
          ? 'Freie Tage sind dunkel. Einzelne Tage oder einen Zeitraum antippen, um frei zu machen oder als Arbeitstag freizugeben.'
          : 'Deine Arbeitstage, freien Tage und Urlaube im Überblick.'"
      >
        <AdminEmployeeScheduleCalendar ref="scheduleCalendar" :employee-id="employee.id" :editable="isAdmin" />
      </AppSection>

      <AdminCalendarFeedCard
        v-if="isAdmin"
        :employee-id="employee.id"
        :employee-name="employee.staff_name || employee.display_name || employee.name"
        :employee-email="employee.email"
        title="Apple Kalender"
      />

      <AppButton
        v-if="isAdmin && employee.is_active"
        variant="danger"
        block
        :loading="deactivating"
        @click="deactivate"
      >
        Mitarbeiter deaktivieren
      </AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EmployeeBusinessHour, Service, StaffEmployee } from "~/types/booking";
import { isApiError } from "~/utils/api";

definePageMeta({ layout: "admin", middleware: "auth" });
defineI18nRoute(false);

const route = useRoute();
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin, getUser } = useAuth();

const employee = ref<StaffEmployee | null>(null);

// Eigenes Konto: Passwort/E-Mail ändern nur mit dem aktuellen Passwort (prüft auch das Backend).
const isSelf = computed(() => String(getUser()?.id ?? "") === String(route.params.id));
const needsCurrentPassword = computed(
  () =>
    isSelf.value &&
    (!!form.password ||
      form.email.trim().toLowerCase() !== String(employee.value?.email ?? "").toLowerCase()),
);
const services = ref<Service[]>([]);
const hours = ref<EmployeeBusinessHour[]>([]);
const expandedDay = ref<string | null>(null);

const loading = ref(true);
const savingProfile = ref(false);
const savingHours = ref(false);
const deactivating = ref(false);
const errorMessage = ref("");
const errors = ref<Record<string, string>>({});

const pendingPhoto = ref<File | null>(null);
const previewUrl = ref("");
const photoUploading = ref(false);
const photoInput = ref<HTMLInputElement | null>(null);
const scheduleCalendar = ref<{ reload: () => Promise<void> } | null>(null);

const form = reactive({
  name: "",
  display_name: "",
  email: "",
  password: "",
  current_password: "",
  is_active: true,
  can_edit_appointments: false,
  can_cancel_appointments: false,
  service_ids: [] as number[],
});

interface PriceOverride {
  price: string | number;
  restricted: boolean;
  valid_from: string;
  valid_until: string;
}

const priceOverrides = reactive<Record<number, PriceOverride>>({});

const ensurePriceOverride = (id: number) => {
  if (!priceOverrides[id]) {
    priceOverrides[id] = { price: "", restricted: false, valid_from: "", valid_until: "" };
  }
};

const getOverride = (id: number): PriceOverride => {
  ensurePriceOverride(id);
  return priceOverrides[id]!;
};

watch(
  () => form.service_ids,
  (ids) => {
    ids.forEach(ensurePriceOverride);
  },
  { immediate: true, deep: true },
);

const serviceName = (id: number): string =>
  services.value.find((service) => service.id === id)?.name || "Leistung";

const serviceBasePrice = (id: number): number => {
  // Listenpreis inkl. aktiver Preisanpassung – das zahlt der Kunde ohne Mitarbeiterpreis.
  const assigned = employee.value?.services?.find((service) => service.id === id);
  const fromEmployee = assigned?.list_price ?? assigned?.base_price;
  if (fromEmployee != null) return fromEmployee;
  return services.value.find((service) => service.id === id)?.price ?? 0;
};

const hasOverridePrice = (id: number): boolean => {
  const value = priceOverrides[id]?.price;
  return value !== "" && value !== null && value !== undefined;
};

const priceStatusLabel = (id: number): string => {
  const override = getOverride(id);
  if (!hasOverridePrice(id) || !override.restricted) return "";
  if (!override.valid_from) return "";

  const today = new Date().toISOString().slice(0, 10);
  if (override.valid_from > today) return `Preis gilt erst ab ${override.valid_from}.`;
  if (override.valid_until && override.valid_until < today) return `Preis war nur bis ${override.valid_until} gültig.`;
  return "Preis ist aktuell aktiv.";
};

const load = async () => {
  loading.value = true;
  errorMessage.value = "";
  try {
    const id = String(route.params.id);
    const me = getUser();
    if (!isAdmin.value && me && String(me.id) !== id) {
      await navigateTo(`/admin/employees/${me.id}`);
      return;
    }

    employee.value = await api.getEmployee(id);
    form.name = employee.value.name;
    form.display_name = employee.value.display_name || "";
    form.email = employee.value.email || "";
    form.is_active = !!employee.value.is_active;
    form.can_edit_appointments = !!employee.value.can_edit_appointments;
    form.can_cancel_appointments = !!employee.value.can_cancel_appointments;
    form.service_ids = (employee.value.services || []).map((service) => service.id);

    (employee.value.services || []).forEach((service) => {
      priceOverrides[service.id] = {
        price: service.employee_price != null ? String(service.employee_price) : "",
        restricted: !!(service.employee_price_valid_from || service.employee_price_valid_until),
        valid_from: service.employee_price_valid_from || "",
        valid_until: service.employee_price_valid_until || "",
      };
    });

    hours.value = (await api.getEmployeeBusinessHours(id)).map((hour) => ({
      ...hour,
      from: hour.from ? String(hour.from).slice(0, 5) : "",
      to: hour.to ? String(hour.to).slice(0, 5) : "",
      off_day: !!hour.off_day,
    }));

    if (isAdmin.value) {
      services.value = await api.getServices(true);
    }
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : "Mitarbeiter konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

const saveProfile = async () => {
  const next: Record<string, string> = {};
  if (!form.name.trim()) next.name = "Name fehlt.";
  if (!form.email.trim()) next.email = "E-Mail fehlt.";
  if (form.password && form.password.length < 8) {
    next.password = "Mindestens 8 Zeichen.";
  }
  if (needsCurrentPassword.value && !form.current_password) {
    next.current_password = "Bitte aktuelles Passwort eingeben.";
  }
  errors.value = next;
  if (Object.keys(next).length > 0) {
    toast.error("Bitte die markierten Felder prüfen.", "Angaben fehlen");
    return;
  }

  if (isAdmin.value) {
    for (const id of form.service_ids) {
      const override = getOverride(id);
      if (hasOverridePrice(id) && override.restricted && !override.valid_from) {
        toast.error(`Bitte ein Startdatum für "${serviceName(id)}" angeben.`, "Angaben fehlen");
        return;
      }
    }
  }

  savingProfile.value = true;
  try {
    const payload: Record<string, unknown> = {
      name: form.name,
      display_name: form.display_name || null,
      email: form.email,
    };
    if (form.password) payload.password = form.password;
    if (needsCurrentPassword.value) payload.current_password = form.current_password;
    if (isAdmin.value) {
      payload.is_active = form.is_active;
      payload.services = form.service_ids.map((id) => {
        const override = getOverride(id);
        const hasPrice = hasOverridePrice(id);
        const restricted = hasPrice && override.restricted;
        return {
          id,
          price: hasPrice ? Number(override.price) : null,
          valid_from: restricted && override.valid_from ? override.valid_from : null,
          valid_until: restricted && override.valid_until ? override.valid_until : null,
        };
      });
      payload.can_edit_appointments = form.can_edit_appointments;
      payload.can_cancel_appointments = form.can_cancel_appointments;
    }
    employee.value = await api.updateEmployee(String(route.params.id), payload);
    form.password = "";
    form.current_password = "";
    toast.success("Profil gespeichert.");
  } catch (error) {
    toast.fromError(error, "Speichern fehlgeschlagen.");
  } finally {
    savingProfile.value = false;
  }
};

const saveHours = async () => {
  savingHours.value = true;
  try {
    hours.value = await api.syncEmployeeBusinessHours(
      String(route.params.id),
      hours.value.map((hour) => ({
        day: hour.day,
        from: hour.from || null,
        to: hour.to || null,
        off_day: !!hour.off_day,
      })),
    );
    toast.success("Zeiten gespeichert.");
    // Freie Tage im Kalender ergeben sich aus dem Wochenplan.
    scheduleCalendar.value?.reload();
  } catch (error) {
    toast.fromError(error, "Zeiten konnten nicht gespeichert werden.");
  } finally {
    savingHours.value = false;
  }
};

const onPhotoSelected = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;

  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
  }

  if (file && file.size > 5 * 1024 * 1024) {
    toast.error("Das Bild ist grösser als 5 MB.");
    input.value = "";
    pendingPhoto.value = null;
    return;
  }

  pendingPhoto.value = file;
  if (file) {
    previewUrl.value = URL.createObjectURL(file);
  }
};

const clearPending = () => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
  }
  pendingPhoto.value = null;
  if (photoInput.value) photoInput.value.value = "";
};

const uploadPhoto = async () => {
  if (!pendingPhoto.value) return;
  photoUploading.value = true;
  try {
    employee.value = await api.uploadEmployeePhoto(String(route.params.id), pendingPhoto.value);
    clearPending();
    toast.success("Foto gespeichert.");
  } catch (error) {
    toast.fromError(error, "Foto-Upload fehlgeschlagen.");
  } finally {
    photoUploading.value = false;
  }
};

const removePhoto = async () => {
  const ok = await confirm({
    title: "Foto entfernen?",
    confirmLabel: "Entfernen",
    danger: true,
  });
  if (!ok) return;

  photoUploading.value = true;
  try {
    employee.value = await api.deleteEmployeePhoto(String(route.params.id));
    clearPending();
    toast.success("Foto entfernt.");
  } catch (error) {
    toast.fromError(error, "Foto konnte nicht entfernt werden.");
  } finally {
    photoUploading.value = false;
  }
};

const deactivate = async () => {
  const ok = await confirm({
    title: "Mitarbeiter deaktivieren?",
    body: "Der Zugang wird gesperrt und der Mitarbeiter ist online nicht mehr buchbar.",
    confirmLabel: "Deaktivieren",
    danger: true,
  });
  if (!ok) return;

  deactivating.value = true;
  try {
    await api.deactivateEmployee(String(route.params.id));
    toast.success("Mitarbeiter wurde deaktiviert.");
    await navigateTo("/admin/employees");
  } catch (error) {
    toast.fromError(error, "Deaktivieren fehlgeschlagen.");
  } finally {
    deactivating.value = false;
  }
};

onUnmounted(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
});

onMounted(load);
</script>

<style scoped>
.emp {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.emp__photo-row {
  display: flex;
  gap: 1rem;
}

.emp__photo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 6rem;
  height: 8rem;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 0.625rem;
  background-color: #171717;
}

.emp__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.emp__photo-empty {
  font-size: 0.6875rem;
  color: #737373;
}

.emp__photo-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1 1 auto;
  min-width: 0;
}

/* Der native File-Input ist auf dem Handy unbrauchbar — der Button löst ihn aus. */
.emp__file {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.emp__btn-icon {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
}

.emp__hint {
  font-size: 0.6875rem;
  line-height: 1.5;
  color: #737373;
}

.emp__day {
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.emp__day-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: var(--tap-min, 44px);
  padding: 0.25rem 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.emp__day-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.875rem;
  color: #e5e5e5;
}

.emp__day-summary {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: #a3a3a3;
  white-space: nowrap;
}

.emp__day-chevron {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  color: #737373;
  transition: transform 180ms ease;
}

.emp__day-chevron--open {
  transform: rotate(90deg);
}

.emp__day-body {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.25rem 0 0.75rem;
}

.emp__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.emp__price-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
}

.emp__price-row:last-of-type {
  border-bottom: none;
}

.emp__price-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.emp__price-name {
  font-size: 0.875rem;
  color: #e5e5e5;
}

.emp__price-base {
  font-size: 0.75rem;
  color: #737373;
  white-space: nowrap;
}

.emp__readonly {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--admin-border-soft, #2f2f2f);
  font-size: 0.875rem;
  color: #d4d4d4;
}
</style>
