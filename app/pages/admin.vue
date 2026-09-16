<template>
  <!-- Die CSS-Variablen liegen auf dem Wrapper, damit sowohl die ein- als auch
       die austretende Seite die aktuelle Navigationsrichtung sieht. -->
  <div class="admin-transition" :style="transitionStyle">
    <NuxtPage :transition="{ name: 'admin-nav', mode: 'out-in' }" />
  </div>
</template>

<script setup lang="ts">
defineI18nRoute(false);

definePageMeta({
  layout: "admin",
  middleware: "auth",
});

const { transitionStyle } = useNavDirection();
</script>

<style scoped>
.admin-transition {
  min-height: 100%;
  overflow-x: hidden;
}
</style>
