"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail } from "@arca/contracts";

import { Badge, Card, buttonClass, inputClass } from "@/components/app/ui";
import { formatCents, parseDollars } from "@/lib/app/claims";

import type { Draft } from "./useDraft";

// What the stages of a case share: their frame, their boxes and the form that sends one command.

export type StageProps = {
  claim: OpsClaimDetail;
  busy: OpsClaimCommandType | null;
  /** The command of these stages that was refused last. The page says why. */
  refused: OpsClaimCommandType | null;
  run: (command: OpsClaimCommand) => Promise<boolean>;
  /** Whether the case is in this stage. */
  now: boolean;
};

/** The frame of a stage. It can take the focus, since the button that moved the case here is no longer on the page. */
export function Stage({ title, description, now, children }: { title: string; description?: ReactNode; now: boolean; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={title}
      tabIndex={-1}
      data-stage
      data-now={now || undefined}
      className="scroll-mt-24 rounded-3xl focus-visible:outline-2 focus-visible:outline-cielo"
    >
      <Card title={title} description={description} actions={now && <Badge tone="info">Current stage</Badge>}>
        <div className="space-y-6">{children}</div>
      </Card>
    </div>
  );
}

export const SubHeading = ({ children }: { children: ReactNode }) => <h3 className="text-sm font-semibold">{children}</h3>;

/** A row of a list of amounts. */
export const Amount = ({ label, cents, total = false }: { label: string; cents: number; total?: boolean }) => (
  <div className={`flex justify-between gap-4 ${total ? "border-t border-marino/10 pt-1 font-semibold" : ""}`}>
    <dt className="min-w-0 break-words">{label}</dt>
    <dd className="tabular-nums">{formatCents(cents)}</dd>
  </div>
);

// -------------------------------------------------------------------------------------------------------------- what is wrong

const HIGHEST_CENTS = 1_000_000_000_00;

/** What is wrong with an amount, or null. */
export function amountProblem(text: string): string | null {
  const cents = parseDollars(text);
  if (cents === null) return "Enter an amount in dollars, such as 1,250 or 1,250.50.";
  return cents > HIGHEST_CENTS ? "This amount is too large." : null;
}

/** What is wrong with a text, or null. A text too long is told, never cut. `missing` says what to write when it is required. */
export function textProblem(text: string, max: number, missing?: string): string | null {
  const { length } = text.trim();
  if (length === 0) return missing ?? null;
  return length > max ? `Shorten this to ${max.toLocaleString("en-US")} characters: it has ${length.toLocaleString("en-US")}.` : null;
}

// --------------------------------------------------------------------------------------------------------------------- boxes

export function Box({
  label, value, onChange, hint, problem, rows, money = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  /** What is wrong with it, once it should be told. */
  problem?: string | null | false;
  /** With rows it is a box of several lines. */
  rows?: number;
  money?: boolean;
}) {
  const id = useId();
  const shared = {
    id, value, className: inputClass, "aria-invalid": problem ? true : undefined,
    "aria-describedby": [hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined,
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-marino/65">
          {hint}
        </p>
      )}
      {rows ? (
        <textarea {...shared} rows={rows} onChange={event => onChange(event.target.value)} />
      ) : (
        <input {...shared} inputMode={money ? "decimal" : undefined} autoComplete="off" onChange={event => onChange(event.target.value)} />
      )}
      {problem && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-rojo">
          {problem}
        </p>
      )}
    </div>
  );
}

/** One of a few answers. */
export function Choice<V extends string | boolean | null>({
  legend, options, value, onChange, problem,
}: {
  legend: string;
  options: readonly { value: V; label: string }[];
  value: V | null;
  onChange: (value: V) => void;
  problem?: string | null | false;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
        {options.map(option => (
          <label key={String(option.value)} className="flex items-center gap-2 py-1 text-sm">
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? `${name}-problem` : undefined}
              className="h-4 w-4 accent-marino"
            />
            {option.label}
          </label>
        ))}
      </div>
      {problem && (
        <p id={`${name}-problem`} role="alert" className="mt-1 text-sm text-rojo">
          {problem}
        </p>
      )}
    </fieldset>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 py-1 text-sm">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 accent-marino" />
      {label}
    </label>
  );
}

