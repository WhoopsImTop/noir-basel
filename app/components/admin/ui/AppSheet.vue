<template>
  <Teleport to="body">
    <Transition name="ui-sheet">
      <div v-if="modelValue" :class="['ui-sheet', { 'ui-sheet--elevated': elevated }]">
        <div class="ui-sheet__backdrop" @click="onBackdrop" />

        <div
          ref="panel"
          class="ui-sheet__panel"
          :class="[`ui-sheet__panel--${size}`, { 'ui-sheet__panel--dragging': dragging }]"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
        >
          <div
            v-if="dismissible"
            class="ui-sheet__grabber"
            @pointerdown="onDragStart"
            @pointermove="onDragMove"
            @pointerup="onDragEnd"
            @pointercancel="onDragEnd"
          >
            <span class="ui-sheet__grabber-bar" aria-hidden="true" />
          </div>

          <header class="ui-sheet__header">
            <div class="ui-sheet__heading">
              <h2 class="ui-sheet__title">{{ title }}</h2>
              <p v-if="subtitle" class="ui-sheet__subtitle">{{ subtitle }}</p>
            </div>
            <AppIconButton v-if="dismissible" label="Schliessen" @click="close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </AppIconButton>
          </header>

          <div class="ui-sheet__body">
            <slot />
          </div>

          <footer v-if="$slots.footer" class="ui-sheet__footer">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    subtitle?: string;
    /** `auto` wächst mit dem Inhalt, `full` nutzt fast die ganze Höhe (z. B. lange Listen). */
    size?: "auto" | "full";
    dismissible?: boolean;
    /** Über anderen offenen Sheets anzeigen (z. B. Rückfragen aus einem Sheet heraus). */
    elevated?: boolean;
  }>(),
  { subtitle: undefined, size: "auto", dismissible: true, elevated: false },
);

const emit = defineEmits<{ "update:modelValue": [boolean]; close: [] }>();

const panel = ref<HTMLElement | null>(null);
const { lock, unlock } = useBodyScrollLock();
const { activate, deactivate } = useFocusTrap(panel);

const DISMISS_THRESHOLD = 96;
const dragging = ref(false);
const dragOffset = ref(0);
let dragStartY = 0;
let activePointerId: number | null = null;

const panelStyle = computed(() =>
  dragOffset.value > 0 ? { transform: `translateY(${dragOffset.value}px)` } : undefined,
);

const close = () => {
  if (!props.dismissible) return;
  emit("update:modelValue", false);
  emit("close");
};

const onBackdrop = () => close();

const onDragStart = (event: PointerEvent) => {
  if (!props.dismissible) return;
  activePointerId = event.pointerId;
  dragStartY = event.clientY;
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
};

const onDragMove = (event: PointerEvent) => {
  if (!dragging.value || event.pointerId !== activePointerId) return;
  dragOffset.value = Math.max(0, event.clientY - dragStartY);
};

const onDragEnd = (event: PointerEvent) => {
  if (!dragging.value) return;
  if (activePointerId !== null) {
    (event.currentTarget as HTMLElement).releasePointerCapture?.(activePointerId);
  }
  dragging.value = false;
  activePointerId = null;

  if (dragOffset.value > DISMISS_THRESHOLD) {
    close();
  }
  dragOffset.value = 0;
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && props.modelValue) {
    event.stopPropagation();
    close();
  }
};

watch(
  () => props.modelValue,
  async (open) => {
    if (!import.meta.client) return;

    if (open) {
      dragOffset.value = 0;
      lock();
      document.addEventListener("keydown", onKeydown);
      await activate();
      return;
    }
    document.removeEventListener("keydown", onKeydown);
    unlock();
    deactivate();
  },
  { immediate: true },
);

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener("keydown", onKeydown);
  }
});
</script>

<style scoped>
.ui-sheet {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.ui-sheet--elevated {
  z-index: 110;
}

.ui-sheet__backdrop {
  position: absolute;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(2px);
}

.ui-sheet__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - env(safe-area-inset-top, 0px) - 1.5rem);
  border-top: 1px solid var(--admin-border, #404040);
  border-radius: 1.25rem 1.25rem 0 0;
  background-color: #1f1f1f;
  box-shadow: 0 -12px 48px rgba(0, 0, 0, 0.5);
  outline: none;
}

.ui-sheet__panel--full {
  height: calc(100dvh - env(safe-area-inset-top, 0px) - 3rem);
}

.ui-sheet__panel--dragging {
  transition: none;
}

.ui-sheet__grabber {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 1.75rem;
  flex-shrink: 0;
  cursor: grab;
  touch-action: none;
}

.ui-sheet__grabber-bar {
  width: 2.5rem;
  height: 0.25rem;
  border-radius: 9999px;
  background-color: #525252;
}

.ui-sheet__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-shrink: 0;
  padding: 0 0.75rem 0.5rem 1.25rem;
}

.ui-sheet__heading {
  min-width: 0;
  padding-top: 0.5rem;
}

.ui-sheet__title {
  font-size: 1rem;
  font-weight: 500;
  color: #fff;
  overflow-wrap: anywhere;
}

.ui-sheet__subtitle {
  margin-top: 0.125rem;
  font-size: 0.75rem;
  color: #a3a3a3;
}

.ui-sheet__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding: 0.25rem 1.25rem 1rem;
}

.ui-sheet__footer {
  flex-shrink: 0;
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--admin-border-soft, #2f2f2f);
  background-color: #1f1f1f;
}

.ui-sheet__footer > :deep(*) {
  flex: 1 1 0;
}

/* Ab Tablet als zentriertes Modal statt Bottom-Sheet */
@media (min-width: 640px) {
  .ui-sheet {
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
  }

  .ui-sheet__panel {
    width: 100%;
    max-width: 34rem;
    border: 1px solid var(--admin-border, #404040);
    border-radius: 1rem;
    max-height: min(85dvh, 44rem);
  }

  .ui-sheet__panel--full {
    height: min(85dvh, 44rem);
  }

  .ui-sheet__grabber {
    display: none;
  }

  .ui-sheet__header {
    padding-top: 0.75rem;
  }

  .ui-sheet__footer {
    padding-bottom: 0.75rem;
  }
}

.ui-sheet-enter-active .ui-sheet__panel,
.ui-sheet-leave-active .ui-sheet__panel {
  transition: transform 260ms cubic-bezier(0.32, 0.72, 0, 1);
}

.ui-sheet-enter-active .ui-sheet__backdrop,
.ui-sheet-leave-active .ui-sheet__backdrop {
  transition: opacity 220ms ease;
}

.ui-sheet-enter-from .ui-sheet__panel,
.ui-sheet-leave-to .ui-sheet__panel {
  transform: translateY(100%);
}

.ui-sheet-enter-from .ui-sheet__backdrop,
.ui-sheet-leave-to .ui-sheet__backdrop {
  opacity: 0;
}

@media (min-width: 640px) {
  .ui-sheet-enter-from .ui-sheet__panel,
  .ui-sheet-leave-to .ui-sheet__panel {
    transform: scale(0.96);
    opacity: 0;
  }

  .ui-sheet-enter-active .ui-sheet__panel,
  .ui-sheet-leave-active .ui-sheet__panel {
    transition:
      transform 200ms ease,
      opacity 200ms ease;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-sheet-enter-active .ui-sheet__panel,
  .ui-sheet-leave-active .ui-sheet__panel {
    transition: opacity 140ms ease;
  }

  .ui-sheet-enter-from .ui-sheet__panel,
  .ui-sheet-leave-to .ui-sheet__panel {
    transform: none;
    opacity: 0;
  }
}
</style>
