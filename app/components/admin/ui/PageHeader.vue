<template>
  <header class="ui-page-header">
    <div class="ui-page-header__top">
      <AppIconButton v-if="backTo || back" label="Zurück" @click="goBack">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </AppIconButton>

      <div class="ui-page-header__text">
        <h1 class="ui-page-header__title">{{ title }}</h1>
        <p v-if="subtitle" class="ui-page-header__subtitle">{{ subtitle }}</p>
      </div>

      <div v-if="$slots.trailing" class="ui-page-header__trailing">
        <slot name="trailing" />
      </div>
    </div>

    <div v-if="$slots.actions" class="ui-page-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    /** Zielroute für den Zurück-Button; ohne Angabe wird die History genutzt. */
    backTo?: string;
    back?: boolean;
  }>(),
  { subtitle: undefined, backTo: undefined, back: false },
);

const router = useRouter();

const goBack = () => {
  if (props.backTo) {
    router.push(props.backTo);
    return;
  }
  router.back();
};
</script>

<style scoped>
.ui-page-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.ui-page-header__top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ui-page-header__text {
  flex: 1 1 auto;
  min-width: 0;
}

.ui-page-header__title {
  font-size: 1.125rem;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: #fff;
  overflow-wrap: anywhere;
}

.ui-page-header__subtitle {
  margin-top: 0.125rem;
  font-size: 0.8125rem;
  color: #a3a3a3;
}

.ui-page-header__trailing {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

/* Actions brechen auf schmalen Screens um, statt den Titel zu quetschen. */
.ui-page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.ui-page-header__actions > :deep(*) {
  flex: 1 1 8rem;
}

@media (min-width: 640px) {
  .ui-page-header__actions > :deep(*) {
    flex: 0 0 auto;
  }
}
</style>
