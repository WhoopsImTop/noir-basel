<template>
  <Teleport to="body">
    <Transition name="ui-confirm">
      <div v-if="request" class="ui-confirm">
        <div class="ui-confirm__backdrop" @click="cancel" />
        <div
          ref="panel"
          class="ui-confirm__panel"
          role="alertdialog"
          aria-modal="true"
          :aria-label="request.title"
          tabindex="-1"
        >
          <h2 class="ui-confirm__title">{{ request.title }}</h2>
          <p v-if="request.body" class="ui-confirm__body">{{ request.body }}</p>
          <div class="ui-confirm__actions">
            <AppButton variant="secondary" block @click="cancel">
              {{ request.cancelLabel || "Abbrechen" }}
            </AppButton>
            <AppButton :variant="request.danger ? 'danger' : 'primary'" block @click="accept">
              {{ request.confirmLabel || "Bestätigen" }}
            </AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const { request, accept, cancel } = useConfirm();

const panel = ref<HTMLElement | null>(null);
const { lock, unlock } = useBodyScrollLock();
const { activate, deactivate } = useFocusTrap(panel);

const onKeydown = (event: KeyboardEvent) => {
  if (!request.value) return;
  if (event.key === "Escape") {
    event.stopPropagation();
    cancel();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    accept();
  }
};

watch(request, async (value) => {
  if (!import.meta.client) return;

  if (value) {
    lock();
    document.addEventListener("keydown", onKeydown);
    await activate();
    return;
  }
  document.removeEventListener("keydown", onKeydown);
  unlock();
  deactivate();
});

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener("keydown", onKeydown);
  }
});
</script>

<style scoped>
.ui-confirm {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.ui-confirm__backdrop {
  position: absolute;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.66);
}

.ui-confirm__panel {
  position: relative;
  width: 100%;
  max-width: 24rem;
  padding: 1.25rem;
  border: 1px solid var(--admin-border, #404040);
  border-radius: 1rem;
  background-color: #1f1f1f;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  outline: none;
}

.ui-confirm__title {
  font-size: 1rem;
  font-weight: 500;
  color: #fff;
}

.ui-confirm__body {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #d4d4d4;
}

.ui-confirm__actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 1.25rem;
}

.ui-confirm-enter-active,
.ui-confirm-leave-active {
  transition: opacity 160ms ease;
}

.ui-confirm-enter-active .ui-confirm__panel,
.ui-confirm-leave-active .ui-confirm__panel {
  transition: transform 180ms cubic-bezier(0.32, 0.72, 0, 1);
}

.ui-confirm-enter-from,
.ui-confirm-leave-to {
  opacity: 0;
}

.ui-confirm-enter-from .ui-confirm__panel,
.ui-confirm-leave-to .ui-confirm__panel {
  transform: scale(0.94);
}

@media (prefers-reduced-motion: reduce) {
  .ui-confirm-enter-from .ui-confirm__panel,
  .ui-confirm-leave-to .ui-confirm__panel {
    transform: none;
  }
}
</style>
