import type {
  ActivityEntry,
  Appointment,
  HolidayConflict,
  AutomationDetail,
  AutomationPayload,
  AutomationSummary,
  AutomationType,
  MailBlock,
  NewsletterAudienceCustomer,
  DepositCancellationInfo,
  DepositEntry,
  DepositSettings,
  DepositSettingsResponse,
  DepositState,
  DepositStatus,
  NewsletterDetail,
  NewsletterPayload,
  NewsletterSummary,
  AppointmentCreatePayload,
  AppointmentSegmentInput,
  AvailabilityDay,
  AvailabilityResponse,
  ReschedulePreviewResponse,
  RescheduleSubmitResponse,
  BusinessHour,
  CheckoutItem,
  CheckoutResponse,
  Customer,
  PaginatedResponse,
  Voucher,
  VoucherValidationResult,
  Holiday,
  PauseTime,
  RevenueEntry,
  Service,
  ServiceCategory,
  StaffEmployee,
  EmployeeBusinessHour,
  EmployeeScheduleDay,
  AppointmentConflict,
} from "~/types/booking";
import { apiRequest, toCsv } from "~/utils/api";

interface SettingsResponse {
  [key: string]: string | number | null;
}

export interface CalendarFeed {
  url: string;
  webcal_url: string;
  /** "all" bei Admin-Konten — deren Feed enthält den kompletten Salonkalender. */
  scope: "all" | "own";
  employee?: { id: number; name: string; email?: string | null };
  message?: string;
}

export interface PriceAdjustment {
  id: number;
  start_date: string;
  end_date: string;
  price: number;
  services_id?: number;
  service_id?: number;
}

export interface PopularService {
  id: number;
  name: string;
  bookings_count: number;
}

export interface RevenueReport {
  weekly_revenue?: Record<string, number>;
  total_bookings?: number;
  total_possible_bookings?: number;
  popular_services?: PopularService[];
  gross?: number;
  tax?: number;
  revenue_until_today?: number;
  new_customers_last_month?: number;
  new_customers_this_month?: number;
  customer_growth_rate?: number;
  employee_id?: number | null;
  net?: number;
  cashed?: number;
  open?: number;
  average_ticket?: number;
  previous_month_gross?: number;
  previous_month_change?: number | null;
  last_year_gross?: number;
  last_year_change?: number | null;
  utilization?: number | null;
  cancellations?: number;
  late_cancellations?: number;
  cancellation_rate?: number;
  unique_customers?: number;
  returning_customer_rate?: number;
  revenue_by_service?: Array<{ id: number; name: string; bookings: number; revenue: number }>;
  revenue_by_employee?: Array<{ id: number | null; name: string; bookings: number; revenue: number; utilization: number | null }>;
  [key: string]: unknown;
}

export interface HolidayCreateResponse {
  holidays?: Holiday[];
  conflicting_appointments?: Appointment[];
}

export interface ScheduleChangePayload {
  dates: string[];
  action: "work" | "off";
  from?: string;
  to?: string;
  note?: string;
  cancel_appointment_ids?: number[];
}

