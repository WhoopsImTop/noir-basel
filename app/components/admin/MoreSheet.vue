<template>
  <AppSheet :model-value="modelValue" title="Mehr" :subtitle="roleLabel" size="auto" @update:model-value="emit('update:modelValue', $event)">
    <div class="more">
      <template v-if="isAdmin">
        <p class="more__group">Verwaltung</p>
        <div class="more__list">
          <ListRow
            v-for="link in adminLinks"
            :key="link.to"
            :to="link.to"
            :title="link.label"
            :subtitle="link.hint"
          >
            <template #leading>
              <span class="more__icon"><AppIcon :name="link.icon" /></span>
            </template>
          </ListRow>
        </div>
      </template>

      <p class="more__group">App</p>
      <div class="more__list">
        <div class="more__panel">
          <AppSwitch
            :model-value="isSubscribed"
            :label="`Benachrichtigungen · ${statusLabel}`"
            :hint="hint"
            :disabled="isLoading || !canNotify"
            @update:model-value="toggle"
          />
        </div>

        <ListRow v-if="needsReload" title="App neu laden" subtitle="Nötig, damit Push registriert werden kann" clickable @click="reload">
          <template #leading>
            <span class="more__icon"><AppIcon name="refresh" /></span>
          </template>
        </ListRow>

        <ListRow
          v-if="canInstall"
          title="Auf Startbildschirm"
          subtitle="Als App installieren"
          clickable
          @click="onInstall"
        >
          <template #leading>
            <span class="more__icon"><AppIcon name="download" /></span>
          </template>
        </ListRow>
      </div>

      <p class="more__group">Konto</p>
      <div class="more__list">
        <ListRow :title="user?.name || 'Angemeldet'" :subtitle="user?.email" />
        <ListRow title="Abmelden" clickable @click="onLogout">
          <template #leading>
            <span class="more__icon more__icon--danger"><AppIcon name="logout" /></span>
          </template>
        </ListRow>
      </div>
    </div>
  </AppSheet>
</template>

<script setup lang="ts">
import type { IconName } from "~/components/admin/ui/AppIcon.vue";

defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [boolean] }>();

const router = useRouter();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin, user, clearSession, role } = useAuth();
const { canInstall, install, dismiss } = usePwaInstall();
const { canNotify, isSubscribed, isLoading, needsReload, statusLabel, hint, toggle, unsubscribe } =
  useAdminPush();

const roleLabel = computed(() => (role.value === "admin" ? "Administrator" : "Mitarbeiter"));

const adminLinks: { to: string; label: string; hint: string; icon: IconName }[] = [
  { to: "/admin/services", label: "Leistungen", hint: "Preise, Dauer, Preisanpassungen", icon: "list" },
  { to: "/admin/categories", label: "Kategorien", hint: "Gruppierung der Leistungen", icon: "folder" },
  { to: "/admin/vouchers", label: "Gutscheine", hint: "Codes und Einlösungen", icon: "tag" },
  { to: "/admin/deposits", label: "Anzahlungen", hint: "Online-Anzahlung über Stripe", icon: "cash" },
  { to: "/admin/newsletter", label: "Newsletter", hint: "E-Mail an alle oder ausgewählte Kund:innen", icon: "mail" },
  { to: "/admin/reporting/statistics", label: "Statistiken", hint: "Umsatz und Top-Leistungen", icon: "chart" },
];

const reload = () => window.location.reload();

const onInstall = async () => {
  const { prompted } = await install();
  if (!prompted) {
    dismiss();
    toast.info(
      "Safari/iOS: Teilen → Zum Home-Bildschirm. Chrome: Menü → App installieren.",
      "App installieren",
    );
  }
  emit("update:modelValue", false);
};

const onLogout = async () => {
  const ok = await confirm({
    title: "Abmelden?",
    body: "Du wirst aus der Admin-App abgemeldet und musst dich neu anmelden.",
    confirmLabel: "Abmelden",
    danger: true,
  });
  if (!ok) return;

  emit("update:modelValue", false);

  // Push zuerst abmelden – solange das Token noch gültig ist, sonst bleibt die
  // Subscription serverseitig beim abgemeldeten Nutzer hängen.
  try {
    await unsubscribe();
  } catch {
    // Abmelden darf nicht an Push scheitern.
  }
  try {
    await useBookingApi().logoutApi();
  } catch {
    // Die lokale Session wird unabhängig vom API-Ergebnis geleert.
  }
  clearSession();
  await router.push("/admin/auth/login");
};
</script>

<style scoped>
.more {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding-bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
}

.more__group {
  margin-top: 0.75rem;
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #737373;
}

.more__group:first-child {
  margin-top: 0;
}

.more__list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.more__panel {
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: var(--admin-surface, #1f1f1f);
}

.more__icon {
  display: inline-flex;
  width: 1.25rem;
  height: 1.25rem;
  color: #a3a3a3;
}

.more__icon--danger {
  color: #fca5a5;
}
</style>
