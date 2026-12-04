import type { MailBlock, MailBlockType } from "~/types/booking";

export const MAIL_BLOCK_TYPES: { type: MailBlockType; label: string }[] = [
  { type: "heading", label: "Überschrift" },
  { type: "text", label: "Text" },
  { type: "image", label: "Bild" },
  { type: "button", label: "Button" },
  { type: "divider", label: "Trennlinie" },
];

export const mailBlockLabel = (type: MailBlockType) =>
  MAIL_BLOCK_TYPES.find((entry) => entry.type === type)?.label ?? type;

/** Stabile ID, damit Vue Blöcke beim Verschieben nicht neu aufbaut. */
export const newBlockId = () => Math.random().toString(36).slice(2, 10);

export const createMailBlock = (type: MailBlockType): MailBlock => {
  const id = newBlockId();
  switch (type) {
    case "heading":
      return { id, type, text: "" };
    case "text":
      return { id, type, text: "" };
    case "image":
      return { id, type, url: "", alt: "", link: "" };
    case "button":
      return { id, type, label: "Jetzt Termin buchen", url: "https://noir-basel.com/online-booking" };
    case "divider":
      return { id, type };
  }
};

/** Blöcke vom Server haben evtl. keine ID (z. B. alte Newsletter). */
export const withBlockIds = (blocks: MailBlock[] | null | undefined): MailBlock[] =>
  (blocks ?? []).map((block) => ({ ...block, id: block.id || newBlockId() }));

const isHttpUrl = (value: string) => /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]+$/i.test(value.trim());

/** Gleiche Regeln wie im Backend (App\Support\MailBlocks), Schlüssel wie dort: blocks.0.text */
export const validateMailBlocks = (blocks: MailBlock[]): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!blocks.length) {
    errors.blocks = "Bitte mindestens einen Block hinzufügen.";
    return errors;
  }

  let hasContent = false;
  blocks.forEach((block, index) => {
    const key = `blocks.${index}`;
    switch (block.type) {
      case "heading":
      case "text":
        if (!block.text.trim()) errors[`${key}.text`] = block.type === "heading" ? "Überschrift ist leer." : "Textblock ist leer.";
        hasContent = true;
        break;
      case "image":
        if (!block.url) errors[`${key}.url`] = "Bitte ein Bild hochladen.";
        if (block.link && !isHttpUrl(block.link)) errors[`${key}.link`] = "Bitte einen vollständigen Link mit https:// angeben.";
        hasContent = true;
        break;
      case "button":
        if (!block.label.trim()) errors[`${key}.label`] = "Button-Text fehlt.";
        if (!isHttpUrl(block.url)) errors[`${key}.url`] = "Bitte einen vollständigen Link mit https:// angeben.";
        break;
    }
  });

  if (!hasContent && !Object.keys(errors).length) errors.blocks = "Bitte mindestens einen Text oder ein Bild hinzufügen.";
  return errors;
};

/** Laravel-Validierungsfehler ({"blocks.0.text": ["…"]}) als einfache Map. */
export const fieldErrorsFrom = (payload: unknown): Record<string, string> => {
  const errors = (payload as { errors?: Record<string, string[] | string> } | null)?.errors;
  if (!errors || typeof errors !== "object") return {};
  return Object.fromEntries(
    Object.entries(errors).map(([key, value]) => [key, Array.isArray(value) ? String(value[0] ?? "") : String(value)]),
  );
};

/** Zum Speichern: leere optionale Felder weglassen. */
export const cleanMailBlocks = (blocks: MailBlock[]): MailBlock[] =>
  blocks.map((block) => {
    if (block.type === "image") return { ...block, alt: block.alt?.trim() ?? "", link: block.link?.trim() || null };
    if (block.type === "button") return { ...block, label: block.label.trim(), url: block.url.trim() };
    if (block.type === "heading" || block.type === "text") return { ...block, text: block.text.trim() };
    return block;
  });
