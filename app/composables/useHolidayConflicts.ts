import type { HolidayConflict } from "~/types/booking";

const REFRESH_MS = 5 * 60_000;

/**
 * Nicht stornierte Termine im Urlaub – geteilt zwischen Hinweis-Banner und Übersichtsseite.
 * Wird beim Start der Admin-App und danach alle 5 Minuten aktualisiert.
 */
export const useHolidayConflicts = () => {
  const conflicts = useState<HolidayConflict[]>("holiday-conflicts", () => []);
  const loaded = useState<boolean>("holiday-conflicts-loaded", () => false);
  const api = useBookingApi();

  const refresh = async () => {
    try {
      conflicts.value = await api.getHolidayConflicts();
      loaded.value = true;
    } catch {
      // Hinweis ist ein Zusatz – Fehler hier sollen die App nicht stören.
    }
  };

  const startPolling = () => {
    if (!import.meta.client) return () => {};
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  };

  return { conflicts, loaded, refresh, startPolling };
};
