<template>
  <component
    :is="componentType"
    :to="to"
    :type="componentType === 'button' ? 'button' : undefined"
    class="ui-row"
    :class="{ 'ui-row--interactive': interactive }"
    @click="onClick"
  >
    <span v-if="$slots.leading" class="ui-row__leading">
      <slot name="leading" />
    </span>

    <span class="ui-row__text">
      <span class="ui-row__title">
        <slot name="title">{{ title }}</slot>
      </span>
      <span v-if="subtitle || $slots.subtitle" class="ui-row__subtitle">
        <slot name="subtitle">{{ subtitle }}</slot>
      </span>
    </span>

    <span v-if="$slots.trailing" class="ui-row__trailing" @click.stop>
      <slot name="trailing" />
    </span>

    <span v-else-if="interactive" class="ui-row__chevron" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="m9 6 6 6-6 6" />
      </svg>
    </span>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";

const props = withDefaults(
  defineProps<{
    title?: string;
    subtitle?: string;
    to?: string;
    clickable?: boolean;
  }>(),
  { title: undefined, subtitle: undefined, to: undefined, clickable: false },
);

const emit = defineEmits<{ click: [MouseEvent] }>();

const interactive = computed(() => !!props.to || props.clickable);
const componentType = computed(() => {
  if (props.to) return NuxtLink;
  if (props.clickable) return "button";
  return "div";
});

const onClick = (event: MouseEvent) => {
  if (props.clickable) emit("click", event);
};
</script>

<style scoped>
.ui-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.5rem;
  padding: 0.75rem;
  border: 1px solid var(--admin-border-soft, #2f2f2f);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: var(--admin-surface, #1f1f1f);
  color: inherit;
  text-align: left;
  text-decoration: none;
}

.ui-row--interactive {
  cursor: pointer;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    transform 120ms ease;
}

.ui-row--interactive:hover {
  border-color: #4a4a4a;
  background-color: #242424;
}

.ui-row--interactive:active {
  transform: scale(0.995);
  background-color: #282828;
}

.ui-row__leading {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ui-row__text {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  flex: 1 1 auto;
  min-width: 0;
}

.ui-row__title {
  font-size: 0.9375rem;
  color: #f5f5f5;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-row__subtitle {
  font-size: 0.8125rem;
  color: #8f8f8f;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-row__trailing {
  display: flex;
  align-items: center;
  gap: 0.125rem;
  flex-shrink: 0;
}

.ui-row__chevron {
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  color: #737373;
}

.ui-row__chevron svg {
  width: 100%;
  height: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .ui-row--interactive:active {
    transform: none;
  }
}
</style>
