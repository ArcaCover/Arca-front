"use client";

import { useState } from "react";

import { useUnsaved } from "@/components/app/claims/useUnsaved";

export type Draft<T> = {
  /** What the boxes hold: what was typed, and the claim's own value in every box nobody touched. */
  value: T;
  /** Something typed is not what the claim has. */
  dirty: boolean;
  /** Somebody else saved another value over which this was being typed: saving now takes the place of theirs. */
  replaced: boolean;
  set: <K extends keyof T>(key: K, value: T[K]) => void;
  /** Drops what was typed. After its own save, or when the person discards it: no other write touches it. */
  clear: () => void;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What somebody types over the saved values of a stage. Only the boxes touched are held, so the rest follow the claim. */
export function useDraft<T extends object>(saved: T): Draft<T> {
  const [typed, setTyped] = useState<{ [K in keyof T]?: { value: T[K]; over: T[K] } }>({});
  const value = { ...saved };
  let dirty = false;
  let replaced = false;
  for (const key of Object.keys(typed) as (keyof T)[]) {
    const entry = typed[key];
    if (!entry) continue;
    value[key] = entry.value;
    if (same(entry.value, saved[key])) continue;
    dirty = true;
    if (!same(entry.over, saved[key])) replaced = true;
  }
  useUnsaved(dirty, true);
  return {
    value, dirty, replaced,
    set: (key, next) => setTyped(current => ({ ...current, [key]: { value: next, over: (current[key] ?? { over: saved[key] }).over } })),
    clear: () => setTyped({}),
  };
}
