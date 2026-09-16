<template>
  <component
    :is="componentType"
    :class="['ui-btn', `ui-btn--${variant}`, `ui-btn--${size}`, { 'ui-btn--block': block }]"
    :type="isButton ? type : undefined"
    :to="to"
    :href="href"
    :disabled="isButton ? disabled || loading : undefined"
    :aria-busy="loading ? 'true' : undefined"
    :aria-disabled="!isButton && (disabled || loading) ? 'true' : undefined"
    @click="onClick"
  >
    <span v-if="loading" class="ui-btn__spinner" aria-hidden="true" />
    <slot name="icon" />
    <span class="ui-btn__label"><slot /></span>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";

const props = withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
    type?: "button" | "submit" | "reset";
    block?: boolean;
    disabled?: boolean;
    loading?: boolean;
    to?: string;
    href?: string;
  }>(),
  {
    variant: "secondary",
    size: "md",
    type: "button",
    block: false,
    disabled: false,
    loading: false,
    to: undefined,
    href: undefined,
  },
);

const emit = defineEmits<{ click: [MouseEvent] }>();

const isButton = computed(() => !props.to && !props.href);
const componentType = computed(() => {
  if (props.to) return NuxtLink;
  if (props.href) return "a";
  return "button";
});

const onClick = (event: MouseEvent) => {
  if (props.disabled || props.loading) {
    event.preventDefault();
    return;
  }
  emit("click", event);
};
</script>

<style scoped>
.ui-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: var(--tap-min, 44px);
  padding-inline: 1rem;
  border: 1px solid transparent;
  border-radius: 0.625rem;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    opacity 160ms ease,
    transform 120ms ease;
}

.ui-btn:active:not(:disabled):not([aria-disabled="true"]) {
  transform: scale(0.97);
}

.ui-btn:disabled,
.ui-btn[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}

.ui-btn--block {
  display: flex;
  width: 100%;
}

.ui-btn--sm {
  min-height: 2.25rem;
  padding-inline: 0.75rem;
  font-size: 0.6875rem;
}

.ui-btn--lg {
  min-height: 3rem;
  font-size: 0.875rem;
}

.ui-btn--primary {
  background-color: var(--admin-gold, #8f6c3f);
  color: #fff;
}

.ui-btn--primary:hover:not(:disabled) {
  background-color: #a67c4a;
}

.ui-btn--secondary {
  border-color: #525252;
  color: #e5e5e5;
  background-color: transparent;
}

.ui-btn--secondary:hover:not(:disabled) {
  border-color: #737373;
  background-color: rgba(255, 255, 255, 0.04);
}

.ui-btn--ghost {
  color: #d4d4d4;
  background-color: transparent;
}

.ui-btn--ghost:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.06);
}

.ui-btn--danger {
  border-color: rgba(185, 28, 28, 0.7);
  color: #fca5a5;
  background-color: var(--admin-danger-soft, rgba(185, 28, 28, 0.14));
}

.ui-btn--danger:hover:not(:disabled) {
  background-color: rgba(185, 28, 28, 0.28);
}

.ui-btn__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-btn__spinner {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 9999px;
  animation: ui-btn-spin 640ms linear infinite;
}

@keyframes ui-btn-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-btn__spinner {
    animation-duration: 1600ms;
  }

  .ui-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
