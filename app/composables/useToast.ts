/**
 * Einheitliches Feedback für den Admin — ersetzt `window.alert` und liefert
 * passendes haptisches Feedback dazu.
 */
export const useToast = () => {
  const store = useNotificationStore();
  const { vibrate } = useHaptics();

  const success = (message: string, title = "Erfolg") => {
    vibrate("success");
    return store.push({ type: "success", title, message });
  };

  const error = (message: string, title = "Fehler") => {
    vibrate("error");
    return store.push({ type: "error", title, message, timeout: 6000 });
  };

  const info = (message: string, title = "Hinweis") => store.push({ type: "info", title, message });

  /** Bleibt stehen, bis der Nutzer die Aktion auslöst oder wegwischt. */
  const action = (payload: {
    message: string;
    title?: string;
    actionLabel: string;
    onAction: () => void;
    type?: "success" | "error" | "info";
  }) =>
    store.push({
      type: payload.type ?? "info",
      title: payload.title ?? "Hinweis",
      message: payload.message,
      actionLabel: payload.actionLabel,
      onAction: payload.onAction,
      sticky: true,
    });

  /** Fehler aus `apiRequest` tragen brauchbare deutsche Meldungen — die nutzen wir direkt. */
  const fromError = (cause: unknown, fallback = "Aktion fehlgeschlagen.") => {
    const message = cause instanceof Error && cause.message ? cause.message : fallback;
    return error(message);
  };

  return { success, error, info, action, fromError, dismiss: store.dismiss };
};
