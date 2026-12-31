"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import type { OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail } from "@arca/contracts";

import { fits } from "@/components/app/claims/LongText";
import { useUnsaved } from "@/components/app/claims/useUnsaved";
import { buttonClass, inputClass, useToast } from "@/components/app/ui";
import { textProblem } from "./stage-parts";

// The pieces the parts of a case share: a form that sends one command, its boxes, and the facts beside them.

/** What each part of a case is given: the claim as it stands, the command on its way, and how to send one. */
export type CaseWork = {
  claim: OpsClaimDetail;
  busy: OpsClaimCommandType | null;
  /** True when the command was applied. */
  run: (command: OpsClaimCommand) => Promise<boolean>;
};

/**
 * One command and what it takes. The form is shown only while the API offers the command. Its text belongs to whoever renders it, which
 * never unmounts it: when the claim moves on under somebody who was writing, the text stays on screen, without the button.
 */
export function CommandForm({
  claim, busy, run, command, title, intro, submit, saved, ready = true, dirty, build, clear, folded = true, children,
}: CaseWork & {
  command: OpsClaimCommandType;
  title: string;
  intro?: ReactNode;
  submit: string;
  /** Said once it is applied. */
  saved: string;
  /** Whether what the command needs is there. */
  ready?: boolean;
  /** Whether somebody wrote something here that is not saved. */
  dirty: boolean;
  build: () => OpsClaimCommand;
  clear: () => void;
  /** Behind its title until it is opened. */
  folded?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const notify = useToast();
  const [open, setOpen] = useState(!folded);
  const [applied, setApplied] = useState(0);
  const toggle = useRef<HTMLButtonElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useUnsaved(dirty, true);
  // The boxes are off while the command is on its way, which takes the focus out of them: it comes back here.
  useEffect(() => {
    if (applied) (toggle.current ?? button.current)?.focus();
  }, [applied]);

  const offered = claim.commands.includes(command);
  if (!offered && !dirty) return null;
  const shown = open || !offered;
  const sending = busy === command;

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!offered || !ready || !(await run(build()))) return;
    clear();
    setOpen(!folded);
    setApplied(count => count + 1);
    notify(saved);
  }

  return (
    <div className="rounded-2xl border border-marino/10 p-4">
      <h3 className="text-sm font-semibold">
        {folded ? (
          <button
            ref={toggle}
            type="button"
            aria-expanded={shown}
            aria-controls={`${id}-form`}
            onClick={() => setOpen(!open)}
            className="flex w-full items-center justify-between gap-3 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cielo"
          >
            {title}
            <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 ${shown ? "rotate-180" : ""}`} />
          </button>
        ) : (
          title
        )}
      </h3>
      <form id={`${id}-form`} aria-label={title} hidden={!shown} onSubmit={send} className="mt-3">
        {intro && <p className="mb-4 max-w-2xl text-sm text-marino/70">{intro}</p>}
        <fieldset disabled={sending} className="min-w-0 space-y-4">
          {children}
        </fieldset>
        {offered ? (
          <button ref={button} type="submit" disabled={busy !== null || !ready} className={`${buttonClass.primary} mt-4`}>
            {sending ? "Saving…" : submit}
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-sm">The claim no longer takes this. What you wrote was not saved; copy it if you need it.</p>
            <button type="button" onClick={clear} className={buttonClass.secondary}>
              Clear it
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

/** A command that takes a note and nothing else. */
export function NoteForm({
  label, optional = false, build, ...form
}: CaseWork & {
  command: OpsClaimCommandType;
  title: string;
  intro?: ReactNode;
  submit: string;
  saved: string;
  label: string;
  optional?: boolean;
  build: (note: string) => OpsClaimCommand;
}) {
  const [note, setNote] = useState("");
  return (
    <CommandForm
      {...form}
      ready={fits(note, NOTE_MAX) || (optional && note.trim() === "")}
      dirty={note.trim() !== ""}
      build={() => build(note.trim())}
      clear={() => setNote("")}
    >
      <TextBox label={label} optional={optional} max={NOTE_MAX} value={note} onChange={setNote} />
    </CommandForm>
  );
}

/** The contract's limit of a note. */
export const NOTE_MAX = 4000;

/** The `max` of a date that has no other. Without it the browser takes a year of six digits. */
export const LAST_DAY = "9999-12-31";

export function Label({ text, optional = false, children }: { text: string; optional?: boolean; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="font-semibold">{text}</span>
      {optional && <span className="ml-1 text-marino/65">(optional)</span>}
      {children}
    </label>
  );
}

/** A box that says when its text is over the limit, and keeps all of it. The form it is in cannot be sent until it fits. */
export function TextBox({
  label, value, onChange, max, rows = 3, optional = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  /** With one row it is a box of a single line. */
  rows?: number;
  optional?: boolean;
}) {
  const id = useId();
  const problem = textProblem(value, max);
  const shared = {
    value, required: !optional, className: inputClass, "aria-invalid": problem ? true : undefined,
    "aria-describedby": problem ? `${id}-problem` : undefined,
  };
  return (
    <div className="min-w-0">
      <Label text={label} optional={optional}>
        {rows === 1 ? (
          <input {...shared} onChange={event => onChange(event.target.value)} />
        ) : (
          <textarea {...shared} rows={rows} onChange={event => onChange(event.target.value)} />
        )}
      </Label>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-rojo">
          {problem}
        </p>
      )}
    </div>
  );
}

/** A list somebody fills row by row. `min` rows cannot be removed. */
export function Rows<T>({
  items, onChange, blank, min = 0, max, add, name, children,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  blank: T;
  min?: number;
  max: number;
  /** The words of the button that adds one. */
  add: string;
  /** What one row is called: "Deadline 2". */
  name: string;
  children: (item: T, change: (patch: Partial<T>) => void, name: string) => ReactNode;
}) {
  const adder = useRef<HTMLButtonElement>(null);
  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const row = `${name} ${index + 1}`;
        return (
          <div key={index} role="group" aria-label={row} className="flex items-start gap-2 rounded-2xl bg-bruma p-3">
            <div className="min-w-0 flex-1 space-y-3">
              {children(item, patch => onChange(items.map((other, at) => (at === index ? { ...other, ...patch } : other))), row)}
            </div>
            {items.length > min && (
              <button
                type="button"
                aria-label={`Remove ${row.toLowerCase()}`}
                onClick={() => {
                  onChange(items.filter((_, at) => at !== index));
                  // The button goes with its row, so the focus moves to the one that stays.
                  adder.current?.focus();
                }}
                className="rounded-full p-1.5 hover:bg-marino/5"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            )}
          </div>
        );
      })}
      {/* Never disabled: the focus comes here when a row goes. */}
      <button
        ref={adder}
        type="button"
        onClick={() => items.length < max && onChange([...items, blank])}
        aria-disabled={items.length >= max}
        className={`${buttonClass.secondary} aria-disabled:cursor-not-allowed aria-disabled:opacity-55`}
      >
        <Plus aria-hidden className="h-4 w-4" />
        {add}
      </button>
    </div>
  );
}

export function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>;
}

/** A labelled fact, with the line breaks somebody typed. `wide` takes the whole row. */
export function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-xs font-semibold text-marino/70">{label}</dt>
      <dd className="mt-1 whitespace-pre-line break-words text-sm">{children}</dd>
    </div>
  );
}

/** Whoever did something. The email goes when the person's account does. */
export const personName = (person: { email: string | null }) => person.email ?? "Deleted account";