export const useBookingApi = () => {
  const getServices = (auth = false) => apiRequest<Service[]>("/service", { auth });
  const getTopSellerServices = (limit = 4) =>
    apiRequest<Service[]>(`/service/topsellers?limit=${limit}`);
  const getService = (id: number | string) => apiRequest<Service>(`/service/${id}`, { auth: true });
  const createService = (payload: Partial<Service>) =>
    apiRequest<Service>("/service", { method: "POST", body: payload, auth: true });
  const updateService = (id: number | string, payload: Partial<Service>) =>
    apiRequest<Service>(`/service/${id}`, { method: "PATCH", body: payload, auth: true });
  const deleteService = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string }>(`/service/${id}`, { method: "DELETE", auth: true });

  const getSettings = (keys: string[], auth = false) =>
    apiRequest<SettingsResponse>(`/v2/settings?keys=${encodeURIComponent(keys.join(","))}`, { auth });

  const updateSetting = (key: string, value: string | number) =>
    apiRequest<SettingsResponse>("/v2/settings", {
      method: "POST",
      body: { key, value },
      auth: true,
    });

  const getPriceAdjustments = (serviceId: number | string) =>
    apiRequest<PriceAdjustment | PriceAdjustment[]>(`/price-adjustments/${serviceId}`, { auth: true });

  const createPriceAdjustment = (payload: Record<string, unknown>) =>
    apiRequest<PriceAdjustment>("/price-adjustments", { method: "POST", body: payload, auth: true });

  const deletePriceAdjustment = (id: number | string) =>
    apiRequest<void>(`/price-adjustments/${id}`, { method: "DELETE", auth: true });

  const getAvailability = (serviceIds: number[], week: number, employeeId?: number | null) => {
    const params = new URLSearchParams({
      service_id: toCsv(serviceIds),
      week: String(week),
    });
    if (employeeId) params.set("employee_id", String(employeeId));
    return apiRequest<AvailabilityResponse>(`/v2/appointments?${params.toString()}`);
  };

  const getPublicEmployees = (serviceIds: number[]) =>
    apiRequest<{ employees: StaffEmployee[]; suggested_employee_id?: number | null }>(
      `/employees?service_id=${encodeURIComponent(toCsv(serviceIds))}`,
    );

  const getTeamEmployees = () =>
    apiRequest<{ employees: StaffEmployee[] }>("/employees/team");

  const getEmployees = () => apiRequest<StaffEmployee[]>("/employees/list", { auth: true });
  const getEmployee = (id: number | string) => apiRequest<StaffEmployee>(`/employees/${id}`, { auth: true });
  const createEmployee = (payload: Record<string, unknown>) =>
    apiRequest<StaffEmployee>("/employees", { method: "POST", body: payload, auth: true });
  const updateEmployee = (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<StaffEmployee>(`/employees/${id}`, { method: "PATCH", body: payload, auth: true });
  const deactivateEmployee = (id: number | string) =>
    apiRequest<{ message?: string; employee?: StaffEmployee }>(`/employees/${id}`, { method: "DELETE", auth: true });
  const uploadEmployeePhoto = (id: number | string, file: File) => {
    const body = new FormData();
    body.append("photo", file);
    return apiRequest<StaffEmployee>(`/employees/${id}/photo`, {
      method: "POST",
      body,
      auth: true,
    });
  };
  const deleteEmployeePhoto = (id: number | string) =>
    apiRequest<StaffEmployee>(`/employees/${id}/photo`, { method: "DELETE", auth: true });
  const syncEmployeeServices = (id: number | string, serviceIds: number[]) =>
    apiRequest<StaffEmployee>(`/employees/${id}/services`, {
      method: "PUT",
      body: { service_ids: serviceIds },
      auth: true,
    });
  /** Zusatzleistungen (Upselling) einer Leistung; Reihenfolge = Reihenfolge im Vorschlag. */
  const syncServiceAddons = (id: number | string, addonIds: number[]) =>
    apiRequest<{ addon_ids: number[] }>(`/service/${id}/addons`, {
      method: "PUT",
      body: { addon_ids: addonIds },
      auth: true,
    });
  const syncServiceEmployees = (id: number | string, employeeIds: number[]) =>
    apiRequest<Service>(`/service/${id}/employees`, {
      method: "PUT",
      body: { employee_ids: employeeIds },
      auth: true,
    });

  const getEmployeeBusinessHours = (employeeId: number | string) =>
    apiRequest<EmployeeBusinessHour[]>(`/employees/${employeeId}/business-hours`, { auth: true });
  const syncEmployeeBusinessHours = (employeeId: number | string, hours: EmployeeBusinessHour[]) =>
    apiRequest<EmployeeBusinessHour[]>(`/employees/${employeeId}/business-hours`, {
      method: "PUT",
      body: { hours },
      auth: true,
    });

  const getEmployeeSchedule = (employeeId: number | string, from: string, to: string) =>
    apiRequest<{ days: EmployeeScheduleDay[] }>(
      `/employees/${employeeId}/schedule?from=${from}&to=${to}`,
      { auth: true },
    );
  const getEmployeeScheduleConflicts = (employeeId: number | string, payload: ScheduleChangePayload) =>
    apiRequest<{ conflicts: AppointmentConflict[] }>(`/employees/${employeeId}/schedule/conflicts`, {
      method: "POST",
      body: payload,
      auth: true,
    });
  const updateEmployeeSchedule = (employeeId: number | string, payload: ScheduleChangePayload) =>
    apiRequest<{ message?: string; cancelled: number; days: EmployeeScheduleDay[] }>(
      `/employees/${employeeId}/schedule`,
      { method: "POST", body: payload, auth: true },
    );

  const getCheckout = (
    serviceIds: number[],
    date: string,
    time: string,
    options?: { voucherCode?: string; email?: string; employeeId?: number | null },
  ) => {
    const params = new URLSearchParams({
      service_id: toCsv(serviceIds),
      date,
      time,
    });
    if (options?.voucherCode) {
      params.set("voucher_code", options.voucherCode);
    }
    if (options?.email) {
      params.set("email", options.email);
    }
    if (options?.employeeId) {
      params.set("employee_id", String(options.employeeId));
    }
    return apiRequest<CheckoutResponse>(`/v2/checkout?${params.toString()}`);
  };

  const getVouchers = () => apiRequest<Voucher[]>("/v2/vouchers", { auth: true });
  const getVoucher = (id: number | string) => apiRequest<Voucher>(`/v2/vouchers/${id}`, { auth: true });
  const createVoucher = (payload: Partial<Voucher>) =>
    apiRequest<Voucher>("/v2/vouchers", { method: "POST", body: payload, auth: true });
  const updateVoucher = (id: number | string, payload: Partial<Voucher>) =>
    apiRequest<Voucher>(`/v2/vouchers/${id}`, { method: "PATCH", body: payload, auth: true });
  const deleteVoucher = (id: number | string) =>
    apiRequest<{ message?: string }>(`/v2/vouchers/${id}`, { method: "DELETE", auth: true });
  const getNewsletters = () => apiRequest<NewsletterSummary[]>("/v2/newsletters", { auth: true });
  const getNewsletter = (id: number | string) =>
    apiRequest<NewsletterDetail>(`/v2/newsletters/${id}`, { auth: true });
  /** Anzahl Kund:innen, die einen neuen Newsletter erhalten würden. */
  const getNewsletterAudience = () => apiRequest<{ count: number }>("/v2/newsletters/audience", { auth: true });
  /** Kund:innen, die für den Empfängerkreis "ausgewählte" zur Wahl stehen. */
  const getNewsletterAudienceCustomers = () =>
    apiRequest<NewsletterAudienceCustomer[]>("/v2/newsletters/audience/customers", { auth: true });
  const createNewsletter = (payload: NewsletterPayload) =>
    apiRequest<NewsletterSummary>("/v2/newsletters", { method: "POST", body: payload, auth: true });
  const sendNewsletterTest = (payload: NewsletterPayload & { email?: string }) =>
    apiRequest<{ message: string; email: string }>("/v2/newsletters/test", { method: "POST", body: payload, auth: true });
  /** Geplanten Newsletter absagen (nur solange er noch nicht gestartet ist). */
  const cancelNewsletter = (id: number | string) =>
    apiRequest<{ message: string }>(`/v2/newsletters/${id}`, { method: "DELETE", auth: true });
  /** HTML-Vorschau des Baukastens (so, wie die Mail ankommt). */
  const previewNewsletter = (payload: { subject?: string; blocks: MailBlock[] }) =>
    apiRequest<{ html: string }>("/v2/newsletters/preview", { method: "POST", body: payload, auth: true });
  const uploadNewsletterImage = (file: File) => {
    const body = new FormData();
    body.append("image", file);
    return apiRequest<{ url: string }>("/v2/newsletters/images", { method: "POST", body, auth: true });
  };

  // Automatische Mails (Regeln)
  const getAutomations = () => apiRequest<AutomationSummary[]>("/v2/automations", { auth: true });
  const getAutomation = (id: number | string) =>
    apiRequest<AutomationDetail>(`/v2/automations/${id}`, { auth: true });
  const createAutomation = (payload: AutomationPayload) =>
    apiRequest<AutomationSummary>("/v2/automations", { method: "POST", body: payload, auth: true });
  const updateAutomation = (id: number | string, payload: AutomationPayload) =>
    apiRequest<AutomationSummary>(`/v2/automations/${id}`, { method: "PATCH", body: payload, auth: true });
  const deleteAutomation = (id: number | string) =>
    apiRequest<{ message: string }>(`/v2/automations/${id}`, { method: "DELETE", auth: true });
  const getAutomationAudience = (payload: { id?: number; type: AutomationType; days?: number | null; max_days?: number | null }) =>
    apiRequest<{ count: number; sample: string[] }>("/v2/automations/audience", { method: "POST", body: payload, auth: true });
  const sendAutomationTest = (payload: { subject: string; blocks: MailBlock[] }) =>
    apiRequest<{ message: string; email: string }>("/v2/automations/test", { method: "POST", body: payload, auth: true });

  const retryFailedNewsletter = (id: number | string) =>
    apiRequest<{ retried: number }>(`/v2/newsletters/${id}/retry-failed`, { method: "POST", auth: true });
  const validateVoucher = (payload: {
    code: string;
    email?: string;
    service_ids: number[];
    date: string;
    time: string;
    employee_id?: number | null;
  }) =>
    apiRequest<VoucherValidationResult>("/v2/vouchers/validate", {
      method: "POST",
      body: payload,
    });

  const createAppointment = async (payload: AppointmentCreatePayload) => {
    const response = await apiRequest<{ message?: string; appointment: Appointment } | Appointment>(
      "/v2/appointments",
      { method: "POST", body: payload },
    );
    if (response && typeof response === "object" && "appointment" in response && response.appointment) {
      return response.appointment;
    }
    return response as Appointment;
  };

  const cancelAppointmentByKey = (key: string) =>
    apiRequest<{ success?: boolean; message?: string }>(`/v2/appointments/cancel/${encodeURIComponent(key)}`);
  /** Stornoseite: wird eine bezahlte Anzahlung bei Stornierung jetzt erstattet? */
  const getCancellationInfo = (key: string) =>
    apiRequest<{ deposit: DepositCancellationInfo | null }>(`/v2/appointments/cancel/${encodeURIComponent(key)}/info`);

  // Anzahlung (Stripe): Zahlungsseite nach der Rückkehr von Stripe.
  const getDeposit = (token: string) => apiRequest<DepositState>(`/v2/deposits/${encodeURIComponent(token)}`);
  const resumeDeposit = (token: string) =>
    apiRequest<{ checkout_url: string }>(`/v2/deposits/${encodeURIComponent(token)}/resume`, { method: "POST" });
  const releaseDeposit = (token: string) =>
    apiRequest<DepositState>(`/v2/deposits/${encodeURIComponent(token)}/release`, { method: "POST" });

  // Anzahlung (Admin)
  const getDepositSettings = () => apiRequest<DepositSettingsResponse>("/v2/deposits/settings", { auth: true });
  const updateDepositSettings = (payload: DepositSettings) =>
    apiRequest<DepositSettingsResponse>("/v2/deposits/settings", { method: "PUT", body: payload, auth: true });
  const getDeposits = () => apiRequest<DepositEntry[]>("/v2/deposits", { auth: true });
  const refundDeposit = (appointmentId: number | string) =>
    apiRequest<{ message: string; deposit_status: DepositStatus; deposit_refunded_at: string | null }>(
      `/v2/appointments/${appointmentId}/deposit/refund`,
      { method: "POST", auth: true },
    );

  const getReschedulePreview = (key: string, week = 0, employeeId?: number | null) => {
    const params = new URLSearchParams({ week: String(week) });
    if (employeeId) params.set("employee_id", String(employeeId));
    return apiRequest<ReschedulePreviewResponse>(
      `/v2/appointments/reschedule/${encodeURIComponent(key)}?${params.toString()}`,
    );
  };

  const submitReschedule = (
    key: string,
    payload: { date: string; time: string; employee_id?: number },
  ) =>
    apiRequest<RescheduleSubmitResponse>(`/v2/appointments/reschedule/${encodeURIComponent(key)}`, {
      method: "POST",
      body: payload,
    });

  const login = (email: string, password: string) =>
    apiRequest<{
      access_token: string;
      token_type?: string;
      expires_in?: number;
      expires_at?: string;
      role?: string;
      user?: {
        id: number;
        name: string;
        email: string;
        role?: string;
        display_name?: string | null;
        can_edit_appointments?: boolean;
        can_cancel_appointments?: boolean;
      };
    }>("/login", {
      method: "POST",
      body: { email, password },
      skipAuthRefresh: true,
    });

  const logoutApi = () =>
    apiRequest<{ message?: string }>("/logout", {
      method: "POST",
      auth: true,
      skipAuthRefresh: true,
    });

  const refreshSession = () =>
    apiRequest<{
      access_token: string;
      expires_in?: number;
      expires_at?: string;
      role?: string;
      user?: { id: number; name: string; email: string; role?: string };
    }>("/refresh", {
      method: "POST",
      auth: true,
      skipAuthRefresh: true,
    });

  const getBookees = (
    start?: string,
    end?: string,
    options?: { scope?: "mine" | "all"; employee_id?: number },
  ) => {
    const query = new URLSearchParams();
    if (start) query.set("start", start);
    if (end) query.set("end", end);
    if (options?.scope) query.set("scope", options.scope);
    if (options?.employee_id) query.set("employee_id", String(options.employee_id));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiRequest<Appointment[]>(`/v2/bookees${suffix}`, { auth: true });
  };

  const getAppointment = (id: number | string) => apiRequest<Appointment>(`/v2/appointments/${id}`, { auth: true });

  const updateAppointment = (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<Appointment>(`/v2/appointments/${id}`, { method: "PATCH", body: payload, auth: true });

  const updateAppointmentCalendar = (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<Appointment>(`/appointments/${id}`, { method: "PATCH", body: payload, auth: true });

  const cancelAppointmentAdmin = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string }>("/v2/bookee-cancellation", {
      method: "POST",
      body: { id },
      auth: true,
    });

  const markAsPaid = (id: number | string, amount: number) =>
    apiRequest<{ success?: boolean; message?: string; amount?: number }>(`/v2/appointments/hasPayed/${id}`, {
      method: "POST",
      body: { amount },
      auth: true,
    });

  /** Nimmt «bezahlt» zurück; der Betrag wird serverseitig neu berechnet. */
  const markAsUnpaid = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string; amount?: number }>(`/v2/appointments/hasPayed/${id}`, {
      method: "POST",
      body: { paid: false },
      auth: true,
    });

  const createAdminAppointment = (payload: Record<string, unknown>) =>
    apiRequest<Appointment>("/v2/appointment-booking-admin", { method: "POST", body: payload, auth: true });

  const getAdminTimes = (
    serviceIds: number[],
    date: string,
    employeeId?: number | null,
    segments?: AppointmentSegmentInput[] | null,
  ) => {
    const params = new URLSearchParams({
      service_ids: toCsv(serviceIds),
      date,
    });
    if (employeeId) params.set("employee_id", String(employeeId));
    if (segments?.length) params.set("segments", JSON.stringify(segments));
    return apiRequest<{ times: string[]; employees?: StaffEmployee[]; employee_id?: number; suggested_employee_id?: number }>(
      `/v2/appointment-admin-times?${params.toString()}`,
      { auth: true },
    );
  };

  const getPauseTimes = (userId?: number | null, start?: string, end?: string) => {
    const query = new URLSearchParams();
    if (userId) query.set("user_id", String(userId));
    if (start) query.set("start", start);
    if (end) query.set("end", end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiRequest<PauseTime[]>(`/pause-times${suffix}`, { auth: true });
  };
  const getPauseTime = (id: number | string) => apiRequest<PauseTime>(`/pause-times/${id}`, { auth: true });
  const createPause = (payload: Record<string, unknown>) =>
    apiRequest<PauseTime>("/pause-times", { method: "POST", body: payload, auth: true });
  /** Termine, die in die geplante Pause fallen würden (gleiche Felder wie beim Anlegen). */
  const getPauseConflicts = (payload: Record<string, unknown>) =>
    apiRequest<{ conflicts: AppointmentConflict[] }>("/pause-times/conflicts", {
      method: "POST",
      body: payload,
      auth: true,
    });
  const updatePause = (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<PauseTime>(`/pause-times/${id}`, { method: "PATCH", body: payload, auth: true });
  const deletePause = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string }>(`/pause-times/${id}`, { method: "DELETE", auth: true });

  const getBusinessHours = (auth = true) => apiRequest<BusinessHour[]>("/business-hours", { auth });
  const saveBusinessHours = (payload: BusinessHour[]) =>
    apiRequest<BusinessHour[]>("/business-hours", { method: "POST", body: payload, auth: true });

  const getHolidays = (options?: { status?: string; user_id?: number; start?: string; end?: string }) => {
    const query = new URLSearchParams();
    if (options?.status) query.set("status", options.status);
    if (options?.user_id) query.set("user_id", String(options.user_id));
    if (options?.start) query.set("start", options.start);
    if (options?.end) query.set("end", options.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiRequest<Holiday[]>(`/holidays${suffix}`, { auth: true });
  };
  const createHoliday = (
    from_date: string,
    to_date: string,
    options?: { user_id?: number; note?: string; all_employees?: boolean },
  ) =>
    apiRequest<HolidayCreateResponse>("/holidays", {
      method: "POST",
      body: {
        from_date,
        to_date,
        ...(options?.user_id ? { user_id: options.user_id } : {}),
        ...(options?.note ? { note: options.note } : {}),
        ...(options?.all_employees ? { all_employees: true } : {}),
      },
      auth: true,
    });
  /** Nicht stornierte Termine, die im genehmigten Urlaub liegen. */
  const getHolidayConflicts = () => apiRequest<HolidayConflict[]>("/v2/holiday-conflicts", { auth: true });
  const getAppointmentHistory = (id: number | string) =>
    apiRequest<ActivityEntry[]>(`/v2/appointments/${id}/history`, { auth: true });
  const getCustomerHistory = (id: number | string) =>
    apiRequest<ActivityEntry[]>(`/v2/customers/${id}/history`, { auth: true });
  const deleteHoliday = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string }>(`/holidays/${id}`, { method: "DELETE", auth: true });
  const approveHoliday = (id: number | string) =>
    apiRequest<{ message?: string; holiday?: Holiday }>(`/holidays/${id}/approve`, { method: "POST", auth: true });
  const rejectHoliday = (id: number | string) =>
    apiRequest<{ message?: string; holiday?: Holiday }>(`/holidays/${id}/reject`, { method: "POST", auth: true });

  const buildCustomerQuery = (options?: {
    lite?: boolean;
    page?: number;
    per_page?: number;
    q?: string;
  }) => {
    const params = new URLSearchParams();
    if (options?.lite) params.set("lite", "1");
    if (options?.page) params.set("page", String(options.page));
    if (options?.per_page) params.set("per_page", String(options.per_page));
    if (options?.q) params.set("q", options.q);
    const query = params.toString();
    return query ? `?${query}` : "";
  };

  const getCustomers = (options?: { lite?: boolean; page?: number; per_page?: number }) => {
    const query = buildCustomerQuery(options);
    return apiRequest<PaginatedResponse<Customer>>(`/v2/customers${query}`, { auth: true });
  };

  const searchCustomers = (options: {
    q: string;
    lite?: boolean;
    page?: number;
    per_page?: number;
  }) => {
    const query = buildCustomerQuery(options);
    return apiRequest<PaginatedResponse<Customer>>(`/v2/customers/search${query}`, { auth: true });
  };

  const getServiceCategories = () => apiRequest<ServiceCategory[]>("/service-categories");
  const createServiceCategory = (payload: Partial<ServiceCategory>) =>
    apiRequest<ServiceCategory>("/service-categories", { method: "POST", body: payload, auth: true });
  const updateServiceCategory = (id: number | string, payload: Partial<ServiceCategory>) =>
    apiRequest<ServiceCategory>(`/service-categories/${id}`, { method: "PATCH", body: payload, auth: true });
  const deleteServiceCategory = (id: number | string) =>
    apiRequest<{ message?: string }>(`/service-categories/${id}`, { method: "DELETE", auth: true });
  const createCustomer = (payload: Partial<Customer>) =>
    apiRequest<Customer>("/v2/customers", { method: "POST", body: payload, auth: true });
  const getCustomer = (id: number | string) => apiRequest<Customer>(`/v2/customers/${id}`, { auth: true });
  const updateCustomer = (id: number | string, payload: Partial<Customer>) =>
    apiRequest<Customer>(`/v2/customers/${id}`, { method: "PATCH", body: payload, auth: true });
  const deleteCustomer = (id: number | string) =>
    apiRequest<{ success?: boolean; message?: string }>(`/v2/customers/${id}`, { method: "DELETE", auth: true });

  const blockCustomer = (id: number | string) =>
    apiRequest<Customer>(`/v2/customer/${id}/blockCustomer`, { method: "PATCH", auth: true });

  const unblockCustomer = (id: number | string) =>
    apiRequest<Customer>(`/v2/customer/${id}/unblockCustomer`, { method: "PATCH", auth: true });

  const getRevenue = (month: number) => apiRequest<RevenueEntry[]>(`/revenue?month=${month}`, { auth: true });

  const getRevenueReport = (
    month: number,
    options?: { employee_id?: number | null; year?: number; period?: "month" | "year" },
  ) => {
    const params = new URLSearchParams({ month: String(month) });
    if (options?.period) {
      params.set("period", options.period);
    }
    if (options?.year) {
      params.set("year", String(options.year));
    }
    if (options?.employee_id != null) {
      params.set("employee_id", String(options.employee_id));
    }
    return apiRequest<RevenueReport>(`/revenue?${params.toString()}`, { auth: true });
  };

  const getPushVapidPublicKey = () =>
    apiRequest<{ public_key: string }>("/v2/push/vapid-public-key", { auth: true });

  const subscribePush = (payload: {
    endpoint: string;
    public_key: string;
    auth_token: string;
    content_encoding?: string;
  }) =>
    apiRequest<{ message?: string }>("/v2/push/subscribe", {
      method: "POST",
      body: payload,
      auth: true,
    });

  const unsubscribePush = (payload: { endpoint: string }) =>
    apiRequest<{ message?: string }>("/v2/push/unsubscribe", {
      method: "POST",
      body: payload,
      auth: true,
    });

  const getCalendarFeed = () =>
    apiRequest<CalendarFeed>("/me/calendar-feed", { auth: true });

  const rotateCalendarFeed = () =>
    apiRequest<CalendarFeed>("/me/calendar-feed/rotate", { method: "POST", auth: true });

  const getEmployeeCalendarFeed = (id: number | string) =>
    apiRequest<CalendarFeed>(`/employees/${id}/calendar-feed`, { auth: true });

  const rotateEmployeeCalendarFeed = (id: number | string) =>
    apiRequest<CalendarFeed>(`/employees/${id}/calendar-feed/rotate`, {
      method: "POST",
      auth: true,
    });

  return {
    getServices,
    getTopSellerServices,
    getService,
    createService,
    updateService,
    deleteService,
    getSettings,
    updateSetting,
    getPriceAdjustments,
    createPriceAdjustment,
    deletePriceAdjustment,
    getAvailability,
    getPublicEmployees,
    getTeamEmployees,
    getEmployees,
    getEmployee,
    createEmployee,
    updateEmployee,
    deactivateEmployee,
    uploadEmployeePhoto,
    deleteEmployeePhoto,
    syncEmployeeServices,
    syncServiceEmployees,
    syncServiceAddons,
    getEmployeeBusinessHours,
    syncEmployeeBusinessHours,
    getEmployeeSchedule,
    getEmployeeScheduleConflicts,
    updateEmployeeSchedule,
    getCheckout,
    createAppointment,
    cancelAppointmentByKey,
    getCancellationInfo,
    getDeposit,
    resumeDeposit,
    releaseDeposit,
    getDepositSettings,
    updateDepositSettings,
    getDeposits,
    refundDeposit,
    getReschedulePreview,
    submitReschedule,
    login,
    logoutApi,
    refreshSession,
    getBookees,
    getAppointment,
    updateAppointment,
    updateAppointmentCalendar,
    cancelAppointmentAdmin,
    markAsPaid,
    markAsUnpaid,
    createAdminAppointment,
    getAdminTimes,
    getPauseTimes,
    getPauseTime,
    createPause,
    updatePause,
    getPauseConflicts,
    deletePause,
    getBusinessHours,
    saveBusinessHours,
    getHolidays,
    createHoliday,
    deleteHoliday,
    approveHoliday,
    rejectHoliday,
    getHolidayConflicts,
    getAppointmentHistory,
    getCustomerHistory,
    getCustomers,
    searchCustomers,
    getServiceCategories,
    createServiceCategory,
    updateServiceCategory,
    deleteServiceCategory,
    createCustomer,
    getCustomer,
    updateCustomer,
    deleteCustomer,
    blockCustomer,
    unblockCustomer,
    getRevenue,
    getRevenueReport,
    getPushVapidPublicKey,
    subscribePush,
    unsubscribePush,
    getCalendarFeed,
    rotateCalendarFeed,
    getEmployeeCalendarFeed,
    rotateEmployeeCalendarFeed,
    getVouchers,
    getVoucher,
    createVoucher,
    updateVoucher,
    deleteVoucher,
    validateVoucher,
    getNewsletters,
    getNewsletter,
    getNewsletterAudience,
    getNewsletterAudienceCustomers,
    createNewsletter,
    sendNewsletterTest,
    retryFailedNewsletter,
    cancelNewsletter,
    previewNewsletter,
    uploadNewsletterImage,
    getAutomations,
    getAutomation,
    createAutomation,
    updateAutomation,
    deleteAutomation,
    getAutomationAudience,
    sendAutomationTest,
  };
};
