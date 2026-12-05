import type { CheckoutItem } from "~/types/booking";

/**
 * Bestellübersicht der Online-Buchung, über alle Schritte hinweg (wie die Übersicht eines
 * Checkouts). Jeder Schritt trägt ein, was er weiss; ab der Zeitwahl kommen die Beträge aus
 * der Preisberechnung des Servers.
 */
export interface SummaryService {
  key: string;
  name: string;
  price: number;
  minutes: number;
  fromPrice?: boolean;
}

export interface SummaryState {
  services: SummaryService[];
  employee: { id: number; name: string; photo?: string | null } | null;
  date: string | null;
  time: string | null;
  fee: { key: TimeFeeKey; label: string; price: number } | null;
  /** Woche der gewählten Zeit (für die Rückkehr zur Zeitwahl). */
  week: number;
  discount: number;
  /** Vom Server berechnetes Total (inkl. Aufpreis/Rabatt); null = noch nicht berechnet. */
  total: number | null;
  /** Online fällige Anzahlung (Stripe); null = keine, alles bar vor Ort. */
  deposit: number | null;
}

const empty = (): SummaryState => ({
  services: [],
  employee: null,
  date: null,
  time: null,
  fee: null,
  week: 0,
  discount: 0,
  total: null,
  deposit: null,
});

export const useBookingSummary = () => {
  const state = useState<SummaryState>("booking-summary", empty);

  const minutes = computed(() => state.value.services.reduce((sum, service) => sum + service.minutes, 0));
  const servicesTotal = computed(() => state.value.services.reduce((sum, service) => sum + service.price, 0));
  /** Server-Total, sonst Summe aus Leistungen und erwartetem Aufpreis. */
  const total = computed(() =>
    state.value.total ?? servicesTotal.value + (state.value.fee?.price ?? 0) - state.value.discount,
  );
  const fromPrice = computed(() => state.value.total == null && state.value.services.some((service) => service.fromPrice));

  const clearSlot = () => {
    state.value.date = null;
    state.value.time = null;
    state.value.fee = null;
    state.value.week = 0;
    state.value.total = null;
    state.value.discount = 0;
  };

  /**
   * Neue Leistungen: Barber, Zeit und Beträge gelten nicht mehr (Dauer, Preis, Angebot).
   * Dieselben Leistungen (Reihenfolge egal): nichts ändern – die Beträge vom Server bleiben.
   */
  const setServices = (services: SummaryService[]) => {
    const keys = (list: SummaryService[]) => list.map((service) => service.key).sort().join();
    if (keys(services) === keys(state.value.services)) return;
    state.value.services = services;
    state.value.employee = null;
    clearSlot();
  };

  /** Anderer Barber: Verfügbarkeit und Preis der gewählten Zeit gelten nicht mehr. */
  const setEmployee = (employee: SummaryState["employee"]) => {
    const previous = state.value.employee;
    if (previous && previous.id !== employee?.id) clearSlot();
    state.value.employee = employee;
  };

  /** Zeit gewählt: Aufpreis sofort (nach den Regeln), Server-Total folgt mit `applyCheckout`. */
  const setSlot = (date: string | null, time: string | null, fee: SummaryState["fee"], week = 0) => {
    state.value.date = date;
    state.value.time = time;
    state.value.fee = fee;
    state.value.week = week;
    state.value.total = null;
    state.value.deposit = null;
  };

  /** Preisberechnung des Servers übernehmen (Leistungen, Aufpreis, Rabatt, Total). */
  const applyCheckout = (
    items: CheckoutItem[],
    totalValue: number | null | undefined,
    discount = 0,
    deposit: number | null = null,
  ) => {
    const services = items.filter((item) => (item.type ?? "service") === "service" && item.price >= 0);
    if (services.length) {
      state.value.services = services.map((item, index) => ({
        key: String(item.id ?? `line-${index}`),
        name: item.name,
        price: item.price,
        minutes: Number(item.step) || state.value.services[index]?.minutes || 0,
      }));
    }
    const feeItem = items.find((item) => item.type === "time_fee");
    state.value.fee = feeItem
      ? { key: (feeItem.fee ?? "early_bird") as TimeFeeKey, label: feeItem.name, price: feeItem.price }
      : null;
    state.value.discount = discount;
    state.value.total = totalValue ?? null;
    state.value.deposit = deposit;
  };

  /** Nach der Buchung: nächste Buchung beginnt leer. */
  const reset = () => {
    state.value = empty();
  };

  return { state, minutes, servicesTotal, total, fromPrice, setServices, setEmployee, setSlot, clearSlot, applyCheckout, reset };
};

