"use client";

import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import {
  CLAIM_DEADLINES_MAX, CLAIM_DEADLINE_KINDS, CLAIM_FILES_MAX, DEMAND_KINDS,
  type ClaimDeadlineKind, type ClaimDocumentLink, type ConvertCircumstanceRequest, type DemandKind,
} from "@arca/contracts";

import { ClaimFileButton, ClaimFileList, type FileRow } from "@/components/app/claims/ClaimFiles";
import { Dialog, buttonClass, inputClass } from "@/components/app/ui";
import { DEADLINE_LABEL, DEMAND_LABEL } from "@/lib/app/claims";
import { policyToday } from "@/lib/app/policies";

type Deadline = { kind: ClaimDeadlineKind | ""; date: string };

/**
 * A logged circumstance on which somebody now demands. Its documents go up one by one before the rest is sent, as the API asks. What
 * was typed stays if the dialog is closed, or the change refused.
 */
export default function ConvertDialog({
  open, onClose, files, link, deadlinesHeld, allowed, sending, locked, problem, onUpload, onConvert,
}: {
  open: boolean;
  onClose: () => void;
  /** The documents of the demand that the claim already has. */
  files: FileRow[];
  link: (id: string) => Promise<ClaimDocumentLink>;
  /** How many deadlines the report has: these are added to them, and all together have a limit. */
  deadlinesHeld: number;
  allowed: boolean;
  sending: boolean;
  locked: boolean;
  problem: string | null;
  onUpload: (file: File) => Promise<void>;
  onConvert: (change: Omit<ConvertCircumstanceRequest, "revision">) => void;
}) {
  // Each time, since the page may have been open past midnight.
  const today = policyToday();
  const [kind, setKind] = useState<DemandKind | "">("");
  const [received, setReceived] = useState("");
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const full = files.length >= CLAIM_FILES_MAX;

  const missing = [
    ...(kind ? [] : ["what you received"]),
    ...(received ? [] : ["the day you received it"]),
    ...(files.length > 0 ? [] : ["a document of the demand"]),
    ...(deadlines.every(deadline => deadline.kind && deadline.date) ? [] : ["the kind and date of each deadline"]),
  ];

  const change = (index: number, patch: Partial<Deadline>) =>
    setDeadlines(list => list.map((deadline, at) => (at === index ? { ...deadline, ...patch } : deadline)));

  function convert(event: FormEvent) {
    event.preventDefault();
    if (!kind) return;
    onConvert({
      demand: { kind, receivedDate: received },
      deadlines: deadlines.flatMap(deadline => (deadline.kind ? [{ kind: deadline.kind, date: deadline.date }] : [])),
    });
  }

  return (
    <Dialog open={open} onClose={onClose} title="Add the demand you received">
      <form onSubmit={convert} className="space-y-5">
        <p>With a demand, ARCA handles this as an active claim.</p>
        <fieldset disabled={sending || !allowed} className="min-w-0 space-y-5">
          <label className="block">
            <span className="font-semibold">What did you receive?</span>
            <select required value={kind} onChange={event => setKind(event.target.value as DemandKind | "")} className={inputClass}>
              <option value="">Choose one</option>
              {DEMAND_KINDS.map(option => (
                <option key={option} value={option}>
                  {DEMAND_LABEL[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-semibold">When did you receive it?</span>
            <input
              type="date"
              required
              max={today}
              value={received}
              onChange={event => setReceived(event.target.value)}
              className={inputClass}
            />
          </label>
          <div className="space-y-3">
            <h3 className="font-semibold">Documents of the demand</h3>
            <p>
              Upload what the other side sent you. Do not upload your firm&apos;s own work product, notes or privileged
              communications. You can send up to {CLAIM_FILES_MAX} files, and a file cannot be removed once it is uploaded.
            </p>
            <ClaimFileList files={files} link={link} label="Documents of the demand" />
            {allowed && (
              <ClaimFileButton
                disabled={locked || full}
                hint={full ? `This claim already has ${CLAIM_FILES_MAX} files, the most it can have here.` : undefined}
                send={onUpload}
              >
                {files.length > 0 ? "Add another document" : "Upload a document"}
              </ClaimFileButton>
            )}
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Deadlines (optional)</h3>
            <p>
              Any date by which you have to answer the demand.
              {deadlinesHeld > 0 && " These are added to the ones in your report."}
            </p>
            {deadlines.map((deadline, index) => (
              <div key={index} role="group" aria-label={`Deadline ${index + 1}`} className="flex flex-wrap items-end gap-2">
                <label className="block min-w-0 flex-1 basis-40">
                  Set by
                  <select
                    value={deadline.kind}
                    onChange={event => change(index, { kind: event.target.value as Deadline["kind"] })}
                    className={inputClass}
                  >
                    <option value="">Choose one</option>
                    {CLAIM_DEADLINE_KINDS.map(option => (
                      <option key={option} value={option}>
                        {DEADLINE_LABEL[option]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0 flex-1 basis-40">
                  Date
                  <input
                    type="date"
                    // Without it the browser takes a year of six digits.
                    max="9999-12-31"
                    value={deadline.date}
                    onChange={event => change(index, { date: event.target.value })}
                    className={inputClass}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Remove deadline ${index + 1}`}
                  onClick={() => setDeadlines(list => list.filter((_, at) => at !== index))}
                  className="rounded-full p-2 hover:bg-marino/5"
                >
                  <X aria-hidden className="h-4 w-4" />
                </button>
              </div>
            ))}
            {deadlinesHeld + deadlines.length < CLAIM_DEADLINES_MAX && (
              <button
                type="button"
                onClick={() => setDeadlines(list => [...list, { kind: "", date: "" }])}
                className={buttonClass.secondary}
              >
                <Plus aria-hidden className="h-4 w-4" />
                Add a deadline
              </button>
            )}
          </div>
        </fieldset>
        {!allowed && <p className="font-semibold">A demand can no longer be added to this claim here.</p>}
        {problem && (
          <p role="alert" className="text-rojo">
            {problem}
          </p>
        )}
        {allowed && (
          <p aria-live="polite" className="text-marino/70">
            {missing.length > 0 && `Before you send: ${missing.join(", ")}.`}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonClass.secondary}>
            {allowed ? "Cancel" : "Close"}
          </button>
          {allowed && (
            <button type="submit" disabled={locked || missing.length > 0} className={buttonClass.primary}>
              {sending ? "Sending…" : "Send the demand"}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
