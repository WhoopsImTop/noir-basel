<template>
  <div class="admin-page">
    <PageHeader title="Gutschein anlegen" back-to="/admin/vouchers" />
    <AdminVoucherForm @saved="router.push('/admin/vouchers')" />
  </div>
</template>

<script setup>
const router = useRouter();
</script>

<style>
#usercentrics-root {
  display: none;
}
</style>
