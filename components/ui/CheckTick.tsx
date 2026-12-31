/**
 * The tick of a checkbox or a radio, always mounted so it can draw itself in and fade out (.check-tick in globals.css).
 * Decorative: the real input beside it carries the state.
 */
export function CheckTick({ checked, className = "h-3 w-3 text-white" }: { checked: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" data-checked={checked || undefined} className={`check-tick ${className}`}>
      <path d="M2.4 6.4 5 8.9 9.7 3.5" pathLength={1} />
    </svg>
  );
}
