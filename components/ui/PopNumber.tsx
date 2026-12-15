import type { CSSProperties } from "react";

/**
 * A figure whose digits pop in one after the other, and where only the digits that changed pop again. The text itself is one
 * hidden string, so a screen reader (or an aria-live around it) reads the final figure once and never its steps; the visible
 * digits are drawn from `data-char` in globals.css.
 */
export function PopNumber({ children, className = "" }: { children: string | number; className?: string }) {
  const text = String(children);
  return (
    <span className={`relative inline-block whitespace-nowrap ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {[...text].map((char, index) => (
          <span key={`${index}${char}`} data-char={char} className="pop-char" style={{ "--pop-index": index } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}
