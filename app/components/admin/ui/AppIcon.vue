<template>
  <svg
    class="ui-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, index) in paths" :key="index" :d="d" />
    <circle v-for="(dot, index) in circles" :key="`c-${index}`" :cx="dot[0]" :cy="dot[1]" :r="dot[2]" />
  </svg>
</template>

<script setup lang="ts">
export type IconName =
  | "calendar"
  | "calendar-plus"
  | "users"
  | "user"
  | "clock"
  | "chart"
  | "more"
  | "plus"
  | "edit"
  | "trash"
  | "bell"
  | "download"
  | "logout"
  | "search"
  | "chevron-right"
  | "chevron-left"
  | "check"
  | "tag"
  | "list"
  | "folder"
  | "phone"
  | "message"
  | "mail"
  | "close"
  | "refresh"
  | "cash"
  | "camera"
  | "offline"
  | "pause"
  | "sun"
  | "arrow-up"
  | "arrow-down"
  | "copy"
  | "grip"
  | "image"
  | "zap";

const ICONS: Record<IconName, { paths: string[]; circles?: [number, number, number][] }> = {
  calendar: {
    paths: ["M8 3v3m8-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"],
  },
  "calendar-plus": {
    paths: [
      "M8 3v3m8-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z",
      "M12 12v5m-2.5-2.5h5",
    ],
  },
  users: {
    paths: ["M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1", "M17 11a3 3 0 0 0 0-6m4 14v-1a4 4 0 0 0-3-3.85"],
    circles: [[9.5, 7.5, 3.5]],
  },
  user: {
    paths: ["M19 20v-1a5 5 0 0 0-5-5h-4a5 5 0 0 0-5 5v1"],
    circles: [[12, 7.5, 3.5]],
  },
  clock: {
    paths: ["M12 7.5V12l3 2"],
    circles: [[12, 12, 8.5]],
  },
  chart: {
    paths: ["M4 20h16M7.5 20V11m4.5 9V6m4.5 14v-6"],
  },
  // Punkte als Mini-Pfade mit runden Enden — so bleibt die Farbe an `currentColor`.
  more: {
    paths: ["M5.5 12h.01", "M12 12h.01", "M18.5 12h.01"],
  },
  plus: {
    paths: ["M12 5v14m-7-7h14"],
  },
  edit: {
    paths: ["M4 20h4l10-10-4-4L4 16v4Z", "M14.5 5.5 18 9"],
  },
  trash: {
    paths: ["M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13M10 11v6m4-6v6"],
  },
  bell: {
    paths: ["M15 17h5l-1.4-1.4a2 2 0 0 1-.6-1.4V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h11m0 0v1a3 3 0 0 1-6 0v-1"],
  },
  download: {
    paths: ["M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"],
  },
  logout: {
    paths: ["M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3", "M11 8 7 12l4 4m-4-4h9"],
  },
  search: {
    paths: ["m20 20-4.2-4.2"],
    circles: [[10.5, 10.5, 6.5]],
  },
  "chevron-right": {
    paths: ["m9 6 6 6-6 6"],
  },
  "chevron-left": {
    paths: ["m15 6-6 6 6 6"],
  },
  check: {
    paths: ["m5 13 4 4L19 7"],
  },
  tag: {
    paths: ["M12.5 3.5H20V11l-9 9-7.5-7.5 9-9Z"],
    circles: [[16.5, 7.5, 1.2]],
  },
  list: {
    paths: ["M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"],
  },
  folder: {
    paths: ["M4 7a1 1 0 0 1 1-1h4l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7Z"],
  },
  phone: {
    paths: [
      "M6 3h3l1.5 4-2 1.5a11 11 0 0 0 5 5L15 11.5 19 13v3a2 2 0 0 1-2.2 2A15 15 0 0 1 4 5.2A2 2 0 0 1 6 3Z",
    ],
  },
  message: {
    paths: ["M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9l-5 4V6Z"],
  },
  mail: {
    paths: ["M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z", "m3.5 7 8.5 6 8.5-6"],
  },
  close: {
    paths: ["M6 6l12 12M18 6 6 18"],
  },
  refresh: {
    paths: ["M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4"],
  },
  cash: {
    paths: ["M3 7h18v10H3V7Z", "M7 12h.01M17 12h.01"],
    circles: [[12, 12, 2.5]],
  },
  camera: {
    paths: ["M4 8h3l1.5-2h7L17 8h3v11H4V8Z"],
    circles: [[12, 13, 3.5]],
  },
  offline: {
    paths: ["M3 3l18 18", "M8.5 16.5a5 5 0 0 1 7 0M5.5 13a9 9 0 0 1 4-2.4M18.5 13a9 9 0 0 0-6-2.9M2.5 9.5a13 13 0 0 1 4-2.6"],
  },
  pause: {
    paths: ["M9 6v12m6-12v12"],
  },
  sun: {
    paths: ["M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"],
    circles: [[12, 12, 4]],
  },
  "arrow-up": {
    paths: ["M12 19V5m0 0-6 6m6-6 6 6"],
  },
  "arrow-down": {
    paths: ["M12 5v14m0 0-6-6m6 6 6-6"],
  },
  copy: {
    paths: ["M9 9h10v11H9V9Z", "M15 9V4H5v11h4"],
  },
  grip: {
    paths: ["M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"],
  },
  image: {
    paths: ["M4 5h16v14H4V5Z", "m4 16 5-5 4 4 2-2 5 5"],
    circles: [[15.5, 9, 1.5]],
  },
  zap: {
    paths: ["M13 3 5 14h6l-1 7 8-11h-6l1-7Z"],
  },
};

const props = withDefaults(defineProps<{ name: IconName; strokeWidth?: number }>(), {
  strokeWidth: 1.6,
});

const paths = computed(() => ICONS[props.name]?.paths ?? []);
const circles = computed(() => ICONS[props.name]?.circles ?? []);
</script>

<style scoped>
.ui-icon {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
