<template>
  <nav class="tabbar" aria-label="Admin-Navigation">
    <button
      v-for="tab in tabs"
      :key="tab.to"
      type="button"
      class="tabbar__item"
      :class="{ 'tabbar__item--active': tab.active }"
      :aria-current="tab.active ? 'page' : undefined"
      @click="go(tab.to)"
    >
      <span class="tabbar__icon">
        <AppIcon :name="tab.icon" />
      </span>
      <span class="tabbar__label">{{ tab.label }}</span>
    </button>

    <button
      type="button"
      class="tabbar__item"
      :class="{ 'tabbar__item--active': moreOpen }"
      :aria-expanded="moreOpen"
      @click="openMore"
    >
      <span class="tabbar__icon">
        <AppIcon name="more" :stroke-width="2.75" />
      </span>
      <span class="tabbar__label">Mehr</span>
    </button>

    <AdminMoreSheet v-model="moreOpen" />
  </nav>
</template>

<script setup lang="ts">
import type { IconName } from "~/components/admin/ui/AppIcon.vue";

const route = useRoute();
const router = useRouter();
const { isAdmin, user, hydrateFromStorage } = useAuth();
const { vibrate } = useHaptics();

const moreOpen = ref(false);

const openMore = () => {
  vibrate("tap");
  moreOpen.value = true;
};

const go = async (to: string) => {
  vibrate("tap");
  moreOpen.value = false;
  if (route.path === to) return;
  await router.push(to);
};

const isActive = (path: string) =>
  path === "/admin" ? route.path === "/admin" : route.path.startsWith(path);

interface Tab {
  to: string;
  label: string;
  icon: IconName;
  active: boolean;
}

/**
 * Die Rolle steht nur im localStorage. Ohne diesen Client-Gate würden SSR und
 * Hydration unterschiedliche Tab-Anzahlen rendern — tote Links auf dem Handy.
 */
const ready = ref(false);
onMounted(() => {
  hydrateFromStorage();
  ready.value = true;
});

const tabs = computed<Tab[]>(() => {
  if (!ready.value) return [];

  const entries: { to: string; label: string; icon: IconName }[] = [
    { to: "/admin", label: "Kalender", icon: "calendar" },
  ];

  if (isAdmin.value) {
    entries.push({ to: "/admin/employees", label: "Team", icon: "users" });
  } else if (user.value?.id) {
    entries.push({ to: `/admin/employees/${user.value.id}`, label: "Profil", icon: "user" });
  }

  entries.push({
    to: "/admin/opening-hours",
    label: isAdmin.value ? "Zeiten" : "Urlaub",
    icon: "clock",
  });

  if (isAdmin.value) {
    entries.push({ to: "/admin/reporting", label: "Reports", icon: "chart" });
  }

  return entries.map((entry) => ({ ...entry, active: isActive(entry.to) }));
});

watch(
  () => route.fullPath,
  () => {
    moreOpen.value = false;
  },
);
</script>

<style scoped>
.tabbar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: stretch;
  width: 100%;
}

.tabbar__item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  min-width: 3.5rem;
  min-height: 3.5rem;
  padding: 0.375rem 0.125rem;
  border: none;
  border-top: 2px solid transparent;
  color: #8f8f8f;
  background: transparent;
  text-decoration: none;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  transition:
    color 160ms ease,
    border-color 160ms ease;
}

.tabbar__item--active {
  border-top-color: var(--admin-gold, #8f6c3f);
  color: var(--admin-gold-bright, #d4a574);
}

.tabbar__item:active:not(.tabbar__item--active) {
  color: #d4d4d4;
}

.tabbar__icon {
  width: 1.5rem;
  height: 1.5rem;
  flex-shrink: 0;
  pointer-events: none;
}

.tabbar__item--active .tabbar__icon {
  transform: translateY(-1px);
}

.tabbar__label {
  max-width: 100%;
  font-size: 0.6875rem;
  line-height: 1.1;
  letter-spacing: 0.02em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .tabbar__item--active .tabbar__icon {
    transform: none;
  }
}
</style>
