"use client";

import { useState } from "react";

import { buttonClass } from "@/components/app/ui";

import { Box, NotSaved, Stage, textProblem, type StageProps } from "./stage-parts";

const MOVES = [
  { type: "start_coverage_review", label: "Start the coverage review" },
  { type: "start_investigation", label: "Start an investigation" },
  { type: "send_to_decision", label: "Send to decision" },
  { type: "start_response", label: "Start the response" },
] as const;
type Move = (typeof MOVES)[number]["type"];

/** What the stage being left has to have. The API checks it, and says what is missing. */
function hintOf(offered: readonly Move[]): string {
  if (offered.includes("start_coverage_review")) return "The review starts once the claim's category is confirmed.";
  if (offered.includes("start_investigation")) {
    return "Leaving the coverage review takes an assigned handler, the three checks, at least one coverage and a reserve. " +
      "Investigate when ARCA has to find out what the AI did; otherwise send it to decision.";
  }
  if (offered.includes("send_to_decision")) return "Leaving the investigation takes its six texts, with the coverage checks and the reserve.";
  return "The response is where the defense, its costs and the settlement are worked.";
}

/** The moves that take the case to another stage, with one note for whichever is chosen. */
export default function NextStep({ claim, busy, refused, run, unsaved }: Omit<StageProps, "now"> & {
  /** Something typed in the stage being left is not saved: the move would leave it behind. */
  unsaved: boolean;
}) {
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const offered = MOVES.filter(move => claim.commands.includes(move.type));
  if (offered.length === 0) return null;
  const wrong = textProblem(note, 4000);

  async function go(type: Move) {
    setTried(true);
    if (!wrong && (await run({ type, note: note.trim() || null }))) setNote("");
  }

  return (
    <Stage title="Next step" description={hintOf(offered.map(move => move.type))} now={false}>
      <Box label="Note for the record (optional)" rows={2} value={note} onChange={setNote} problem={tried && wrong} />
      {unsaved && <p className="text-sm">Save or discard the changes above first: this step works with what is saved.</p>}
      <div className="flex flex-wrap gap-2">
        {offered.map(move => (
          <button
            key={move.type}
            type="button"
            disabled={busy !== null || unsaved}
            onClick={() => void go(move.type)}
            className={move.type === "start_investigation" ? buttonClass.secondary : buttonClass.primary}
          >
            {busy === move.type ? "Moving…" : move.label}
          </button>
        ))}
      </div>
      {offered.some(move => move.type === refused) && busy === null && <NotSaved>The case did not move.</NotSaved>}
    </Stage>
  );
}
