"use client";

import { useState, type FormEvent } from "react";

import { LongText, fits } from "@/components/app/claims/LongText";
import { Dialog, buttonClass } from "@/components/app/ui";
import { formatDay } from "@/lib/app/claims";

const REASON_MAX = 2000;

/** Asks ARCA to look again at a claim that is not covered. The reason stays if the dialog is closed, or the request refused. */
export default function ReviewDialog({
  open, onClose, until, allowed, sending, locked, problem, onAsk,
}: {
  open: boolean;
  onClose: () => void;
  /** The last day to ask. */
  until: string | null;
  allowed: boolean;
  sending: boolean;
  locked: boolean;
  problem: string | null;
  onAsk: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  function ask(event: FormEvent) {
    event.preventDefault();
    onAsk(reason.trim());
  }

  return (
    <Dialog open={open} onClose={onClose} title="Ask for a review">
      <form onSubmit={ask} className="space-y-4">
        <p>
          ARCA will look at your claim again. You can ask for this once per claim{until && `, until ${formatDay(until)}`}.
        </p>
        <LongText
          label="Why should ARCA review the decision?"
          value={reason}
          max={REASON_MAX}
          readOnly={sending}
          onChange={setReason}
        />
        {!allowed && <p className="font-semibold">A review can no longer be requested on this claim. Your text is here to copy.</p>}
        {problem && (
          <p role="alert" className="text-rojo">
            {problem}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={buttonClass.secondary}>
            {allowed ? "Cancel" : "Close"}
          </button>
          {allowed && (
            <button type="submit" disabled={locked || !fits(reason, REASON_MAX)} className={buttonClass.primary}>
              {sending ? "Sending…" : "Send the request"}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
