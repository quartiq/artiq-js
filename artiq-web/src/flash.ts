export const flash = (node: HTMLElement, value?: string) => {
  let prev = value;
  let anim: Animation | undefined;

  const play = () => {
    anim?.cancel();

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    anim = node.animate(
      [
        { backgroundColor: "var(--color-flash)" },
        { backgroundColor: "transparent" },
      ],
      { duration: 900, easing: "ease-out" },
    );
  };

  return {
    update: (val?: string) => {
      if (val === prev) return;
      prev = val;
      play();
    },
    destroy: () => anim?.cancel(),
  };
};
