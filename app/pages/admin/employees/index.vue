<template>
  <div class="admin-page">
    <PageHeader title="Team" subtitle="Mitarbeiter und Zugänge">
      <template #trailing>
        <AppIconButton label="Neuer Mitarbeiter" to="/admin/employees/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
    </PageHeader>

    <AppSkeleton v-if="loading" :lines="4" variant="card" label="Team wird geladen" />

    <ErrorState v-else-if="errorMessage" :message="errorMessage" :retrying="loading" @retry="fetchEmployees" />

    <EmptyState v-else-if="employees.length === 0" title="Noch keine Mitarbeiter">
      <AppButton variant="primary" to="/admin/employees/new">Mitarbeiter anlegen</AppButton>
    </EmptyState>

    <div v-else class="team">
      <ListRow
        v-for="employee in employees"
        :key="employee.id"
        :title="employee.staff_name || employee.display_name || employee.name"
        :subtitle="[employee.email, roleLabel(employee.role)].filter(Boolean).join(' · ')"
        :to="`/admin/employees/${employee.id}`"
      >
        <template #leading>
          <span class="team__avatar">
            <img
              v-if="employee.photo_url"
              :src="employee.photo_url"
              :alt="employee.staff_name || employee.name"
            />
            <span v-else class="team__initials">{{ initials(employee) }}</span>
          </span>
        </template>

        <template v-if="!employee.is_active" #trailing>
          <span class="team__badge">Inaktiv</span>
        </template>
      </ListRow>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StaffEmployee } from "~/types/booking";
import { isApiError } from "~/utils/api";

definePageMeta({ layout: "admin", middleware: "auth" });
defineI18nRoute(false);

const api = useBookingApi();
const { isAdmin, isEmployee, hydrateFromStorage } = useAuth();
const router = useRouter();

const employees = ref<StaffEmployee[]>([]);
const loading = ref(true);
const errorMessage = ref("");

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  employee: "Mitarbeiter",
};

const roleLabel = (role?: string) => (role ? ROLE_LABELS[role] ?? role : "");

const initials = (employee: StaffEmployee) =>
  (employee.staff_name || employee.display_name || employee.name || "?")
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

const fetchEmployees = async () => {
  loading.value = true;
  errorMessage.value = "";
  try {
    employees.value = await api.getEmployees();
  } catch (error) {
    errorMessage.value = isApiError(error) ? error.message : "Team konnte nicht geladen werden.";
  } finally {
    loading.value = false;
  }
};

onMounted(async () => {
  hydrateFromStorage();
  // Nur zurückwerfen, wenn die Rolle wirklich „employee“ ist — nicht wenn sie
  // beim ersten Tick noch null ist. Sonst wirkt der Team-Tab auf dem Handy tot.
  if (isEmployee.value && !isAdmin.value) {
    await router.replace("/admin");
    return;
  }
  await fetchEmployees();
});
</script>

<style scoped>
.team {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.team__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  overflow: hidden;
  border-radius: 0.5rem;
  background-color: #262626;
}

.team__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.team__initials {
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: #a3a3a3;
}

.team__badge {
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #a3a3a3;
  background-color: #333;
  white-space: nowrap;
}
</style>
