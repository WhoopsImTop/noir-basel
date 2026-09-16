/**
 * Bündelt das Ein-/Ausschalten der Push-Benachrichtigungen inklusive Feedback,
 * damit Header, Hinweis-Banner und Mehr-Sheet dieselbe Logik nutzen.
 */
export const useAdminPush = () => {
  const push = usePushNotifications();
  const toast = useToast();

  const statusLabel = computed(() => {
    if (push.isSubscribed.value) return "Aktiv";
    if (push.permission.value === "denied") return "Blockiert";
    if (push.needsReload.value) return "Neu laden nötig";
    return "Aus";
  });

  const hint = computed(() => {
    if (push.isSubscribed.value) return "Buchungen, Stornos und Urlaubsanträge kommen als Push.";
    if (push.permission.value === "denied") {
      return "In den Website-Einstellungen des Browsers erlauben.";
    }
    return "Benachrichtigungen für Buchungen und Stornos.";
  });

  const toggle = async () => {
    try {
      if (!push.canNotify.value) {
        toast.info("Benachrichtigungen werden in diesem Browser nicht unterstützt.");
        return;
      }

      // Bereits aktiv: derselbe Aufruf schaltet ab.
      if (push.isSubscribed.value) {
        const { ok, message } = await push.activateAfterPermission("granted");
        if (ok) toast.success(message, "Push");
        else toast.info(message);
        return;
      }

      if (push.permission.value === "denied") {
        toast.info("Benachrichtigungen blockiert — in den Website-Einstellungen des Browsers erlauben.");
        return;
      }

      let permissionResult: NotificationPermission = Notification.permission;
      if (permissionResult === "default") {
        permissionResult = await Notification.requestPermission();
      }
      push.permission.value = permissionResult;

      const { ok, message } = await push.activateAfterPermission(permissionResult);
      if (ok) toast.success(message, "Push");
      else toast.info(message);

      await push.syncSubscriptionState();
    } catch (error) {
      console.error("[push]", error);
      toast.fromError(error, "Unbekannter Fehler beim Aktivieren.");
    }
  };

  return { ...push, statusLabel, hint, toggle };
};
