import type { ComponentPropsWithoutRef } from "react";

import { CheckTick } from "@/components/ui/CheckTick";

/**
 * A native checkbox drawn in marino, with a tick that draws itself. It is still the browser's input: focus, keyboard, label and
 * every attribute are its own, and high-contrast modes get the system's drawing back. `className` places the 16px box.
 */
export function Checkbox({ checked, className = "", ...input }: Omit<ComponentPropsWithoutRef<"input">, "type" | "checked"> & { checked: boolean }) {
  return (
    <span className={`relative inline-grid h-4 w-4 shrink-0 place-items-center ${className}`}>
      <input
        {...input}
        type="checkbox"
        checked={checked}
        className="absolute inset-0 m-0 h-4 w-4 cursor-pointer appearance-none rounded-[4px] border border-marino/45 bg-white checked:border-marino checked:bg-marino focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marino disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-colors forced-colors:appearance-auto"
      />
      <CheckTick checked={checked} className="pointer-events-none relative h-3 w-3 text-white forced-colors:hidden" />
    </span>
  );
}
