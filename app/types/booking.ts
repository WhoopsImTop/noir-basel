export interface StaffEmployee {
  id: number;
  name: string;
  display_name?: string | null;
  staff_name?: string;
  photo_url?: string | null;
  email?: string;
  role?: string;
  is_active?: boolean;
  can_edit_appointments?: boolean;
  can_cancel_appointments?: boolean;
  services?: Service[];
  business_hours?: EmployeeBusinessHour[];
  /** Nur in Verfügbarkeits-Antworten: Gesamtpreis der gewählten Leistungen bei diesem Mitarbeiter. */
  price_total?: number;
  has_employee_price?: boolean;
}

export interface EmployeeBusinessHour {
  id?: number;
  user_id?: number;
  day: string;
  from?: string | null;
  to?: string | null;
  off_day?: boolean | number;
}

/**
 * Ein Tag im Kalender eines Mitarbeiters. `source`: weekly (laut Wochenplan),
 * work_day (Sonderarbeitstag), holiday (Urlaub), off (laut Wochenplan frei), closed (Salon zu).
 */
export interface EmployeeScheduleDay {
  date: string;
  working: boolean;
  source: "weekly" | "work_day" | "holiday" | "off" | "closed";
  from: string | null;
  to: string | null;
  default_from: string;
  default_to: string;
  pending_holiday: boolean;
  appointments: number;
}

/** Termin, der von einer Änderung (Freimachen, Pause, kürzere Zeiten) betroffen wäre. */
export interface AppointmentConflict {
  id: number;
  date: string;
  time: string;
  end_time: string;
  customer_name?: string | null;
  employee_id?: number | null;
  employee_name?: string | null;
  services?: string;
}

export interface ServiceCategory {
  id: number;
  name: string;
  sort_order: number;
}

export interface ServiceSegment {
  id?: number;
  position: number;
  duration_minutes: number;
  is_gap: boolean;
  label?: string | null;
}

/** Eine Phase eines Termins, wie sie beim Buchen/Bearbeiten an das Backend gesendet wird. */
export interface AppointmentSegmentInput {
  duration_minutes: number;
  is_gap: boolean;
  label?: string | null;
  /** Zugewiesener Mitarbeiter dieser Phase; leer = Hauptmitarbeiter des Termins. */
  employee_id?: number | null;
}

/** Phasenplan eines Termins inkl. Uhrzeiten, wie ihn das Backend für die Anzeige liefert. */
export interface AppointmentSegmentPlanEntry extends AppointmentSegmentInput {
  position: number;
  effective_employee_id?: number | null;
  employee_name?: string | null;
  start: string;
  end: string;
}

export interface AppointmentActiveWindow {
  start: string;
  end: string;
  employee_id?: number | null;
  employee?: StaffEmployee | null;
}

export interface Service {
  id: number;
  name: string;
  description: string;
  price: number;
  step: number | null;
  category_id?: number | null;
  category?: ServiceCategory | null;
  /** Online-Buchung mit dieser Leistung verlangt immer eine Anzahlung (Stripe). */
  requires_deposit?: boolean;
  old_price?: number | null;
  price_adjustments_since?: string | null;
  employees?: StaffEmployee[];
  segments?: ServiceSegment[];
  /** Present only when nested under a StaffEmployee.services entry. */
  base_price?: number;
  employee_price?: number | null;
  employee_price_valid_from?: string | null;
  employee_price_valid_until?: string | null;
  employee_price_active?: boolean;
  /** Listenpreis inkl. heute aktiver Preisanpassung (Mitarbeiter-Detail). */
  list_price?: number;
  /** Preisspanne über alle Mitarbeiter (öffentliche Leistungsliste). */
  min_price?: number;
  max_price?: number;
  has_employee_prices?: boolean;
  /** Aktive Mitarbeiter, die die Leistung anbieten (öffentliche Leistungsliste). */
  employee_ids?: number[];
  /** Zusatzleistungen, die bei der Buchung vorgeschlagen werden (Upselling), in Reihenfolge. */
  addon_ids?: number[];
}

