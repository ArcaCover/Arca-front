/**
 * A short sideways shake for a field that was just refused. Called from the handler that refuses it, not from a class, so a
 * second failed try shakes again. Still with reduced motion: the red border and the message already say it.
 */
export function shake(node: Element | null | undefined): void {
  if (!node || typeof node.animate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  node.animate(
    [0, -6, 5, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })),
    { duration: 320, easing: "ease-out" },
  );
}
