<template>
  <div class="admin-app">
    <ToastStack />
    <ConfirmDialog />
    <ConflictDialog />

    <div class="admin-app__notices">
      <AdminNoticeStack />
    </div>

    <header class="admin-app__header">
      <div class="admin-app__header-inner">
        <span aria-hidden="true" />
        <NuxtLink to="/admin" class="admin-app__brand font-heading">NOIR BASEL</NuxtLink>
        <span aria-hidden="true" />
      </div>
    </header>

    <main class="admin-app__main">
      <NuxtPage />
    </main>

    <div class="admin-app__nav">
      <AdminTabBar />
    </div>
  </div>
</template>

<script setup lang="ts">
const router = useRouter();
const calendarStore = useCalendarStore();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin, clearSession, hydrateFromStorage } = useAuth();
const { syncSubscriptionState, syncPermission } = useAdminPush();
const { syncStandalone } = usePwaInstall();

/**
 * Der Service Worker meldet eingehende Pushes an alle offenen Clients — der
 * Kalender lädt dann neu und der Nutzer sieht den Hinweis als Toast.
 */
const handleServiceWorkerMessage = async (event: MessageEvent) => {
  if (!event.data || typeof event.data !== "object") {
    return;
  }

  if (event.data.type === "PUSH_RECEIVED") {
    calendarStore.triggerRefresh();
    const payload = event.data.payload;
    const pushType = payload?.data?.type;

    if (pushType === "holiday_requested" && isAdmin.value && payload?.title && payload?.body) {
      const ok = await confirm({
        title: payload.title,
        body: payload.body,
        confirmLabel: "Ansehen",
        cancelLabel: "Später",
      });
      if (ok) {
        await router.push("/admin/opening-hours");
      }
      return;
    }

    if (payload?.title && payload?.body) {
      toast.info(payload.body, payload.title);
    }
  }

  if (event.data.type === "NAVIGATE" && event.data.url) {
    router.push(event.data.url);
  }
};

onMounted(async () => {
  document.documentElement.classList.add("admin-shell");
  hydrateFromStorage();

  const { ensureSession } = useAuth();
  const ok = await ensureSession();
  if (!ok) {
    clearSession();
    await router.push("/admin/auth/login");
    return;
  }

  syncStandalone();
  await syncSubscriptionState({ register: true });
  syncPermission();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage);
  }
});

onUnmounted(() => {
  if (import.meta.client) {
    document.documentElement.classList.remove("admin-shell");
    document.body.style.overflow = "";
  }
  if (import.meta.client && "serviceWorker" in navigator) {
    navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage);
  }
});
</script>

<style scoped>
.admin-app__brand {
  font-size: 1.0625rem;
  line-height: 1;
  letter-spacing: 0.14em;
  color: #fff;
  text-decoration: none;
  text-align: center;
  white-space: nowrap;
}
</style>

<style src="~/assets/css/admin.css"></style>
