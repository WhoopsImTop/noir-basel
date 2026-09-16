<template>
  <div class="admin-page">
    <PageHeader title="Kategorien" subtitle="Gruppierung der Leistungen">
      <template #trailing>
        <AppIconButton label="Neue Kategorie" to="/admin/categories/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
      <template #actions>
        <AppButton variant="secondary" to="/admin/services">Leistungen</AppButton>
      </template>
    </PageHeader>

    <AppSkeleton v-if="pending" :lines="4" variant="card" label="Kategorien werden geladen" />

    <EmptyState v-else-if="categories.length === 0" title="Noch keine Kategorien angelegt">
      <AppButton variant="primary" to="/admin/categories/new">Kategorie anlegen</AppButton>
    </EmptyState>

    <div v-else class="categories">
      <ListRow
        v-for="category in categories"
        :key="category.id"
        :title="category.name"
        :subtitle="`Reihenfolge: ${category.sort_order}`"
      >
        <template #trailing>
          <AppIconButton label="Bearbeiten" :to="`/admin/categories/${category.id}/edit`">
            <AppIcon name="edit" />
          </AppIconButton>
          <AppIconButton
            label="Löschen"
            danger
            :disabled="busyId === category.id"
            @click="removeCategory(category.id)"
          >
            <AppIcon name="trash" />
          </AppIconButton>
        </template>
      </ListRow>
    </div>
  </div>
</template>

<script setup>
const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();

const busyId = ref(null);

const { data, pending, refresh } = await useAsyncData("service-categories", () =>
  api.getServiceCategories(),
);

const categories = computed(() => data.value ?? []);

const removeCategory = async (id) => {
  const ok = await confirm({
    title: "Kategorie löschen?",
    body: "Leistungen der Kategorie bleiben bestehen, verlieren aber ihre Zuordnung.",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyId.value = id;
  try {
    await api.deleteServiceCategory(id);
    toast.success("Kategorie wurde gelöscht.");
    await refresh();
  } catch (error) {
    toast.fromError(error, "Kategorie konnte nicht gelöscht werden.");
  } finally {
    busyId.value = null;
  }
};
</script>

<style scoped>
.categories {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
