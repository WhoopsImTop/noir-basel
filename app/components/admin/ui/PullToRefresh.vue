<template>
  <div ref="root" class="ui-ptr">
    <div
      class="ui-ptr__indicator"
      :class="{ 'ui-ptr__indicator--active': refreshing || pull > 0 }"
      :style="{ transform: `translateY(${indicatorOffset}px)`, opacity: indicatorOpacity }"
      aria-hidden="true"
    >
      <span class="ui-ptr__spinner" :class="{ 'ui-ptr__spinner--spinning': refreshing }" />
    </div>

    <div :style="{ transform: `translateY(${contentOffset}px)` }" class="ui-ptr__content">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ refreshing?: boolean; disabled?: boolean }>(), {
  refreshing: false,
  disabled: false,
});

const emit = defineEmits<{ refresh: [] }>();

const TRIGGER_DISTANCE = 72;
const MAX_PULL = 96;

const root = ref<HTMLElement | null>(null);
const pull = ref(0);

let scroller: HTMLElement | null = null;
let startY = 0;
let tracking = false;

const contentOffset = computed(() => (props.refreshing ? 40 : pull.value));
const indicatorOffset = computed(() => Math.min(contentOffset.value, MAX_PULL) - 8);
const indicatorOpacity = computed(() => {
  if (props.refreshing) return 1;
  return Math.min(1, pull.value / TRIGGER_DISTANCE);
});

const atTop = () => !scroller || scroller.scrollTop <= 0;

const onTouchStart = (event: TouchEvent) => {
  if (props.disabled || props.refreshing || event.touches.length !== 1 || !atTop()) return;
  tracking = true;
  startY = event.touches[0]!.clientY;
};

const onTouchMove = (event: TouchEvent) => {
  if (!tracking) return;

  const delta = event.touches[0]!.clientY - startY;
  if (delta <= 0 || !atTop()) {
    pull.value = 0;
    tracking = false;
    return;
  }

  // Gedämpft, damit sich das Ziehen nach Widerstand anfühlt statt nach Sprung.
  pull.value = Math.min(MAX_PULL, delta * 0.45);
  if (event.cancelable) {
    event.preventDefault();
  }
};

const onTouchEnd = () => {
  if (!tracking) return;
  tracking = false;

  if (pull.value >= TRIGGER_DISTANCE * 0.65) {
    emit("refresh");
  }
  pull.value = 0;
};

watch(
  () => props.refreshing,
  (value) => {
    if (!value) pull.value = 0;
  },
);

onMounted(() => {
  scroller = root.value?.closest<HTMLElement>(".admin-app__main") ?? null;
  const element = root.value;
  if (!element) return;
  element.addEventListener("touchstart", onTouchStart, { passive: true });
  element.addEventListener("touchmove", onTouchMove, { passive: false });
  element.addEventListener("touchend", onTouchEnd, { passive: true });
  element.addEventListener("touchcancel", onTouchEnd, { passive: true });
});

onUnmounted(() => {
  const element = root.value;
  if (!element) return;
  element.removeEventListener("touchstart", onTouchStart);
  element.removeEventListener("touchmove", onTouchMove);
  element.removeEventListener("touchend", onTouchEnd);
  element.removeEventListener("touchcancel", onTouchEnd);
});
</script>

<style scoped>
.ui-ptr {
  position: relative;
}

.ui-ptr__indicator {
  position: absolute;
  top: 0;
  left: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  margin-left: -1rem;
  border-radius: 9999px;
  background-color: #262626;
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms ease;
}

.ui-ptr__spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid var(--admin-gold-bright, #d4a574);
  border-top-color: transparent;
  border-radius: 9999px;
}

.ui-ptr__spinner--spinning {
  animation: ui-ptr-spin 700ms linear infinite;
}

.ui-ptr__content {
  transition: transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

@keyframes ui-ptr-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ptr__content {
    transition: none;
  }

  .ui-ptr__spinner--spinning {
    animation-duration: 1600ms;
  }
}
</style>
