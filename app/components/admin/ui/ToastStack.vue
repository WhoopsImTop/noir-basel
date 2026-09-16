<template>
  <Teleport to="body">
    <div class="ui-toasts" role="region" aria-label="Benachrichtigungen">
      <TransitionGroup name="ui-toast">
        <div
          v-for="toast in store.toasts"
          :key="toast.id"
          class="ui-toast"
          :class="`ui-toast--${toast.type}`"
          role="status"
          aria-live="polite"
        >
          <div class="ui-toast__text">
            <p class="ui-toast__title">{{ toast.title }}</p>
            <p class="ui-toast__message">{{ toast.message }}</p>
          </div>

          <button
            v-if="toast.actionLabel"
            type="button"
            class="ui-toast__action"
            @click="store.runAction(toast.id)"
          >
            {{ toast.actionLabel }}
          </button>

          <button
            type="button"
            class="ui-toast__close"
            aria-label="Benachrichtigung schliessen"
            @click="store.dismiss(toast.id)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
const store = useNotificationStore();
</script>

<style scoped>
.ui-toasts {
  position: fixed;
  top: calc(0.75rem + env(safe-area-inset-top, 0px));
  right: 0.75rem;
  left: 0.75rem;
  z-index: 130;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  pointer-events: none;
}

.ui-toast {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.625rem 0.5rem 0.625rem 0.875rem;
  border: 1px solid var(--admin-border, #404040);
  border-left-width: 3px;
  border-radius: 0.75rem;
  background-color: rgba(31, 31, 31, 0.97);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(6px);
  pointer-events: auto;
}

.ui-toast--success {
  border-left-color: #4d7c0f;
}

.ui-toast--error {
  border-left-color: #b91c1c;
}

.ui-toast--info {
  border-left-color: var(--admin-gold, #8f6c3f);
}

.ui-toast__text {
  flex: 1 1 auto;
  min-width: 0;
}

.ui-toast__title {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #fff;
}

.ui-toast__message {
  margin-top: 0.0625rem;
  font-size: 0.8125rem;
  line-height: 1.35;
  color: #d4d4d4;
  overflow-wrap: anywhere;
}

.ui-toast__action {
  flex-shrink: 0;
  min-height: 2.25rem;
  padding-inline: 0.75rem;
  border: 1px solid #525252;
  border-radius: 0.5rem;
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #f5f5f5;
  background-color: transparent;
  cursor: pointer;
}

.ui-toast__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  flex-shrink: 0;
  border: none;
  border-radius: 9999px;
  color: #a3a3a3;
  background: transparent;
  cursor: pointer;
}

.ui-toast__close svg {
  width: 1rem;
  height: 1rem;
}

.ui-toast__close:active {
  background-color: rgba(255, 255, 255, 0.07);
}

@media (min-width: 640px) {
  .ui-toasts {
    left: auto;
    width: min(22rem, calc(100vw - 2rem));
    right: 1rem;
  }
}

.ui-toast-enter-active,
.ui-toast-leave-active {
  transition:
    transform 220ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 200ms ease;
}

.ui-toast-enter-from,
.ui-toast-leave-to {
  opacity: 0;
  transform: translateY(-0.75rem);
}

.ui-toast-leave-active {
  position: absolute;
  right: 0;
  left: 0;
}

@media (prefers-reduced-motion: reduce) {
  .ui-toast-enter-from,
  .ui-toast-leave-to {
    transform: none;
  }
}
</style>