export interface AvailabilityDay {
  date: string;
  day?: string;
  times: string[];
}

export interface AvailabilityResponse {
  dates: AvailabilityDay[];
  cart?: Array<{ name: string; price: number; step: number }>;
  employees?: StaffEmployee[];
  suggested_employee_id?: number | null;
  employee_id?: number | null;
  message?: string;
}

export interface CheckoutItem {
  id?: number | null;
  /** service = Leistung, time_fee = Early Bird / Late Booker / Late Night, discount = Gutschein */
  type?: "service" | "time_fee" | "discount";
  fee?: "early_bird" | "late_booker" | "late_night";
  name: string;
  price: number;
  old_price?: number | null;
  price_adjustments_since?: string | null;
  employee_price?: boolean;
  step?: number | null;
}

export interface AppointmentPricing {
  items: CheckoutItem[];
  subtotal: number;
  discount: number;
  total: number;
  time_fee: { key: "early_bird" | "late_booker" | "late_night"; label: string; price: number } | null;
  is_paid: boolean;
}

export interface CheckoutResponse {
  items: CheckoutItem[];
  subtotal?: number;
  discount?: number;
  total?: number;
  voucher?: { code: string; name: string } | null;
  /** Anzahlung, die bei der Buchung online fällig wird; null = keine. */
  deposit?: CheckoutDeposit | null;
}

export interface CheckoutDeposit {
  amount: number;
  /** Kostenlose Stornierung (mit Rückerstattung) bis so viele Stunden vor dem Termin */
  refund_hours: number;
  /** So lange bleibt der Termin während der Zahlung reserviert */
  hold_minutes: number;
}

/** pending: reserviert, Zahlung offen · paid · refunded · refund_failed · expired: nicht bezahlt, freigegeben */
export type DepositStatus = "pending" | "paid" | "refunded" | "refund_failed" | "expired";

/** Antwort der Buchung, wenn eine Anzahlung nötig ist: weiter zu Stripe. */
export interface BookingDeposit {
  amount: number;
  checkout_url: string;
  token: string;
  expires_at: string | null;
}

/** Zahlungsseite nach der Rückkehr von Stripe. */
export interface DepositState {
  status: DepositStatus;
  amount: number;
  total: number;
  expires_at: string | null;
  appointment: {
    id: number;
    date: string;
    time: string;
    cancelled: boolean;
    services: string[];
    minutes: number;
    employee: { id: number; staff_name: string; photo_url?: string | null } | null;
  };
}

/** Stornoseite: Was passiert mit der Anzahlung bei einer Stornierung jetzt? */
export interface DepositCancellationInfo {
  amount: number;
  refundable: boolean;
  refund_deadline: string;
}

export interface DepositSettings {
  enabled: boolean;
  /** Ab diesem Gesamtbetrag (CHF); null = keine Betragsgrenze */
  min_total: number | null;
  type: "percent" | "fixed";
  value: number;
  refund_hours: number;
}

export interface DepositSettingsResponse extends DepositSettings {
  stripe_configured: boolean;
  webhook_configured: boolean;
  test_mode: boolean;
  hold_minutes: number;
}

export interface DepositEntry {
  id: number;
  date: string;
  time: string;
  customer_name: string | null;
  employee_name: string | null;
  amount: number;
  deposit_amount: number;
  deposit_status: DepositStatus;
  deposit_paid_at: string | null;
  deposit_refunded_at: string | null;
  cancelled: boolean;
}

export interface Voucher {
  id: number;
  code: string;
  name: string;
  type: "percent" | "fixed";
  value: number;
  min_cart_total?: number | null;
  max_discount?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  max_redemptions_total?: number | null;
  max_redemptions_per_customer?: number | null;
  service_ids?: number[] | null;
  is_active: boolean;
  redemptions_count?: number;
}

