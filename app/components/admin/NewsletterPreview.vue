<template>
  <div class="np">
    <div class="np__bar">
      <span class="np__label">Vorschau<span v-if="loading" class="np__busy"> · aktualisiert …</span></span>
      <SegmentedControl v-model="device" :options="deviceOptions" aria-label="Vorschaugrösse" />
    </div>
    <div class="np__stage">
      <iframe
        class="np__frame"
        :class="{ 'np__frame--mobile': device === 'mobile' }"
        title="Mail-Vorschau"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        :srcdoc="html"
      />
      <p v-if="failed && !html" class="np__failed">Vorschau konnte nicht geladen werden.</p>
    </div>
    <p class="np__note">Beispielname „Anna Muster“. Bilder und Links funktionieren wie in der echten Mail.</p>
  </div>
</template>

<script setup lang="ts">
import type { MailBlock } from "~/types/booking";

const props = defineProps<{ subject: string; blocks: MailBlock[] }>();

const api = useBookingApi();
const device = ref<"desktop" | "mobile">("desktop");
const deviceOptions = [
  { value: "desktop", label: "Desktop" },
  { value: "mobile", label: "Handy" },
];
const html = ref("");
const loading = ref(false);
const failed = ref(false);

let timer: ReturnType<typeof setTimeout> | null = null;
let requestId = 0;

const refresh = async () => {
  const id = ++requestId;
  loading.value = true;
  try {
    const result = await api.previewNewsletter({ subject: props.subject || "Vorschau", blocks: props.blocks });
    // Ältere, langsamere Antworten nicht über neuere schreiben.
    if (id === requestId) {
      // Links in einem neuen Tab öffnen statt im kleinen Vorschaufenster.
      html.value = result.html.replace("<head>", '<head><base target="_blank">');
      failed.value = false;
    }
  } catch {
    if (id === requestId) failed.value = true;
  } finally {
    if (id === requestId) loading.value = false;
  }
};

watch(
  () => [props.subject, props.blocks],
  () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(refresh, 600);
  },
  { deep: true },
);

onMounted(refresh);
onBeforeUnmount(() => timer && clearTimeout(timer));
</script>

<style scoped>
.np {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.np__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.np__label {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a3a3a3;
}

.np__busy {
  font-weight: 400;
  letter-spacing: 0.04em;
  text-transform: none;
  color: #737373;
}

.np__stage {
  position: relative;
  display: flex;
  justify-content: center;
  padding: 0.75rem;
  border: 1px solid var(--admin-border-soft, #333);
  border-radius: 0.75rem;
  background-color: #2a2a2a;
}

.np__frame {
  width: 100%;
  height: min(78vh, 900px);
  border: 0;
  border-radius: 0.5rem;
  background: #f4f4f4;
  transition: width 200ms ease;
}

.np__frame--mobile {
  width: 375px;
  max-width: 100%;
}

.np__failed {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 0.875rem;
  color: #a3a3a3;
}

.np__note {
  font-size: 0.75rem;
  color: #737373;
}
</style>
