export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface ConfirmRequest extends ConfirmOptions {
  id: number;
}

let resolveCurrent: ((value: boolean) => void) | null = null;
let nextId = 0;

/**
 * In-App-Ersatz für `window.confirm`. Der Dialog selbst wird einmalig im
 * Admin-Layout gerendert (`ConfirmDialog`), hier läuft nur der Zustand.
 */
export const useConfirm = () => {
  const request = useState<ConfirmRequest | null>("admin-confirm", () => null);

  const confirm = (options: ConfirmOptions): Promise<boolean> => {
    // Ein bereits offener Dialog wird abgebrochen, damit kein Promise hängen bleibt.
    resolveCurrent?.(false);
    nextId += 1;
    request.value = { ...options, id: nextId };

    return new Promise<boolean>((resolve) => {
      resolveCurrent = resolve;
    });
  };

  const settle = (value: boolean) => {
    request.value = null;
    const resolve = resolveCurrent;
    resolveCurrent = null;
    resolve?.(value);
  };

  return {
    request,
    confirm,
    accept: () => settle(true),
    cancel: () => settle(false),
  };
};
