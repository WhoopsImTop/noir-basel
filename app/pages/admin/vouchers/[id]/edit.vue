<template>
  <div class="admin-page">
    <PageHeader title="Gutschein bearbeiten" :subtitle="voucher?.code" back-to="/admin/vouchers" />

    <AppSkeleton v-if="pending" :lines="4" variant="card" label="Gutschein wird geladen" />

    <AdminVoucherForm v-else-if="voucher" :initial="voucher" @saved="router.push('/admin/vouchers')" />

    <ErrorState v-else title="Gutschein nicht gefunden" :retryable="false" />
  </div>
</template>

<script setup>
const api = useBookingApi();
const router = useRouter();
const route = useRoute();

const { data: voucher, pending } = await useAsyncData(`admin-voucher-${route.params.id}`, () =>
  api.getVoucher(route.params.id),
);
</script>

<style>
#usercentrics-root {
  display: none;
}
</style>
