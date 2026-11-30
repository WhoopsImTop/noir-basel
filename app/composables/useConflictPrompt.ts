import type { AppointmentConflict } from "~/types/booking";

export interface ConflictPromptOptions {
  title: string;
  body?: string;
  conflicts: AppointmentConflict[];
  /** Kurzform der Änderung für den Bestätigen-Button, z. B. "Frei machen". */
  actionLabel: string;
  /** Ohne Stornier-Recht wird nur gewarnt; die Termine bleiben bestehen. */
  canCancel?: boolean;
}

interface ConflictPromptRequest extends ConflictPromptOptions {
  id: number;
}

let resolveCurrent: ((value: number[] | null) => void) | null = null;
let nextId = 0;

/**
 * Rückfrage, wenn eine Änderung (Tag freimachen, Pause, kürzere Arbeitszeit) bestehende
 * Termine trifft. Der Dialog wird einmalig im Admin-Layout gerendert (`ConflictDialog`).
 *
 * Ergebnis: `null` = abgebrochen, sonst die IDs der zu stornierenden Termine
 * (leer = Änderung speichern und alle Termine behalten).
 */
export const useConflictPrompt = () => {
  const request = useState<ConflictPromptRequest | null>("admin-conflict-prompt", () => null);

  const askAboutConflicts = (options: ConflictPromptOptions): Promise<number[] | null> => {
    resolveCurrent?.(null);
    nextId += 1;
    request.value = { canCancel: true, ...options, id: nextId };

    return new Promise<number[] | null>((resolve) => {
      resolveCurrent = resolve;
    });
  };

  const settle = (value: number[] | null) => {
    request.value = null;
    const resolve = resolveCurrent;
    resolveCurrent = null;
    resolve?.(value);
  };

  return {
    request,
    askAboutConflicts,
    proceed: (cancelIds: number[]) => settle(cancelIds),
    abort: () => settle(null),
  };
};
