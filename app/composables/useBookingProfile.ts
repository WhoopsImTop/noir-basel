/**
 * Kundendaten für wiederkehrende Buchungen – nur im Browser dieses Geräts (localStorage), es wird
 * nichts zusätzlich an den Server geschickt. Gespeichert wird nur, wenn beim Buchen
 * "Angaben merken" angehakt ist; "Angaben vergessen" löscht alles wieder.
 */
export interface BookingProfile {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  phone: string;
}

export interface LastBooking {
  serviceIds: number[];
  serviceNames: string[];
  employeeId: number | null;
  employeeName: string | null;
  date: string;
}

interface StoredProfile {
  version: 1;
  profile: BookingProfile | null;
  lastBooking: LastBooking | null;
}

const STORAGE_KEY = "noir-booking-profile";

const read = (): StoredProfile | null => {
  if (!import.meta.client) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return parsed?.version === 1 ? (parsed as StoredProfile) : null;
  } catch {
    return null;
  }
};

export const useBookingProfile = () => {
  const state = useState<StoredProfile | null>("booking-profile", () => null);
  const loaded = useState("booking-profile-loaded", () => false);

  /** Erst nach dem Mounten aufrufen (localStorage gibt es nur im Browser). */
  const load = () => {
    state.value = read();
    loaded.value = true;
  };

  const write = (next: StoredProfile | null) => {
    state.value = next;
    if (!import.meta.client) return;
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  };

  const save = (profile: BookingProfile, lastBooking: LastBooking | null) =>
    write({ version: 1, profile, lastBooking: lastBooking ?? state.value?.lastBooking ?? null });

  const forget = () => write(null);

  const profile = computed(() => state.value?.profile ?? null);
  const lastBooking = computed(() => state.value?.lastBooking ?? null);

  return { load, loaded, profile, lastBooking, save, forget };
};
