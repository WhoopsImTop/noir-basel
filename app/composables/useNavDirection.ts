export type NavDirection = "forward" | "backward";

/**
 * Merkt sich, ob die letzte Navigation vorwärts (Push) oder zurück (Back) ging,
 * damit die Page-Transition in die passende Richtung läuft.
 */
export const useNavDirection = () => {
  const direction = useState<NavDirection>("admin-nav-direction", () => "forward");

  const transitionStyle = computed(() =>
    direction.value === "forward"
      ? { "--nav-enter-x": "1.25rem", "--nav-leave-x": "-0.75rem" }
      : { "--nav-enter-x": "-1.25rem", "--nav-leave-x": "0.75rem" },
  );

  return { direction, transitionStyle };
};
