export type ToastType = "success" | "error" | "info";

export interface AdminToast {
  id: number;
  type: ToastType;
  title: string;
  message: string;
  /** Persistente Toasts (z. B. "Neue Version verfügbar") warten auf eine Aktion. */
  sticky: boolean;
  actionLabel?: string;
}

const DEFAULT_TIMEOUT = 4000;

/** Legacy-Aufrufe übergeben Titel wie "Erfolg" oder "Fehler" statt eines Typs. */
const typeFromStatus = (status: string): ToastType => {
  const value = status.toLowerCase();
  if (value.includes("erfolg") || value === "success") return "success";
  if (value.includes("fehler") || value === "error") return "error";
  return "info";
};

const defaultTitle = (type: ToastType): string => {
  if (type === "success") return "Erfolg";
  if (type === "error") return "Fehler";
  return "Hinweis";
};

let nextId = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
/** Callbacks liegen ausserhalb des States, damit Pinia nichts Serialisierbares erwartet. */
const toastActions = new Map<number, () => void>();

export const useNotificationStore = defineStore("notification", {
  state: () => ({
    toasts: [] as AdminToast[],
  }),
  actions: {
    push(payload: {
      type?: ToastType;
      title?: string;
      message: string;
      timeout?: number;
      sticky?: boolean;
      actionLabel?: string;
      onAction?: () => void;
    }) {
      const type = payload.type ?? "info";
      nextId += 1;
      const toast: AdminToast = {
        id: nextId,
        type,
        title: payload.title ?? defaultTitle(type),
        message: payload.message,
        sticky: payload.sticky ?? false,
        actionLabel: payload.actionLabel,
      };

      if (payload.onAction) {
        toastActions.set(toast.id, payload.onAction);
      }

      // Mehr als drei Toasts gleichzeitig verdecken auf dem Handy den halben Screen.
      this.toasts = [...this.toasts, toast].slice(-3);

      if (!toast.sticky) {
        timers.set(
          toast.id,
          setTimeout(() => this.dismiss(toast.id), payload.timeout ?? DEFAULT_TIMEOUT),
        );
      }

      return toast.id;
    },

    dismiss(id: number) {
      const timer = timers.get(id);
      if (timer) {
        clearTimeout(timer);
        timers.delete(id);
      }
      toastActions.delete(id);
      this.toasts = this.toasts.filter((toast) => toast.id !== id);
    },

    runAction(id: number) {
      const action = toastActions.get(id);
      this.dismiss(id);
      action?.();
    },

    clear() {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      toastActions.clear();
      this.toasts = [];
    },

    /** Bestehende Aufrufe im Admin: showNotification("Erfolg", "…") */
    showNotification(status: string, message: string) {
      this.push({ type: typeFromStatus(status), title: status, message });
    },

    /** Bestehende Aufrufe im Admin: addNotification({ type, message }) */
    addNotification(payload: { type: string; message: string }) {
      const type = typeFromStatus(payload.type);
      this.push({ type, title: defaultTitle(type), message: payload.message });
    },

    hideNotification() {
      this.clear();
    },
  },
});
