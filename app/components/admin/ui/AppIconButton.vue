<template>
  <component
    :is="componentType"
    :class="['ui-icon-btn', { 'ui-icon-btn--active': active, 'ui-icon-btn--danger': danger }]"
    :type="isButton ? 'button' : undefined"
    :to="to"
    :disabled="isButton ? disabled : undefined"
    :title="label"
    :aria-label="label"
    @click="onClick"
  >
    <span class="ui-icon-btn__inner">
      <slot />
    </span>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";

const props = withDefaults(
  defineProps<{
    label: string;
    active?: boolean;
    danger?: boolean;
    disabled?: boolean;
    to?: string;
  }>(),
  { active: false, danger: false, disabled: false, to: undefined },
);

const emit = defineEmits<{ click: [MouseEvent] }>();

const isButton = computed(() => !props.to);
const componentType = computed(() => (props.to ? NuxtLink : "button"));

const onClick = (event: MouseEvent) => {
  if (props.disabled) {
    event.preventDefault();
    return;
  }
  emit("click", event);
};
</script>

<style scoped>
.ui-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--tap-min, 44px);
  height: var(--tap-min, 44px);
  flex-shrink: 0;
  border: none;
  border-radius: 9999px;
  color: #d4d4d4;
  background: transparent;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    color 160ms ease,
    transform 120ms ease;
}

.ui-icon-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.07);
  color: #fff;
}

.ui-icon-btn:active:not(:disabled) {
  transform: scale(0.92);
}

.ui-icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ui-icon-btn--active {
  color: var(--admin-gold-bright, #d4a574);
  background-color: var(--admin-gold-soft, rgba(143, 108, 63, 0.16));
}

.ui-icon-btn--danger {
  color: #fca5a5;
}

.ui-icon-btn--danger:hover:not(:disabled) {
  background-color: rgba(185, 28, 28, 0.2);
  color: #fecaca;
}

/* Icons kommen als <img>/<svg> in unterschiedlichen Grössen — hier normalisiert. */
.ui-icon-btn__inner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
}

.ui-icon-btn__inner :deep(img),
.ui-icon-btn__inner :deep(svg) {
  width: 100%;
  height: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .ui-icon-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
