// https://nuxt.com/docs/api/configuration/nuxt-config
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { filterBrokenPrecacheUrls } from "./pwa.manifest-transform";

const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || "https://noir-basel.com";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  ssr: true,

  // Der Admin-Bereich wird nur im Browser gerendert: Er braucht kein SEO, und seine Inhalte
  // hängen vom Login und von lokal gespeicherten Daten ab. Vorgerendertes HTML wäre dort
  // immer "leer" und würde beim Start im Browser nicht passen (Hydration-Mismatch).
  // Die öffentlichen Seiten bleiben statisch vorgerendert (schnell, gut für Google).
  // `prerender: false`: Sonst erzeugt der Crawler für jede Admin-Seite eine eigene HTML-Datei
  // samt `_payload.json` mit `data: undefined`. Beim direkten Aufruf (oder Neuladen) übernimmt
  // Nuxt das, und jedes `useAsyncData` scheitert mit "Cannot set properties of undefined".
  // Ohne eigene Dateien liefert `.htaccess` die Admin-URLs über die SPA-Hülle `200.html` aus.
  routeRules: {
    "/admin": { ssr: false, prerender: false },
    "/admin/**": { ssr: false, prerender: false },
  },

  nitro: {
    preset: "static",
    prerender: {
      crawlLinks: true,
      failOnError: false,
    },
  },

  hooks: {
    // `public/.htaccess` leitet jede unbekannte URL (z. B. `/admin/bookees/9472` beim
    // direkten Aufruf im Browser) serverseitig auf `/200.html` um. Nuxt erzeugt dafür
    // beim `nuxt generate` selbst eine neutrale SPA-Hülle (200.html/404.html), die jede
    // Route im Browser rendern kann. Nur falls sie fehlt, wird die Startseite kopiert —
    // die passt aber nicht zu anderen Routen und ist deshalb nur eine Notlösung.
    async "nitro:init"(nitro) {
      nitro.hooks.hook("prerender:done", async () => {
        const { publicDir } = nitro.options.output;
        const indexHtml = join(publicDir, "index.html");
        if (!existsSync(indexHtml)) return;

        const html = await readFile(indexHtml, "utf-8");
        await Promise.all(
          ["200.html", "404.html"]
            .map((file) => join(publicDir, file))
            .filter((file) => !existsSync(file))
            .map((file) => writeFile(file, html)),
        );
      });
    },
  },
  runtimeConfig: {
    public: {
      /** Basis-URL der Booking-API inkl. `/api` — z. B. `http://127.0.0.1:8000/api` */
      apiBase: "https://barber-mo.com/api",
    },
  },
  modules: ["@pinia/nuxt", "@nuxtjs/i18n", "@vite-pwa/nuxt"],
  // Das Admin-UI-Kit wird ohne Pfad-Prefix registriert (<AppButton> statt <AdminUiAppButton>).
  components: [{ path: "~/components/admin/ui", pathPrefix: false }, "~/components"],
  experimental: {
    scanPageMeta: true,
  },

  //import font
  app: {
    head: {
      title: "NOIR BASEL – Luxury Hair Salon in Basel",
      meta: [
        {
          charset: "utf-8",
        },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        {
          name: "description",
          content:
            "NOIR BASEL: luxury hair salon Basel, premium Friseur Basel, high-end hairdresser. Präzision, Ruhe und zeitlose Eleganz.",
        },
        { property: "og:type", content: "website" },
        { property: "og:image", content: `${siteUrl}/og-image.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: `${siteUrl}/og-image.png` },
      ],
      link: [
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap",
        },
        {
          rel: "stylesheet",
          href: "https://use.typekit.net/rrg2hzi.css",
        },
        {
          rel: "icon",
          type: "image/png",
          sizes: "32x32",
          href: "/favicon.png",
        },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
      ],
      script: [
        {
          src: "https://app.eu.usercentrics.eu/browser-ui/latest/loader.js",
          id: "usercentrics-cmp",
          async: true,
          "data-eu-mode": "true",
          "data-settings-id": "lNciREqJBOwvzD",
        },
      ],
    },
  },
  devtools: { enabled: true },
  css: ["./app/assets/css/main.css"],
  vite: {
    plugins: [tailwindcss()], 
    optimizeDeps: {
      include: [
        '@vue/devtools-core',
        '@vue/devtools-kit',
        'gsap',
        'gsap/ScrollTrigger',
        'three',
      ]
    }
  },
  i18n: {
    defaultLocale: "de",
    strategy: "prefix_except_default",
    detectBrowserLanguage: false,
    locales: [
      { code: "de", language: "de-DE", name: "Deutsch", file: "de.json" },
      { code: "en", language: "en-GB", name: "English", file: "en.json" },
      { code: "fr", language: "fr-FR", name: "Français", file: "fr.json" },
      { code: "it", language: "it-IT", name: "Italiano", file: "it.json" },
    ],
    // v10: langDir ist relativ zu <rootDir>/i18n — ../locales zeigt auf die kanonischen Dateien im Projektroot
    langDir: "../locales",
  },

  pwa: {
    // "prompt" statt "autoUpdate": das Admin-UI fragt vor dem Reload, damit kein
    // halb ausgefülltes Formular unter dem Nutzer weggeladen wird.
    registerType: "prompt",
    manifest: {
      name: "NOIR Admin",
      short_name: "NOIR Admin",
      description: "Terminverwaltung für NOIR BASEL",
      theme_color: "#171717",
      background_color: "#171717",
      display: "standalone",
      display_override: ["standalone", "minimal-ui"],
      start_url: "/admin",
      scope: "/",
      id: "/admin",
      icons: [
        {
          src: "/pwa-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/pwa-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/pwa-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    workbox: {
      // Kein navigateFallback: Diese App ist mehrseitig vorgerendert (nuxt generate),
      // keine Single-Shell-SPA. Ein SW-seitiger navigateFallback auf /200.html würde
      // *jede* volle Seiten-Navigation (Reload, <a href>-Links, Direktaufrufe) auf den
      // gecachten Inhalt der Startseite umleiten, sobald der SW aktiv ist. Der Fallback
      // für wirklich nicht vorgerenderte Routen läuft bereits serverseitig über
      // public/.htaccess (Rewrite auf /200.html nur wenn keine echte Datei existiert).
      importScripts: ["/admin-push-handler.js"],
      globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,webmanifest}"],
      globIgnores: ["**/node_modules/**"],
      manifestTransforms: [filterBrokenPrecacheUrls],
      runtimeCaching: [
        {
          // Nur öffentliche Stammdaten (Leistungen, Kategorien, Öffnungszeiten,
          // Team, Settings). Termine, Kunden und Gutscheine bleiben ungecacht,
          // damit keine Personendaten im Cache-Storage liegen.
          urlPattern:
            /^https?:\/\/[^/]+\/api\/(service|service-categories|business-hours|employees\/team|v2\/settings)(\/|\?|$)/,
          handler: "NetworkFirst",
          method: "GET",
          options: {
            cacheName: "noir-api-public",
            networkTimeoutSeconds: 4,
            // Kurz gehalten (statt z.B. 24h): Preise (auch mitarbeiterspezifische
            // Abweichungen/Befristungen) sollen nach einer Änderung im Admin praktisch
            // sofort sichtbar sein, nicht erst nach Ablauf eines langen Caches.
            expiration: { maxEntries: 80, maxAgeSeconds: 5 * 60 },
            cacheableResponse: { statuses: [200] },
          },
        },
      ],
    },
    client: {
      installPrompt: true,
    },
    devOptions: {
      enabled: true,
      type: "module",
    },
  },
});
