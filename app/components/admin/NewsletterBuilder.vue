<template>
  <div class="nb">
    <p v-if="errors.blocks" class="nb__error nb__error--top">{{ errors.blocks }}</p>

    <TransitionGroup name="nb-move" tag="ol" class="nb__list">
      <li
        v-for="(block, index) in modelValue"
        :key="block.id"
        class="nb__item"
        :class="{
          'nb__item--dragging': dragIndex === index,
          'nb__item--drop-before': dropIndex === index && dragIndex !== null && dragIndex !== index && dragIndex !== index - 1,
          'nb__item--drop-after': dropIndex === modelValue.length && index === modelValue.length - 1 && dragIndex !== index,
        }"
        :draggable="armedIndex === index"
        @dragstart="onDragStart(index, $event)"
        @dragover.prevent="onDragOver(index, $event)"
        @drop.prevent="onDrop"
        @dragend="resetDrag"
      >
        <InsertMenu
          :open="insertAt === index"
          @toggle="insertAt = insertAt === index ? null : index"
          @pick="insert(index, $event)"
        />

        <section class="nb__card" :class="{ 'nb__card--error': hasErrors(index) }">
          <header class="nb__head">
            <button
              type="button"
              class="nb__grip"
              aria-label="Ziehen zum Verschieben"
              title="Ziehen zum Verschieben"
              @pointerdown="armedIndex = index"
              @pointerup="armedIndex = null"
            >
              <AppIcon name="grip" :stroke-width="3" />
            </button>
            <span class="nb__type">{{ mailBlockLabel(block.type) }}</span>
            <div class="nb__tools">
              <button type="button" class="nb__tool" :disabled="index === 0" aria-label="Nach oben" title="Nach oben" @click="move(index, -1)">
                <AppIcon name="arrow-up" />
              </button>
              <button
                type="button"
                class="nb__tool"
                :disabled="index === modelValue.length - 1"
                aria-label="Nach unten"
                title="Nach unten"
                @click="move(index, 1)"
              >
                <AppIcon name="arrow-down" />
              </button>
              <button type="button" class="nb__tool" aria-label="Duplizieren" title="Duplizieren" @click="duplicate(index)">
                <AppIcon name="copy" />
              </button>
              <button type="button" class="nb__tool nb__tool--danger" aria-label="Löschen" title="Löschen" @click="remove(index)">
                <AppIcon name="trash" />
              </button>
            </div>
          </header>

          <div v-if="block.type === 'heading'" class="nb__body">
            <AppField
              :model-value="block.text"
              label="Überschrift"
              placeholder="z. B. Neu bei NOIR"
              :error="errors[`blocks.${index}.text`]"
              @update:model-value="patch(index, { text: String($event) })"
            />
          </div>

          <div v-else-if="block.type === 'text'" class="nb__body">
            <div class="nb__toolbar" role="toolbar" aria-label="Formatierung">
              <button type="button" class="nb__fmt nb__fmt--bold" title="Fett" @click="wrapSelection(index, '**', '**')">B</button>
              <button type="button" class="nb__fmt" title="Link einfügen" @click="insertLink(index)">Link</button>
              <button type="button" class="nb__fmt" title="Vorname einfügen" @click="insertText(index, '{vorname}')">{vorname}</button>
            </div>
            <textarea
              :ref="(el) => setTextarea(block.id!, el)"
              class="nb__textarea"
              :class="{ 'nb__textarea--error': !!errors[`blocks.${index}.text`] }"
              :value="block.type === 'text' ? block.text : ''"
              rows="5"
              placeholder="Text … Leerzeile = neuer Absatz"
              @input="patch(index, { text: ($event.target as HTMLTextAreaElement).value })"
            />
            <p v-if="errors[`blocks.${index}.text`]" class="nb__error">{{ errors[`blocks.${index}.text`] }}</p>
            <p v-else class="nb__hint">**fett** · [Linktext](https://…) · {vorname} wird durch den Vornamen ersetzt</p>
          </div>

          <div v-else-if="block.type === 'image'" class="nb__body">
            <div
              v-if="!block.url"
              class="nb__drop"
              :class="{ 'nb__drop--over': fileOverId === block.id, 'nb__drop--error': !!errors[`blocks.${index}.url`] }"
              @dragover.prevent.stop="fileOverId = block.id!"
              @dragleave="fileOverId = null"
              @drop.prevent.stop="onFileDrop(index, $event)"
            >
              <AppIcon name="image" class="nb__drop-icon" />
              <p class="nb__drop-text">
                <template v-if="uploadingId === block.id">Bild wird hochgeladen …</template>
                <template v-else>Bild hierher ziehen oder</template>
              </p>
              <label v-if="uploadingId !== block.id" class="nb__upload">
                Bild auswählen
                <input type="file" accept="image/jpeg,image/png,image/gif" class="nb__file" @change="onFilePick(index, $event)" />
              </label>
              <p class="nb__hint">JPG, PNG oder GIF, höchstens 5 MB. Ideal: 1000 px breit.</p>
              <p v-if="errors[`blocks.${index}.url`]" class="nb__error">{{ errors[`blocks.${index}.url`] }}</p>
            </div>
            <template v-else>
              <div class="nb__image">
                <img :src="block.url" :alt="block.alt || ''" />
                <label class="nb__replace">
                  {{ uploadingId === block.id ? "Lädt …" : "Ersetzen" }}
                  <input type="file" accept="image/jpeg,image/png,image/gif" class="nb__file" @change="onFilePick(index, $event)" />
                </label>
              </div>
              <AppField
                :model-value="block.alt ?? ''"
                label="Bildbeschreibung (optional)"
                hint="Wird angezeigt, wenn das Mailprogramm Bilder blockiert."
                @update:model-value="patch(index, { alt: String($event) })"
              />
              <AppField
                :model-value="block.link ?? ''"
                label="Link beim Antippen (optional)"
                type="url"
                placeholder="https://"
                :error="errors[`blocks.${index}.link`]"
                @update:model-value="patch(index, { link: String($event) })"
              />
            </template>
          </div>

          <div v-else-if="block.type === 'button'" class="nb__body nb__body--split">
            <AppField
              :model-value="block.label"
              label="Button-Text"
              :error="errors[`blocks.${index}.label`]"
              @update:model-value="patch(index, { label: String($event) })"
            />
            <AppField
              :model-value="block.url"
              label="Link"
              type="url"
              placeholder="https://"
              :error="errors[`blocks.${index}.url`]"
              @update:model-value="patch(index, { url: String($event) })"
            />
          </div>

          <div v-else class="nb__body">
            <hr class="nb__divider" />
          </div>
        </section>
      </li>
    </TransitionGroup>

    <div
      class="nb__add"
      @dragover.prevent="dragIndex !== null && (dropIndex = modelValue.length)"
      @drop.prevent="onDrop"
    >
      <p class="nb__add-label">{{ modelValue.length ? "Block hinzufügen" : "Womit soll die Mail beginnen?" }}</p>
      <div class="nb__chips">
        <button v-for="entry in MAIL_BLOCK_TYPES" :key="entry.type" type="button" class="nb__chip" @click="insert(modelValue.length, entry.type)">
          + {{ entry.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { MailBlock, MailBlockType } from "~/types/booking";
import { MAIL_BLOCK_TYPES, createMailBlock, mailBlockLabel, newBlockId } from "~/utils/mailBlocks";

const props = withDefaults(defineProps<{ modelValue: MailBlock[]; errors?: Record<string, string> }>(), {
  errors: () => ({}),
});
const emit = defineEmits<{ "update:modelValue": [MailBlock[]] }>();

const api = useBookingApi();
const toast = useToast();

/** Kleines "+" zwischen zwei Blöcken. */
const InsertMenu = defineComponent({
  props: { open: { type: Boolean, default: false } },
  emits: ["toggle", "pick"],
  setup(menuProps, { emit: menuEmit }) {
    return () =>
      h("div", { class: ["nb__insert", { "nb__insert--open": menuProps.open }] }, [
        h(
          "button",
          {
            type: "button",
            class: "nb__insert-btn",
            "aria-label": "Block hier einfügen",
            title: "Block hier einfügen",
            "aria-expanded": menuProps.open ? "true" : "false",
            onClick: () => menuEmit("toggle"),
          },
          "+",
        ),
        menuProps.open
          ? h(
              "div",
              { class: "nb__chips nb__chips--inline" },
              MAIL_BLOCK_TYPES.map((entry) =>
                h("button", { type: "button", class: "nb__chip", onClick: () => menuEmit("pick", entry.type) }, `+ ${entry.label}`),
              ),
            )
          : null,
      ]);
  },
});

const insertAt = ref<number | null>(null);
const uploadingId = ref<string | null>(null);
const fileOverId = ref<string | null>(null);

const update = (next: MailBlock[]) => emit("update:modelValue", next);

const patch = (index: number, changes: Record<string, unknown>) => {
  const next = [...props.modelValue];
  next[index] = { ...next[index], ...changes } as MailBlock;
  update(next);
};

const insert = (index: number, type: MailBlockType) => {
  const next = [...props.modelValue];
  const block = createMailBlock(type);
  next.splice(index, 0, block);
  insertAt.value = null;
  update(next);
  nextTick(() => {
    if (type === "text") textareas.get(block.id!)?.focus();
  });
};

const move = (index: number, delta: number) => {
  const target = index + delta;
  if (target < 0 || target >= props.modelValue.length) return;
  const next = [...props.modelValue];
  const [block] = next.splice(index, 1);
  next.splice(target, 0, block!);
  update(next);
};

const duplicate = (index: number) => {
  const next = [...props.modelValue];
  next.splice(index + 1, 0, { ...next[index]!, id: newBlockId() });
  update(next);
};

const remove = (index: number) => {
  const next = [...props.modelValue];
  next.splice(index, 1);
  update(next);
};

const hasErrors = (index: number) => Object.keys(props.errors).some((key) => key.startsWith(`blocks.${index}.`));

// ---------------------------------------------------------------- Ziehen & Ablegen (Desktop)

const armedIndex = ref<number | null>(null);
const dragIndex = ref<number | null>(null);
const dropIndex = ref<number | null>(null);

const onDragStart = (index: number, event: DragEvent) => {
  dragIndex.value = index;
  event.dataTransfer?.setData("text/plain", String(index));
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
};

const onDragOver = (index: number, event: DragEvent) => {
  if (dragIndex.value === null) return;
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  dropIndex.value = event.clientY > rect.top + rect.height / 2 ? index + 1 : index;
};

const onDrop = () => {
  const from = dragIndex.value;
  const to = dropIndex.value;
  if (from !== null && to !== null && to !== from && to !== from + 1) {
    const next = [...props.modelValue];
    const [block] = next.splice(from, 1);
    next.splice(to > from ? to - 1 : to, 0, block!);
    update(next);
  }
  resetDrag();
};

const resetDrag = () => {
  dragIndex.value = null;
  dropIndex.value = null;
  armedIndex.value = null;
};

// ---------------------------------------------------------------- Text-Formatierung

const textareas = new Map<string, HTMLTextAreaElement>();
const setTextarea = (id: string, el: unknown) => {
  if (el instanceof HTMLTextAreaElement) textareas.set(id, el);
  else textareas.delete(id);
};

const replaceSelection = (index: number, build: (selected: string) => { text: string; cursorStart: number; cursorEnd: number }) => {
  const block = props.modelValue[index];
  if (!block || block.type !== "text") return;
  const el = textareas.get(block.id!);
  const start = el?.selectionStart ?? block.text.length;
  const end = el?.selectionEnd ?? block.text.length;
  const result = build(block.text.slice(start, end));
  patch(index, { text: block.text.slice(0, start) + result.text + block.text.slice(end) });
  nextTick(() => {
    el?.focus();
    el?.setSelectionRange(start + result.cursorStart, start + result.cursorEnd);
  });
};

const wrapSelection = (index: number, before: string, after: string) =>
  replaceSelection(index, (selected) => {
    const inner = selected || "Text";
    return { text: before + inner + after, cursorStart: before.length, cursorEnd: before.length + inner.length };
  });

const insertText = (index: number, value: string) =>
  replaceSelection(index, () => ({ text: value, cursorStart: value.length, cursorEnd: value.length }));

const insertLink = (index: number) => {
  const url = window.prompt("Link (https://…)", "https://");
  if (!url || !/^https?:\/\/\S+/.test(url.trim())) return;
  replaceSelection(index, (selected) => {
    const label = selected || "Linktext";
    return { text: `[${label}](${url.trim()})`, cursorStart: 1, cursorEnd: 1 + label.length };
  });
};

// ---------------------------------------------------------------- Bilder

const upload = async (index: number, file: File | undefined) => {
  const block = props.modelValue[index];
  if (!file || !block) return;
  if (!/^image\/(jpeg|png|gif)$/.test(file.type)) {
    toast.error("Bitte ein JPG, PNG oder GIF wählen.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toast.error("Das Bild darf höchstens 5 MB gross sein.");
    return;
  }
  uploadingId.value = block.id!;
  try {
    const { url } = await api.uploadNewsletterImage(file);
    // Index kann sich während des Uploads verschoben haben.
    const current = props.modelValue.findIndex((entry) => entry.id === block.id);
    if (current >= 0) patch(current, { url, alt: (block.type === "image" && block.alt) || file.name.replace(/\.[^.]+$/, "") });
  } catch (error) {
    toast.fromError(error, "Bild konnte nicht hochgeladen werden.");
  } finally {
    uploadingId.value = null;
  }
};

const onFilePick = (index: number, event: Event) => {
  const input = event.target as HTMLInputElement;
  upload(index, input.files?.[0]);
  input.value = "";
};

const onFileDrop = (index: number, event: DragEvent) => {
  fileOverId.value = null;
  upload(index, event.dataTransfer?.files?.[0]);
};
</script>

<style scoped>
.nb {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nb__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.nb__item {
  position: relative;
}

.nb__item--dragging {
  opacity: 0.4;
}

.nb__item--drop-before::before,
.nb__item--drop-after::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 3px;
  border-radius: 2px;
  background: var(--admin-gold-bright, #d4a574);
}

.nb__item--drop-before::before {
  top: 0.25rem;
}

.nb__item--drop-after::after {
  bottom: -0.4rem;
}

.nb__card {
  border: 1px solid var(--admin-border-soft, #333);
  border-radius: 0.75rem;
  background-color: var(--admin-surface, #1f1f1f);
  overflow: hidden;
}

.nb__card--error {
  border-color: #b91c1c;
}

.nb__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.5rem 0.375rem 0.25rem;
  border-bottom: 1px solid var(--admin-border-soft, #333);
  background-color: #1a1a1a;
}

.nb__grip {
  width: 2rem;
  height: 2rem;
  padding: 0.4rem;
  color: #737373;
  cursor: grab;
  touch-action: none;
}

.nb__grip:active {
  cursor: grabbing;
}

.nb__type {
  flex: 1;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.nb__tools {
  display: flex;
  gap: 0.125rem;
}

.nb__tool {
  width: 2.25rem;
  height: 2.25rem;
  padding: 0.55rem;
  border-radius: 0.5rem;
  color: #d4d4d4;
}

.nb__tool:hover:not(:disabled) {
  background-color: #2d2d2d;
}

.nb__tool:disabled {
  opacity: 0.3;
}

.nb__tool--danger {
  color: #fca5a5;
}

.nb__body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.875rem;
}

@media (min-width: 640px) {
  .nb__body--split {
    display: grid;
    grid-template-columns: 1fr 1.4fr;
  }
}

.nb__toolbar {
  display: flex;
  gap: 0.375rem;
}

.nb__fmt {
  min-width: 2.25rem;
  height: 2rem;
  padding: 0 0.625rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  color: #e5e5e5;
  background-color: #262626;
}

.nb__fmt:hover {
  border-color: var(--admin-gold, #8f6c3f);
}

.nb__fmt--bold {
  font-weight: 700;
}

.nb__textarea {
  width: 100%;
  min-height: 7rem;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 0.625rem;
  line-height: 1.5;
  color: #f5f5f5;
  background-color: #262626;
  resize: vertical;
}

.nb__textarea:focus {
  outline: none;
  border-color: var(--admin-gold, #8f6c3f);
}

.nb__textarea--error {
  border-color: #b91c1c;
}

.nb__hint {
  font-size: 0.75rem;
  color: #737373;
}

.nb__error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.nb__error--top {
  padding: 0.5rem 0.75rem;
  border: 1px solid #7f1d1d;
  border-radius: 0.5rem;
  background: rgba(127, 29, 29, 0.25);
}

.nb__drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1.25rem 1rem;
  border: 1.5px dashed var(--admin-border, #404040);
  border-radius: 0.75rem;
  text-align: center;
}

.nb__drop--over {
  border-color: var(--admin-gold-bright, #d4a574);
  background: rgba(212, 165, 116, 0.06);
}

.nb__drop--error {
  border-color: #b91c1c;
}

.nb__drop-icon {
  width: 2rem;
  height: 2rem;
  color: #737373;
}

.nb__drop-text {
  font-size: 0.875rem;
  color: #d4d4d4;
}

.nb__upload,
.nb__replace {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 2.5rem;
  padding: 0 1rem;
  border: 1px solid var(--admin-gold, #8f6c3f);
  border-radius: 0.625rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #fff;
  background-color: var(--admin-gold, #8f6c3f);
  cursor: pointer;
}

.nb__file {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.nb__image {
  position: relative;
  border-radius: 0.5rem;
  overflow: hidden;
  background: #fff;
}

.nb__image img {
  display: block;
  width: 100%;
  max-height: 320px;
  object-fit: contain;
}

.nb__replace {
  position: absolute;
  right: 0.5rem;
  bottom: 0.5rem;
  min-height: 2.25rem;
  border-color: rgba(0, 0, 0, 0.4);
  background-color: rgba(10, 10, 10, 0.8);
}

.nb__divider {
  border: 0;
  border-top: 1px solid #525252;
}

.nb__add {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  margin-top: 0.75rem;
  padding: 1rem;
  border: 1.5px dashed var(--admin-border, #404040);
  border-radius: 0.75rem;
}

.nb__add-label {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

:deep(.nb__chips) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

:deep(.nb__chip) {
  min-height: 2.5rem;
  padding: 0 0.875rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 999px;
  font-size: 0.8125rem;
  color: #e5e5e5;
  background-color: #262626;
}

:deep(.nb__chip:hover) {
  border-color: var(--admin-gold-bright, #d4a574);
  color: #fff;
}

:deep(.nb__insert) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0;
}

:deep(.nb__insert-btn) {
  width: 1.75rem;
  height: 1.75rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 999px;
  font-size: 1rem;
  line-height: 1;
  color: #a3a3a3;
  background-color: #1a1a1a;
  opacity: 0.55;
  transition: opacity 120ms ease;
}

:deep(.nb__insert-btn:hover),
:deep(.nb__insert--open .nb__insert-btn) {
  opacity: 1;
  color: #fff;
  border-color: var(--admin-gold-bright, #d4a574);
}

:deep(.nb__chips--inline) {
  justify-content: center;
  padding-bottom: 0.25rem;
}

.nb-move-move {
  transition: transform 180ms ease;
}
</style>