// ---------------------------------------------------------------- Früh-/Spätaufpreise

export type TimeFeeKey = "early_bird" | "late_booker" | "late_night";

export interface TimeFeeRules {
  earlyTime: string | null;
  earlyPrice: number;
  lateTime: string | null;
  latePrice: number;
  nightTime: string | null;
  nightPrice: number;
  /** Late Booker gilt auch, wenn der Termin mehr als so viele Minuten in die Spätzeit reicht. */
  buffer: number;
}

const toMinutes = (time: string) => {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

/**
 * Aufpreis für einen Termin – dieselbe Regel wie die Preisberechnung des Servers:
 * Late Night ab Startzeit, Late Booker ab Startzeit oder bei Überschneidung über den Puffer
 * hinaus, Early Bird vor der Grenze. Es gilt immer nur einer.
 */
export const timeFeeFor = (rules: TimeFeeRules | null, start: string, durationMinutes = 0) => {
  if (!rules) return null;
  const begin = toMinutes(start);
  const end = begin + durationMinutes;
  if (rules.nightTime && rules.nightPrice > 0 && begin >= toMinutes(rules.nightTime)) {
    return { key: "late_night" as const, price: rules.nightPrice };
  }
  if (rules.lateTime && rules.latePrice > 0) {
    const late = toMinutes(rules.lateTime);
    if (begin >= late || (durationMinutes > 0 && end > late + rules.buffer)) {
      return { key: "late_booker" as const, price: rules.latePrice };
    }
  }
  if (rules.earlyTime && rules.earlyPrice > 0 && begin < toMinutes(rules.earlyTime)) {
    return { key: "early_bird" as const, price: rules.earlyPrice };
  }
  return null;
};

/** Aufpreis-Regeln aus den öffentlichen Einstellungen, einmal pro Besuch geladen. */
export const useTimeFees = () => {
  const rules = useState<TimeFeeRules | null>("booking-time-fees", () => null);
  const api = useBookingApi();

  const load = async () => {
    if (rules.value) return rules.value;
    try {
      const settings = await api.getSettings([
        "early_bird_time",
        "early_bird_price",
        "late_booker_time",
        "late_booker_price",
        "late_night_time",
        "late_night_price",
        "late_booker_overlap_buffer_minutes",
      ]);
      const time = (value: unknown) => (value ? String(value).slice(0, 5) : null);
      rules.value = {
        earlyTime: time(settings.early_bird_time),
        earlyPrice: Number(settings.early_bird_price) || 0,
        lateTime: time(settings.late_booker_time),
        latePrice: Number(settings.late_booker_price) || 0,
        nightTime: time(settings.late_night_time),
        nightPrice: Number(settings.late_night_price) || 0,
        // Leer oder ungültig → 30 Minuten (Standard des Servers)
        buffer: Number.isFinite(Number.parseInt(String(settings.late_booker_overlap_buffer_minutes), 10))
          ? Number.parseInt(String(settings.late_booker_overlap_buffer_minutes), 10)
          : 30,
      };
    } catch {
      rules.value = null;
    }
    return rules.value;
  };

  return { rules, load };
};
