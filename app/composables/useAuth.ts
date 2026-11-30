import {
  clearAuthStorage,
  persistAuthSession,
  ROLE_KEY,
  TOKEN_KEY,
  USER_KEY,
  type AuthSessionUser,
  type AuthTokenPayload,
  ensureFreshAccessToken,
  getStoredAccessToken,
} from "~/utils/authSession";

export type StaffRole = "admin" | "employee" | "customer" | string;
type AuthUser = AuthSessionUser;

const readRole = (): StaffRole | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ROLE_KEY);
};

const readUser = (): AuthUser | null => {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
};

export const useAuth = () => {
  const role = useState<StaffRole | null>("auth-role", () => readRole());
  const user = useState<AuthUser | null>("auth-user", () => readUser());

  const getToken = () => getStoredAccessToken();

  /** Re-read role/user from localStorage after SSR/prerender hydrated null. */
  const hydrateFromStorage = () => {
    if (typeof window === "undefined") return;
    const storedRole = readRole();
    const storedUser = readUser();
    if (storedRole && role.value !== storedRole) {
      role.value = storedRole;
    }
    if (storedUser && (!user.value || user.value.id !== storedUser.id)) {
      user.value = storedUser;
    }
    if (!role.value && storedUser?.role) {
      role.value = storedUser.role;
    }
  };

  // Sync immediately on client so isAdmin is correct before page onMounted guards.
  if (import.meta.client) {
    hydrateFromStorage();
  }

  const setSession = (payload: AuthTokenPayload) => {
    if (typeof window === "undefined") return;
    persistAuthSession(payload);
    const nextRole = payload.role || payload.user?.role || null;
    if (nextRole) {
      role.value = nextRole;
    }
    if (payload.user) {
      user.value = payload.user;
      if (!nextRole && payload.user.role) {
        role.value = payload.user.role;
      }
    } else {
      hydrateFromStorage();
    }
  };

  const clearSession = () => {
    clearAuthStorage();
    role.value = null;
    user.value = null;
    // Kundendaten der vorherigen Sitzung nicht für den nächsten Nutzer im Speicher lassen.
    try {
      useCustomerStore().clearSearch();
    } catch {
      // Pinia noch nicht aktiv (z. B. sehr früher Aufruf) – dann gibt es auch nichts zu leeren.
    }
  };

  const ensureSession = async (): Promise<boolean> => {
    hydrateFromStorage();
    if (!getToken()) {
      clearSession();
      return false;
    }
    const ok = await ensureFreshAccessToken();
    if (!ok || !getToken()) {
      clearSession();
      return false;
    }
    hydrateFromStorage();
    return true;
  };

  const isAdmin = computed(() => role.value === "admin");
  const isEmployee = computed(() => role.value === "employee");
  const isStaff = computed(() => role.value === "admin" || role.value === "employee");
  const canEditAppointments = computed(
    () => isAdmin.value || !!user.value?.can_edit_appointments,
  );
  const canCancelAppointments = computed(
    () => isAdmin.value || !!user.value?.can_cancel_appointments,
  );

  return {
    getToken,
    getRole: () => role.value,
    getUser: () => user.value,
    role,
    user,
    setSession,
    clearSession,
    ensureSession,
    hydrateFromStorage,
    isAdmin,
    isEmployee,
    isStaff,
    canEditAppointments,
    canCancelAppointments,
    // keep key export for rare direct use
    TOKEN_KEY,
  };
};
