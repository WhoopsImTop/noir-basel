<template>
  <div class="admin-page">
    <PageHeader title="Gutscheine" subtitle="Rabattcodes für Online-Buchungen">
      <template #trailing>
        <AppIconButton label="Neuer Gutschein" to="/admin/vouchers/new">
          <AppIcon name="plus" :stroke-width="2" />
        </AppIconButton>
      </template>
      <template #actions>
        <AppButton variant="secondary" to="/admin/services">Leistungen</AppButton>
      </template>
    </PageHeader>

    <AppSkeleton v-if="pending" :lines="3" variant="card" label="Gutscheine werden geladen" />

    <EmptyState v-else-if="vouchers.length === 0" title="Noch keine Gutscheine angelegt">
      <AppButton variant="primary" to="/admin/vouchers/new">Gutschein anlegen</AppButton>
    </EmptyState>

    <div v-else class="vouchers">
      <ListRow
        v-for="voucher in vouchers"
        :key="voucher.id"
        :title="voucher.code"
        :subtitle="voucherSubtitle(voucher)"
      >
        <template #trailing>
          <span class="vouchers__state" :class="voucher.is_active ? 'vouchers__state--on' : 'vouchers__state--off'">
            {{ voucher.is_active ? "Aktiv" : "Inaktiv" }}
          </span>
          <AppIconButton label="Bearbeiten" :to="`/admin/vouchers/${voucher.id}/edit`">
            <AppIcon name="edit" />
          </AppIconButton>
          <AppIconButton
            label="Löschen"
            danger
            :disabled="busyId === voucher.id"
            @click="removeVoucher(voucher.id)"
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

const { data, pending, refresh } = await useAsyncData("admin-vouchers", () => api.getVouchers());

const vouchers = computed(() => data.value ?? []);

const voucherSubtitle = (voucher) => {
  const value = voucher.type === "percent" ? `${voucher.value}%` : `${voucher.value} CHF`;
  const used = voucher.max_redemptions_total
    ? `${voucher.redemptions_count ?? 0}/${voucher.max_redemptions_total}`
    : `${voucher.redemptions_count ?? 0}`;
  return [voucher.name, value, `${used} Einlösungen`].filter(Boolean).join(" · ");
};

const removeVoucher = async (id) => {
  const ok = await confirm({
    title: "Gutschein löschen?",
    body: "Bereits eingelöste Buchungen bleiben unverändert.",
    confirmLabel: "Löschen",
    danger: true,
  });
  if (!ok) return;

  busyId.value = id;
  try {
    await api.deleteVoucher(id);
    toast.success("Gutschein wurde gelöscht.");
    await refresh();
  } catch (error) {
    toast.fromError(error, "Gutschein konnte nicht gelöscht werden.");
  } finally {
    busyId.value = null;
  }
};
</script>

<style scoped>
.vouchers {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.vouchers__state {
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}

.vouchers__state--on {
  color: #bbf7d0;
  background-color: rgba(21, 128, 61, 0.28);
}

.vouchers__state--off {
  color: #d4d4d4;
  background-color: #333;
}
</style>

<style>
#usercentrics-root {
  display: none;
}
</style>
