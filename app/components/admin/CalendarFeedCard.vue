<template>
  <AppSection :title="title" flush>
    <ListRow
      :title="rowTitle"
      :subtitle="open ? 'Ausblenden' : 'Link anzeigen'"
      clickable
      @click="open = !open"
    >
      <template #leading>
        <span class="feed__icon"><AppIcon name="calendar" /></span>
      </template>
    </ListRow>

    <template v-if="open">
      <p class="feed__hint">{{ hint }}</p>

      <ErrorState v-if="errorMessage" :message="errorMessage" :retrying="loading" @retry="load" />

      <AppSkeleton v-else-if="loading" :lines="2" variant="text" label="Link wird erzeugt" />

      <template v-else-if="feed">
        <AppField :model-value="feed.url" label="Feed-URL" readonly />

        <div class="feed__actions">
          <AppButton variant="secondary" @click="copyUrl">
            {{ copied ? "Kopiert" : "Kopieren" }}
          </AppButton>

          <AppButton v-if="forSelf" variant="primary" :href="feed.webcal_url">
            In Apple Kalender öffnen
          </AppButton>

          <AppButton v-else-if="canShare" variant="primary" @click="share">Teilen</AppButton>

          <AppButton v-if="!forSelf" variant="secondary" :href="mailtoLink">
            Per E-Mail senden
          </AppButton>
        </div>

        <AppButton variant="ghost" size="sm" :loading="rotating" @click="rotate">
          Neuen Link erzeugen
        </AppButton>
      </template>
    </template>
  </AppSection>
</template>

<script setup lang="ts">
import type { CalendarFeed } from "~/composables/useBookingApi";

const props = withDefaults(
  defineProps<{
    /** Ohne ID wird der eigene Feed über /me geladen. */
    employeeId?: number | string | null;
    employeeName?: string;
    employeeEmail?: string | null;
    title?: string;
  }>(),
  {
    employeeId: null,
    employeeName: "",
    employeeEmail: null,
    title: "Kalender-Abo",
  },
);

const api = useBookingApi();
const toast = useToast();
const { confirm } = useConfirm();
const { isAdmin } = useAuth();

const open = ref(false);
const loading = ref(false);
const rotating = ref(false);
const copied = ref(false);
const errorMessage = ref("");
const feed = ref<CalendarFeed | null>(null);
const canShare = ref(false);

const forSelf = computed(() => props.employeeId == null);

const rowTitle = computed(() =>
  forSelf.value ? "Kalender abonnieren" : "Kalender-Link für Apple Kalender",
);

const hint = computed(() => {
  if (forSelf.value) {
    return isAdmin.value
      ? "Dein Feed enthält alle Termine (Leistung – Kunde – Mitarbeiter) und Pausen."
      : "Dein Feed enthält nur deine eigenen Termine und Pausen.";
  }

  return feed.value?.scope === "all"
    ? "Achtung: Dieses Konto ist Admin — der Link enthält den kompletten Salonkalender, nicht nur die eigenen Termine."
    : "Mit diesem Link sieht der Mitarbeiter seine Termine und Pausen in Apple Kalender, Google Kalender oder Outlook — ohne die App zu installieren.";
});

const displayName = computed(() => props.employeeName || feed.value?.employee?.name || "");

const shareText = computed(() => {
  if (!feed.value) return "";
  const greeting = displayName.value ? `Hallo ${displayName.value},` : "Hallo,";

  return [
    greeting,
    "",
    "hier ist dein persönlicher Kalender-Link von NOIR BASEL. Damit siehst du deine Termine und Pausen direkt in deinem Kalender — die App brauchst du dafür nicht.",
    "",
    "Auf iPhone oder iPad: Link antippen und das Abo bestätigen.",
    feed.value.webcal_url,
    "",
    'Falls das nicht klappt, im Kalender "Kalenderabo hinzufügen" wählen und diese Adresse einfügen:',
    feed.value.url,
    "",
    "Der Link ist persönlich — bitte nicht weitergeben.",
  ].join("\n");
});

const mailtoLink = computed(() => {
  const to = props.employeeEmail || feed.value?.employee?.email || "";
  const subject = encodeURIComponent("Dein Kalender-Link für NOIR BASEL");
  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(shareText.value)}`;
});

const fetchFeed = () =>
  forSelf.value
    ? api.getCalendarFeed()
    : api.getEmployeeCalendarFeed(props.employeeId as number | string);

const load = async () => {
  loading.value = true;
  errorMessage.value = "";
  try {
    feed.value = await fetchFeed();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "Link konnte nicht erzeugt werden.";
  } finally {
    loading.value = false;
  }
};

/** Der Token wird serverseitig beim ersten Abruf angelegt — deshalb erst auf Klick. */
watch(open, (value) => {
  if (value && !feed.value && !loading.value) load();
});

const copyUrl = async () => {
  if (!feed.value) return;
  try {
    await navigator.clipboard.writeText(feed.value.url);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    toast.error("Kopieren ist in diesem Browser nicht möglich.");
  }
};

const share = async () => {
  if (!feed.value) return;
  try {
    await navigator.share({ title: "Kalender-Link NOIR BASEL", text: shareText.value });
  } catch (error) {
    // Abbruch durch den Nutzer ist kein Fehler.
    if ((error as Error)?.name !== "AbortError") {
      toast.error("Teilen hat nicht funktioniert.");
    }
  }
};

const rotate = async () => {
  const ok = await confirm({
    title: "Neuen Kalender-Link erzeugen?",
    body: forSelf.value
      ? "Der alte Link wird sofort ungültig. Bereits eingerichtete Abos müssen neu abonniert werden."
      : "Der alte Link wird sofort ungültig. Der Mitarbeiter muss das Abo mit dem neuen Link neu einrichten.",
    confirmLabel: "Erneuern",
    danger: true,
  });
  if (!ok) return;

  rotating.value = true;
  try {
    feed.value = forSelf.value
      ? await api.rotateCalendarFeed()
      : await api.rotateEmployeeCalendarFeed(props.employeeId as number | string);
    toast.success("Neuer Kalender-Link erzeugt.");
  } catch (error) {
    toast.fromError(error, "Link konnte nicht erneuert werden.");
  } finally {
    rotating.value = false;
  }
};

onMounted(() => {
  canShare.value = typeof navigator !== "undefined" && typeof navigator.share === "function";
});
</script>

<style scoped>
.feed__icon {
  display: inline-flex;
  width: 1.25rem;
  height: 1.25rem;
  color: #a3a3a3;
}

.feed__hint {
  font-size: 0.75rem;
  line-height: 1.5;
  color: #8f8f8f;
}

.feed__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.feed__actions > * {
  flex: 1 1 9rem;
}
</style>
