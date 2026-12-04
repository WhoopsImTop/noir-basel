<template>
  <Transition name="notice">
    <div v-if="active" class="notice" :class="`notice--${active.tone}`" role="status">
      <span class="notice__icon"><AppIcon :name="active.icon" /></span>
      <p class="notice__text">{{ active.text }}</p>
      <div class="notice__actions">
        <button
          v-if="active.dismiss"
          type="button"
          class="notice__dismiss"
          aria-label="Hinweis ausblenden"
          @click="active.dismiss()"
        >
          <AppIcon name="close" />
        </button>
        <button
          v-if="active.action"
          type="button"
          class="notice__cta"
          :disabled="isLoading || applyingUpdate"
          @click="active.action.run()"
        >
          {{ active.action.label }}
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import type { IconName } from "~/components/admin/ui/AppIcon.vue";

const PUSH_DISMISS_KEY = "admin_push_dismissed";

const { isOnline } = useOnlineStatus();
const { canNotify, isSubscribed, isLoading, permission, needsReload, toggle } = useAdminPush();
const { showInstallHint, hasPrompt, install, dismiss: dismissInstall } = usePwaInstall();
const { needsUpdate, applying: applyingUpdate, applyUpdate } = usePwaUpdate();

const pushDismissed = ref(true);
const { conflicts: holidayConflicts, startPolling } = useHolidayConflicts();
const route = useRoute();
let stopPolling: (() => void) | null = null;

onMounted(() => {
  pushDismissed.value = localStorage.getItem(PUSH_DISMISS_KEY) === "1";
  stopPolling = startPolling();
});

onBeforeUnmount(() => stopPolling?.());

const dismissPush = () => {
  pushDismissed.value = true;
  localStorage.setItem(PUSH_DISMISS_KEY, "1");
};

interface Notice {
  tone: "warning" | "info" | "danger";
  icon: IconName;
  text: string;
  action?: { label: string; run: () => void | Promise<void> };
  dismiss?: () => void;
}

/**
 * Nur ein Hinweis gleichzeitig — drei gestapelte Banner haben die Shell-Höhe
 * bei jedem Zustandswechsel springen lassen.
 */
const active = computed<Notice | null>(() => {
  if (!isOnline.value) {
    return {
      tone: "danger",
      icon: "offline",
      text: "Offline — Änderungen können gerade nicht gespeichert werden.",
    };
  }

  if (needsUpdate.value) {
    return {
      tone: "info",
      icon: "download",
      text: "Neue Version verfügbar.",
      action: { label: applyingUpdate.value ? "Lädt…" : "Aktualisieren", run: applyUpdate },
    };
  }

  // Erinnert so lange, bis die Termine storniert oder umgebucht sind.
  if (holidayConflicts.value.length > 0 && route.path !== "/admin/holiday-conflicts") {
    const count = holidayConflicts.value.length;
    return {
      tone: "warning",
      icon: "sun",
      text: count === 1 ? "1 Termin liegt im Urlaub und ist nicht storniert." : `${count} Termine liegen im Urlaub und sind nicht storniert.`,
      action: { label: "Ansehen", run: () => navigateTo("/admin/holiday-conflicts") },
    };
  }

  if (needsReload.value && canNotify.value && !isSubscribed.value) {
    return {
      tone: "warning",
      icon: "refresh",
      text: "App wird vorbereitet — einmal neu laden, dann Benachrichtigungen aktivieren.",
      action: { label: "Neu laden", run: () => window.location.reload() },
    };
  }

  if (canNotify.value && !isSubscribed.value && permission.value !== "denied" && !pushDismissed.value) {
    return {
      tone: "info",
      icon: "bell",
      text: "Push für Buchungen, Stornos und Urlaubsanträge aktivieren.",
      action: { label: "Aktivieren", run: toggle },
      dismiss: dismissPush,
    };
  }

  if (showInstallHint.value && hasPrompt.value) {
    return {
      tone: "info",
      icon: "download",
      text: "NOIR Admin als App installieren für schnelleren Zugriff.",
      action: { label: "Installieren", run: install },
      dismiss: dismissInstall,
    };
  }

  return null;
});
</script>

<style scoped>
.notice {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--admin-border, #404040);
}

.notice--info {
  border-bottom-color: rgba(143, 108, 63, 0.4);
  background-color: rgba(143, 108, 63, 0.12);
}

.notice--warning {
  border-bottom-color: rgba(217, 119, 6, 0.4);
  background-color: rgba(120, 53, 15, 0.3);
}

.notice--danger {
  border-bottom-color: rgba(185, 28, 28, 0.45);
  background-color: rgba(127, 29, 29, 0.32);
}

.notice__icon {
  width: 1.125rem;
  height: 1.125rem;
  flex-shrink: 0;
  color: #d4d4d4;
}

.notice__text {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.75rem;
  line-height: 1.35;
  color: #e5e5e5;
}

.notice__actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

.notice__cta {
  min-height: 2.25rem;
  padding-inline: 0.75rem;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
  background-color: var(--admin-gold, #8f6c3f);
  cursor: pointer;
}

.notice__cta:disabled {
  opacity: 0.6;
}

.notice__dismiss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border: none;
  border-radius: 9999px;
  color: #a3a3a3;
  background: transparent;
  cursor: pointer;
}

.notice__dismiss :deep(svg) {
  width: 0.875rem;
  height: 0.875rem;
}

.notice-enter-active,
.notice-leave-active {
  transition:
    opacity 200ms ease,
    transform 200ms ease;
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translateY(-0.5rem);
}

@media (prefers-reduced-motion: reduce) {
  .notice-enter-from,
  .notice-leave-to {
    transform: none;
  }
}
</style>
