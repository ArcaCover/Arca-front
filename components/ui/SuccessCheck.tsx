/**
 * The ring and the tick that draw themselves once when something is done: the scan, the code, the policy. Decorative: the words
 * beside it say what happened. The whole drawing takes 560ms (.success-check in globals.css).
 */
export function SuccessCheck({ className = "h-5 w-5 text-cielo" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`success-check ${className}`}>
      <circle cx="12" cy="12" r="10" pathLength={1} transform="rotate(-90 12 12)" />
      <path d="m7.8 12.4 2.9 2.8 5.6-6" pathLength={1} />
    </svg>
  );
}
