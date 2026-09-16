export const LOYAL_CUSTOMER_MIN_APPOINTMENTS = 5;
export const NEW_CUSTOMER_MAX_APPOINTMENTS = 1;

export function getCompletedAppointmentsCount(customer: {
  completed_appointments_count?: number;
  appointments_count?: number;
} | null | undefined): number {
  if (!customer) {
    return 0;
  }
  return customer.completed_appointments_count ?? customer.appointments_count ?? 0;
}

export function isLoyalCustomer(customer: {
  completed_appointments_count?: number;
  appointments_count?: number;
} | null | undefined): boolean {
  return getCompletedAppointmentsCount(customer) >= LOYAL_CUSTOMER_MIN_APPOINTMENTS;
}

/** Neukunde = höchstens ein nicht-stornierter Termin (erster Besuch). */
export function isNewCustomer(customer: {
  completed_appointments_count?: number;
  appointments_count?: number;
} | null | undefined): boolean {
  if (!customer) {
    return false;
  }
  return getCompletedAppointmentsCount(customer) <= NEW_CUSTOMER_MAX_APPOINTMENTS;
}
