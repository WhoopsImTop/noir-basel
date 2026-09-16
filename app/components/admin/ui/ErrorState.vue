<template>
  <div class="ui-error" role="alert">
    <p class="ui-error__title">{{ title }}</p>
    <p v-if="message" class="ui-error__message">{{ message }}</p>
    <AppButton v-if="retryable" variant="secondary" size="sm" :loading="retrying" @click="emit('retry')">
      Erneut versuchen
    </AppButton>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string;
    message?: string;
    retryable?: boolean;
    retrying?: boolean;
  }>(),
  {
    title: "Daten konnten nicht geladen werden",
    message: undefined,
    retryable: true,
    retrying: false,
  },
);

const emit = defineEmits<{ retry: [] }>();
</script>

<style scoped>
.ui-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 1rem;
  border: 1px solid rgba(185, 28, 28, 0.5);
  border-radius: var(--admin-radius, 0.75rem);
  background-color: rgba(185, 28, 28, 0.1);
}

.ui-error__title {
  font-size: 0.875rem;
  font-weight: 500;
  color: #fecaca;
}

.ui-error__message {
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #d4d4d4;
  overflow-wrap: anywhere;
}
</style>
