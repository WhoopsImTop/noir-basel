import type { Appointment, PauseTime } from "~/types/booking";

export type CalendarEntry = Appointment | PauseTime;

export const EMPLOYEE_LANE_COLORS = [
  "#8f6c3f",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#ef4444",
];

export const parseTimeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

export const formatMinutes = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

export const employeeLaneColor = (employeeId?: number | null): string => {
  if (!employeeId) return "#737373";
  return EMPLOYEE_LANE_COLORS[employeeId % EMPLOYEE_LANE_COLORS.length]!;
};

export const employeeLaneLabel = (
  employee?: Appointment["employee"],
  employeeId?: number | null,
): string =>
  employee?.display_name || employee?.staff_name || employee?.name || `Barber #${employeeId ?? "?"}`;

export const isPauseEntry = (entry: CalendarEntry): entry is PauseTime => entry.type === "pause";

export const appointmentDuration = (appointment: Appointment): number => {
  if (appointment.edited_duration) return appointment.edited_duration;
  return (appointment.services || []).reduce((total, service) => total + (service.step || 0), 0) || 30;
};

export const entryStartMinutes = (entry: CalendarEntry): number =>
  isPauseEntry(entry) ? parseTimeToMinutes(entry.start_time) : parseTimeToMinutes(entry.time);

export const entryEndMinutes = (entry: CalendarEntry): number =>
  isPauseEntry(entry)
    ? parseTimeToMinutes(entry.end_time)
    : entryStartMinutes(entry) + appointmentDuration(entry);

export const entryStartLabel = (entry: CalendarEntry): string =>
  formatMinutes(entryStartMinutes(entry));

export const entryEndLabel = (entry: CalendarEntry): string => formatMinutes(entryEndMinutes(entry));

/** Pausen ohne Mitarbeiter landen in einer eigenen Spur, damit sie nicht verschwinden. */
export const entryLaneId = (entry: CalendarEntry): string => {
  if (isPauseEntry(entry)) {
    return entry.user_id ? String(entry.user_id) : "pause-general";
  }
  return String(entry.employee?.id ?? entry.employee_id ?? "unknown");
};

export const isEntryInPast = (entry: CalendarEntry, todayIso: string): boolean => {
  const dateInPast = new Date(entry.date) < new Date(todayIso);
  const endedToday = new Date(`${entry.date}T${entryEndLabel(entry)}`) < new Date();
  return dateInPast || endedToday;
};

export const sortEntriesByStart = (entries: CalendarEntry[]): CalendarEntry[] =>
  [...entries].sort((a, b) => entryStartMinutes(a) - entryStartMinutes(b));

export const entryKey = (entry: CalendarEntry): string =>
  isPauseEntry(entry) ? `pause-${entry.id}-${entry.instance ?? 0}` : `appointment-${entry.id}`;

export const entryDetailPath = (entry: CalendarEntry): string =>
  isPauseEntry(entry) ? `/admin/pause-times/${entry.id}` : `/admin/bookees/${entry.id}`;

/** Lokales ISO-Datum (YYYY-MM-DD) ohne UTC-Verschiebung. */
export const toIsoDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

export const shiftIsoDate = (iso: string, days: number): string => {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};
