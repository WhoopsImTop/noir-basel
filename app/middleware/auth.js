export default defineNuxtRouteMiddleware(async (to) => {
  if (!import.meta.client) return;

  const { hydrateFromStorage, clearSession, ensureSession } = useAuth();
  hydrateFromStorage();

  if (to.path.startsWith("/admin/auth")) {
    return;
  }

  if (!to.path.startsWith("/admin")) {
    return;
  }

  const ok = await ensureSession();
  if (!ok) {
    clearSession();
    return navigateTo("/admin/auth/login");
  }
});
