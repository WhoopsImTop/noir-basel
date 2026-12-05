import type { RouteLocationRaw } from "vue-router";

/**
 * Wohin "Zurück" in der App-Leiste der Online-Buchung (Layout `booking`) führt.
 * Der Schritt selbst steht fest in `definePageMeta({ bookingStep })` der Seite, damit er
 * beim Vorrendern und im Browser gleich ist; das Ziel von "Zurück" hängt von Daten ab.
 */
export const useBookingShell = () => {
  const back = useState<RouteLocationRaw | null>("booking-shell-back", () => null);

  /** Buchung über den Link eines Stylisten (`/online-booking/services?employee=…`): sein Id, sonst null. */
  const teamEmployee = useState<number | null>("booking-team-employee", () => null);
  /** Die Stylist-Wahl hatte mehrere zur Auswahl (sonst wird sie übersprungen). */
  const barberChoice = useState<boolean>("booking-barber-choice", () => false);

  const setBack = (value: RouteLocationRaw | null) => {
    back.value = value;
  };

  return { back, setBack, teamEmployee, barberChoice };
};

/** Begrüssung passend zur Tageszeit (Schlüssel unter `bookingFlow.greeting`). */
export const greetingKey = (date = new Date()) => {
  const hour = date.getHours();
  if (hour < 11) return "bookingFlow.greeting.morning";
  if (hour < 18) return "bookingFlow.greeting.day";
  return "bookingFlow.greeting.evening";
};