export interface VoucherValidationResult {
  valid: boolean;
  code: string;
  voucher_name: string;
  items: CheckoutItem[];
  subtotal: number;
  discount: number;
  total: number;
  discount_label: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface CustomerDetails {
  phone?: string | null;
  birthday?: string | null;
  instagram?: string | null;
  notes?: string | null;
}

export interface Customer {
  id?: number;
  name: string;
  email: string;
  phone?: string;
  created_at?: string;
  comment?: string | null;
  birthday?: string | null;
  instagram?: string | null;
  customer_details?: CustomerDetails | null;
  appointments_count?: number;
  completed_appointments_count?: number;
  total_appointments?: number;
  total_spent?: number;
  is_blocked?: boolean;
  isBlocked?: boolean;
}

export interface Appointment {
  id: number;
  date: string;
  time: string;
  name?: string;
  email?: string;
  phone?: string;
  notes?: string | null;
  instagram?: string | null;
  birthday?: string | null;
  edited_duration?: number | null;
  amount?: number | null;
  isPayed?: boolean;
  cancelled?: boolean;
  cancelled_at?: string;
  /** Anzahlung über Stripe (nur Online-Buchungen, wenn verlangt) */
  deposit_amount?: number | null;
  deposit_status?: DepositStatus | null;
  deposit_paid_at?: string | null;
  deposit_refunded_at?: string | null;
  /** Nur direkt nach der Buchung: weiter zur Zahlung */
  deposit?: BookingDeposit | null;
  /** Detailansicht: bei der Online-Buchung angegebene Nummer, falls abweichend von den Kundendaten. */
  booking_phone?: string | null;
  employee_id?: number | null;
  employee?: StaffEmployee | null;
  services?: Service[];
  customer?: Customer | null;
  type?: string;
  loading?: boolean;
  /** Nur gesetzt, wenn der Termin mehrere Phasen/Lücken hat oder individuell geplant wurde. */
  active_windows?: AppointmentActiveWindow[];
  /** Nur in der Detailansicht (show). */
  has_custom_segments?: boolean;
  segment_plan?: AppointmentSegmentPlanEntry[];
  /** Nur in der Detailansicht (show): vollständige Preisaufschlüsselung. */
  pricing?: AppointmentPricing;
  discount_amount?: number | null;
  /** Client-seitig beim Aufsplitten in Kalender-Blöcke ergänzt, siehe expandAppointmentSegments(). */
  _segment?: { index: number; count: number; end: string; isLast: boolean };
}

export interface PauseTime {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  duration?: number | null;
  name?: string | null;
  customer_id?: number | null;
  user_id?: number | null;
  recurring_type?: string | null;
  recurring_day?: number | null;
  recurring_end_date?: string | null;
  type?: string;
  instance?: number;
  created_at?: string | null;
  /** Nur in der Detailansicht: wer die Pause angelegt hat (null bei alten Pausen). */
  created_by_name?: string | null;
}

export interface BusinessHour {
  id?: number;
  day: number | string;
  from: string;
  to: string;
  off_day: number | boolean;
}

export interface Holiday {
  id: number;
  date?: string;
  from_date?: string;
  to_date?: string;
  user_id?: number | null;
  status?: "pending" | "approved" | "rejected" | string;
  note?: string | null;
  /** Gesetzt bei Betriebsferien: alle Tage aller Mitarbeiter, die zusammen angelegt wurden. */
  closure_group?: string | null;
  user?: StaffEmployee | null;
  conflicting_appointments?: Appointment[];
}

export interface AppointmentCreatePayload {
  service_ids: Array<number | string>;
  date: string;
  time: string;
  phone: string;
  email: string;
  name: string;
  instagram?: string;
  birthday?: string;
  notes?: string;
  /** Häkchen "Newsletter erhalten" */
  newsletter_opt_in?: boolean;
  voucher_code?: string;
  locale?: string;
  employee_id?: number;
}

export interface RescheduleService {
  id: number;
  name: string;
  price: number;
  step: number;
}

export interface ReschedulePreview {
  id: number;
  date: string;
  time: string;
  employee_id?: number | null;
  services: RescheduleService[];
  customer?: {
    name: string;
    email: string;
  };
}

export interface ReschedulePreviewResponse {
  appointment: ReschedulePreview;
  available_times: Record<string, string[]>;
  employees?: StaffEmployee[];
  employee_id?: number | null;
  suggested_employee_id?: number | null;
}

export interface RescheduleSubmitResponse {
  message: string;
  appointment: {
    id: number;
    date: string;
    time: string;
    old_date: string;
    old_time: string;
  };
}

export interface RevenueEntry {
  id?: number;
  date?: string;
  amount?: number;
  service_id?: number;
  service_name?: string;
  service?: string;
  name?: string;
}

export interface NewsletterCounts {
  total: number;
  sent: number;
  failed: number;
  pending: number;
}

export interface NewsletterSummary {
  id: number;
  subject: string;
  /** scheduled: geplant · sending: wird verschickt · completed: alle Empfänger abgearbeitet */
  status: "scheduled" | "sending" | "completed";
  scheduled_at: string | null;
  created_at: string | null;
  finished_at: string | null;
  created_by_name: string | null;
  counts: NewsletterCounts;
  /** all: alle Kund:innen mit Einwilligung · selected: nur ausgewählte */
  audience?: NewsletterAudience;
  /** Anzahl ausgewählter Kund:innen (nur bei `selected`) */
  audience_size?: number | null;
}

export type NewsletterAudience = "all" | "selected";

/** Kund:in, die für eine Auswahl infrage kommt (hat eingewilligt, nicht abgemeldet). */
export interface NewsletterAudienceCustomer {
  id: number;
  name: string | null;
  email: string;
}

/** Block im Newsletter-Baukasten (auch für automatische Mails). */
export type MailBlock =
  | { id?: string; type: "heading"; text: string }
  | { id?: string; type: "text"; text: string }
  | { id?: string; type: "image"; url: string; alt?: string; link?: string | null }
  | { id?: string; type: "button"; label: string; url: string }
  | { id?: string; type: "divider" };

export type MailBlockType = MailBlock["type"];

export interface NewsletterDetail extends NewsletterSummary {
  body: string | null;
  blocks: MailBlock[];
  cta_label: string | null;
  cta_url: string | null;
  /** Ausgewählte Kund:innen (nur bei `audience: "selected"`) */
  audience_user_ids?: number[] | null;
  failed_recipients: { id: number; name: string | null; email: string; error: string | null }[];
}

export interface NewsletterPayload {
  subject: string;
  body?: string;
  blocks?: MailBlock[];
  cta_label?: string | null;
  cta_url?: string | null;
  /** ISO-Zeitpunkt mit Zeitzone; leer = sofort senden */
  scheduled_at?: string | null;
  audience?: NewsletterAudience;
  /** Pflicht bei `audience: "selected"` */
  user_ids?: number[];
}

export type AutomationType = "inactive" | "birthday";

export interface AutomationStats {
  sent: number;
  failed: number;
  pending: number;
  sent_30d: number;
}

export interface AutomationSummary {
  id: number;
  name: string;
  type: AutomationType;
  enabled: boolean;
  days: number | null;
  max_days: number | null;
  subject: string;
  last_run_at: string | null;
  stats: AutomationStats;
}

export interface AutomationDetail extends AutomationSummary {
  blocks: MailBlock[];
  matching_count: number;
  matching_sample: string[];
  recent_sends: {
    id: number;
    name: string | null;
    email: string;
    status: "pending" | "sent" | "failed";
    error: string | null;
    sent_at: string | null;
    created_at: string | null;
  }[];
}

export interface AutomationPayload {
  name: string;
  type: AutomationType;
  enabled: boolean;
  days?: number | null;
  max_days?: number | null;
  subject: string;
  blocks: MailBlock[];
}

export interface HolidayConflict {
  id: number;
  date: string;
  time: string;
  customer_name: string | null;
  employee_id: number;
  employee_name: string | null;
  services: string;
  company_closure: boolean;
}

export interface ActivityEntry {
  id: number;
  action: "created" | "updated" | "cancelled" | "deleted" | "paid" | string;
  created_at: string | null;
  actor_name: string | null;
  changes: Record<string, { old?: unknown; new?: unknown; masked?: boolean }> | null;
}
