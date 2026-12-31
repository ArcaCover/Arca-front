import { useId } from "react";

import { inputClass } from "@/components/app/ui";

/** Whether the contract would take this text: it trims, asks for something, and has a limit. */
export const fits = (text: string, max: number) => text.trim().length > 0 && text.trim().length <= max;

/**
 * A text box with a limit that is told, not enforced: `maxLength` would cut the end of a pasted text without a word.
 */
export function LongText({
  label, value, onChange, max, readOnly = false,
}: { label: string; value: string; onChange: (value: string) => void; max: number; readOnly?: boolean }) {
  const id = useId();
  const length = value.trim().length;
  const over = length > max;
  return (
    <div className="text-sm">
      <label htmlFor={id} className="block whitespace-pre-line break-words font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={5}
        value={value}
        readOnly={readOnly}
        aria-invalid={over}
        aria-describedby={`${id}-count`}
        onChange={event => onChange(event.target.value)}
        className={inputClass}
      />
      <p id={`${id}-count`} className={`mt-1 text-xs ${over ? "text-rojo" : "text-marino/65"}`}>
        {length.toLocaleString("en-US")} of {max.toLocaleString("en-US")} characters
      </p>
    </div>
  );
}