// ------------------------------------------------------------------------------------------------------------------- sending

/** Beside the button that was pressed: the reason is on the page, which may be out of sight from here. */
export const NotSaved = ({ children = "This was not saved. What you typed is still here." }: { children?: ReactNode }) => (
  <p className="text-sm text-rojo">{children}</p>
);

/**
 * The form of one command. With something wrong in it nothing is sent: the boxes say what, and the first of them takes the focus.
 * Its boxes rest while it is being saved, so nothing is typed that the save would then drop.
 */
export function StageForm({
  label, type, submit, valid, send, busy, refused, look = "secondary", blocked, children,
}: {
  label: string;
  type: OpsClaimCommandType;
  submit: string;
  valid: boolean;
  /** Sends the command and, once it is saved, clears the draft. */
  send: () => Promise<boolean>;
  busy: OpsClaimCommandType | null;
  refused: OpsClaimCommandType | null;
  look?: "primary" | "secondary" | "danger";
  /** Why it cannot be sent yet. */
  blocked?: string | null;
  /** The boxes, which tell what is wrong only once somebody tried to send them. */
  children: (tried: boolean) => ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tries]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (blocked) return;
    if (!valid) setTries(count => count + 1);
    else if (await send()) setTries(0);
  }

  return (
    <form ref={form} aria-label={label} noValidate onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={busy === type} className="min-w-0 space-y-4">
        {children(tries > 0)}
      </fieldset>
      {blocked && <p className="text-sm text-marino/75">{blocked}</p>}
      <button type="submit" disabled={busy !== null || Boolean(blocked)} className={buttonClass[look]}>
        {busy === type ? "Saving…" : submit}
      </button>
      {refused === type && busy === null && <NotSaved />}
    </form>
  );
}

/** A command that only takes a note, which it requires. */
export function StageNote({
  label, type, submit, hint, note, run, look, ...state
}: {
  label: string;
  type: "revise_settlement" | "reopen" | "return_decision";
  submit: string;
  hint: string;
  note: Draft<{ note: string }>;
  run: (note: string) => Promise<boolean>;
  look?: "secondary" | "danger";
  busy: OpsClaimCommandType | null;
  refused: OpsClaimCommandType | null;
}) {
  const wrong = textProblem(note.value.note, 4000, "Write why. It stays in the record.");
  return (
    <StageForm
      {...state}
      label={label}
      type={type}
      submit={submit}
      look={look}
      valid={!wrong}
      send={async () => {
        const saved = await run(note.value.note.trim());
        if (saved) note.clear();
        return saved;
      }}
    >
      {tried => <Box label="Why" hint={hint} rows={3} value={note.value.note} onChange={text => note.set("note", text)} problem={tried && wrong} />}
    </StageForm>
  );
}

/** Under a form with something typed and not saved. `children` is what the claim has saved, as it is read. */
export function DraftState<T>({ draft, editable, children }: { draft: Draft<T>; editable: boolean; children: ReactNode }) {
  if (!draft.dirty) return null;
  return (
    <div className="space-y-2 rounded-2xl bg-bruma p-4 text-sm">
      {!editable ? (
        <p>You typed changes here that are not saved. They come back when this can be edited again.</p>
      ) : draft.replaced ? (
        <>
          <p>Somebody else changed this while you were writing. Saving puts your version in the place of theirs.</p>
          <details>
            <summary className="cursor-pointer font-semibold">What is saved now</summary>
            <div className="mt-3">{children}</div>
          </details>
        </>
      ) : (
        <p>You have changes that are not saved.</p>
      )}
      <button
        type="button"
        onClick={event => {
          // This button goes away with what was typed.
          event.currentTarget.closest<HTMLElement>("[data-stage]")?.focus();
          draft.clear();
        }}
        className="font-semibold underline underline-offset-4"
      >
        Discard changes
      </button>
    </div>
  );
}
