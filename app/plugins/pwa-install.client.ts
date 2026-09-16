/**
 * `beforeinstallprompt` feuert früh — der Listener muss stehen, bevor das
 * Admin-Layout überhaupt gemountet ist, sonst geht das Event verloren.
 */
export default defineNuxtPlugin(() => {
  usePwaInstall().registerListener();
});
