"use client";

import { useEffect, useRef, useState } from "react";
import type { ClaimState, OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail } from "@arca/contracts";

import { Card, useToast } from "@/components/app/ui";
import { formatMoment } from "@/lib/app/claims";

import Coverage, { savedReserve } from "./Coverage";
import Decision from "./Decision";
import Investigation, { savedInvestigation } from "./Investigation";
import NextStep from "./NextStep";
import Outcome from "./Outcome";
import Payment from "./Payment";
import Response, { savedResponse } from "./Response";
import { useDraft } from "./useDraft";

type Props = {
  claim: OpsClaimDetail;
  busy: OpsClaimCommandType | null;
  /** True when it was applied. The page tells why one was refused. */
  run: (command: OpsClaimCommand) => Promise<boolean>;
};

type StageKey = "coverage" | "investigation" | "decision" | "response" | "payment" | "outcome";
/** Where the case is, to mark it and to put the focus there. What can be done is only ever read from `commands`. */
const STAGE_OF: Partial<Record<ClaimState, StageKey>> = {
  coverage_review: "coverage", investigation: "investigation", decision_pending: "decision", accepted: "decision", partial: "decision",
  denied: "decision", response_active: "response", settlement_agreed: "payment", payment_pending: "payment", resolved: "outcome",
  closed: "outcome",
};

/** What is said once each one is applied. */
const SAID: Partial<Record<OpsClaimCommandType, string>> = {
  save_coverage: "The coverage checks are saved.", set_reserve: "The reserve is set.", save_investigation: "The investigation is saved.",
  start_coverage_review: "The coverage review started.", start_investigation: "The investigation started.",
  send_to_decision: "The case is ready for a decision.", propose_decision: "The decision is proposed.",
  approve_decision: "The decision is approved, and the firm can read it.", return_decision: "The proposal went back to coverage review.",
  start_response: "The response started.", save_response: "The response is saved.", agree_settlement: "The settlement is agreed.",
  compute_payable: "The payable is computed.", revise_settlement: "The case is back in the response.", resolve: "The claim is resolved.",
  reopen: "The claim is open again, in triage.",
};

/** The stages of a case after triage, each with what it saved and, while it is open, its form. */
export default function CaseStages(props: Props) {
  // What was typed for one claim never shows up in another.
  return <Stages key={props.claim.id} {...props} />;
}

function Stages({ claim, busy, run }: Props) {
  // The drafts of what a move would leave behind are held here, so the move can say so. Every stage stays mounted, and shows nothing
  // until the case reaches it: what was typed in one survives the commands of the others.
  const coverage = useDraft(claim.coverage);
  const reserve = useDraft(savedReserve(claim));
  const investigation = useDraft(savedInvestigation(claim));
  const response = useDraft(savedResponse(claim));
  const { root, refused, send } = useCommands(run);

  const can = (type: OpsClaimCommandType) => claim.commands.includes(type);
  const shared = (stage: StageKey) => ({ claim, busy, refused, run: send, now: STAGE_OF[claim.state] === stage });
  const unsaved =
    (can("save_coverage") && (coverage.dirty || reserve.dirty)) || (can("save_investigation") && investigation.dirty);

  return (
    <div ref={root} tabIndex={-1} className="space-y-6 focus-visible:outline-none">
      {claim.reviewRequest && (
        <Card title="The firm asked for a review" description={`After a denial, on ${formatMoment(claim.reviewRequest.at)}.`}>
          <p className="whitespace-pre-wrap break-words text-sm">{claim.reviewRequest.reason}</p>
        </Card>
      )}
      <Coverage {...shared("coverage")} draft={coverage} reserve={reserve} />
      <Investigation {...shared("investigation")} draft={investigation} />
      <Decision {...shared("decision")} />
      <NextStep claim={claim} busy={busy} refused={refused} run={send} unsaved={unsaved} />
      <Response {...shared("response")} draft={response} />
      <Payment {...shared("payment")} unsaved={can("save_response") && response.dirty} />
      <Outcome {...shared("outcome")} />
      {claim.state === "circumstance_noted" && (
        <p className="text-sm">This is a circumstance: its coverage is reviewed if it becomes a claim.</p>
      )}
      {claim.state === "withdrawn" && <p className="text-sm">This claim was withdrawn. Nothing more is decided on it.</p>}
    </div>
  );
}

/** Sends the commands of the stages: remembers the one refused, and finds the focus a place when its button is gone. */
function useCommands(run: Props["run"]) {
  const notify = useToast();
  const root = useRef<HTMLDivElement>(null);
  const from = useRef<Element | null>(null);
  const [refused, setRefused] = useState<OpsClaimCommandType | null>(null);
  const [answers, setAnswers] = useState(0);

  // A button at rest loses the focus while its command is on its way. Back to it, or to the stage the case is in now if the button went.
  useEffect(() => {
    if (!answers || (document.activeElement && document.activeElement !== document.body)) return;
    const back = from.current;
    if (back instanceof HTMLElement && back.isConnected && !back.matches(":disabled")) back.focus();
    else (root.current?.querySelector<HTMLElement>("[data-now]") ?? root.current)?.focus();
  }, [answers]);

  async function send(command: OpsClaimCommand) {
    from.current = document.activeElement;
    const saved = await run(command);
    setRefused(saved ? null : command.type);
    setAnswers(count => count + 1);
    const said = saved && SAID[command.type];
    if (said) notify(said);
    return saved;
  }
  return { root, refused, send };
}
