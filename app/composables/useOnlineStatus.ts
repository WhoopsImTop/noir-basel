/**
 * `navigator.onLine` ist optimistisch (WLAN ohne Internet gilt als online),
 * reicht aber, um die offensichtlichen Offline-Fälle in der PWA zu erklären.
 */
export const useOnlineStatus = () => {
  const isOnline = useState("admin-online", () => true);

  const sync = () => {
    if (import.meta.client) {
      isOnline.value = navigator.onLine;
    }
  };

  onMounted(() => {
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
  });

  onUnmounted(() => {
    if (import.meta.client) {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    }
  });

  return { isOnline };
};
