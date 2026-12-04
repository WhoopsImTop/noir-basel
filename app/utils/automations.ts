import type { AutomationPayload, AutomationSummary, AutomationType } from "~/types/booking";
import { createMailBlock } from "~/utils/mailBlocks";

export const AUTOMATION_TYPE_OPTIONS: { value: AutomationType; label: string }[] = [
  { value: "inactive", label: "Lange nicht mehr da" },
  { value: "birthday", label: "Geburtstag" },
];

export const describeRule = (rule: Pick<AutomationSummary, "type" | "days" | "max_days">) => {
  if (rule.type === "birthday") return "Am Geburtstag, einmal pro Jahr";
  const days = rule.days ?? 0;
  const span = days % 30 === 0 && days >= 30 ? `${days / 30} ${days === 30 ? "Monat" : "Monaten"}` : `${days} Tagen`;
  return `Letzter Besuch vor ${span}, noch nichts Neues gebucht`;
};

const BOOKING_URL = "https://noir-basel.com/online-booking";

const block = <T extends ReturnType<typeof createMailBlock>>(base: T, values: Partial<T>): T => ({ ...base, ...values });

export const AUTOMATION_TEMPLATES: {
  key: string;
  title: string;
  description: string;
  build: () => AutomationPayload;
}[] = [
  {
    key: "inactive",
    title: "Erinnerung nach 2 Monaten",
    description: "Für alle, die seit 60 Tagen nicht mehr da waren und keinen Termin gebucht haben.",
    build: () => ({
      name: "Erinnerung nach 2 Monaten",
      type: "inactive",
      enabled: false,
      days: 60,
      max_days: 365,
      subject: "Zeit für einen frischen Look?",
      blocks: [
        block(createMailBlock("heading"), { text: "Schön, Sie bald wiederzusehen" }),
        block(createMailBlock("text"), {
          text: "Ihr letzter Besuch bei NOIR ist schon eine Weile her. Gönnen Sie sich wieder einen frischen Look – freie Termine finden Sie direkt online.",
        }),
        block(createMailBlock("button"), { label: "Jetzt Termin buchen", url: BOOKING_URL }),
      ],
    }),
  },
  {
    key: "birthday",
    title: "Geburtstagsgruss",
    description: "Am Geburtstag, sofern er bei der Kundin oder dem Kunden hinterlegt ist.",
    build: () => ({
      name: "Geburtstagsgruss",
      type: "birthday",
      enabled: false,
      days: null,
      max_days: null,
      subject: "Alles Gute zum Geburtstag, {vorname}",
      blocks: [
        block(createMailBlock("heading"), { text: "Alles Gute zum Geburtstag!" }),
        block(createMailBlock("text"), { text: "Das ganze NOIR-Team wünscht Ihnen einen wunderbaren Tag und freut sich auf Ihren nächsten Besuch." }),
        block(createMailBlock("button"), { label: "Termin buchen", url: BOOKING_URL }),
      ],
    }),
  },
];
