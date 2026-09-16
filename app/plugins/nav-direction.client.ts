/**
 * Vue Router führt in `history.state.position` einen Zähler mit. Fällt er,
 * war es eine Rückwärts-Navigation — die Page-Transition dreht dann die Richtung.
 */
export default defineNuxtPlugin(() => {
  const router = useRouter();
  const { direction } = useNavDirection();

  const currentPosition = () => (window.history.state?.position as number | undefined) ?? 0;
  let lastPosition = currentPosition();

  router.afterEach(() => {
    const position = currentPosition();
    direction.value = position < lastPosition ? "backward" : "forward";
    lastPosition = position;
  });
});
