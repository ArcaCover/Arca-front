"use client";

import { useCallback, useState } from "react";
import { CLAIM_DECISIONS, type ClaimDecision, type OpsClaimProposalView } from "@arca/contracts";

import { useAccount } from "@/components/app/AppContext";
import { Badge, Dialog, buttonClass } from "@/components/app/ui";
import { FIRM_DECISION_LABEL, OPS_DECISION_LABEL, formatMoment } from "@/lib/app/claims";

import { Fact, Facts, personName } from "./CommandForm";
import { Box, Choice, NotSaved, Stage, StageForm, StageNote, SubHeading, textProblem, type StageProps } from "./stage-parts";
import { useDraft } from "./useDraft";

const RESULTS = CLAIM_DECISIONS.map(value => ({ value, label: OPS_DECISION_LABEL[value] }));
const EMPTY = { result: null as ClaimDecision | null, reason: "", message: "" };

/** The decision, in two steps: somebody proposes it, and a lead approves it or returns it (DN-15 §4). */
export default function Decision(props: StageProps) {
  const { claim, now } = props;
  // Held here, which stays on the page, so they survive the case leaving this stage and coming back.
  const proposal = useDraft(EMPTY);
  const returning = useDraft({ note: "" });
  const canPropose = claim.commands.includes("propose_decision");
  const open = claim.proposals.find(each => each.status === "open");
  const earlier = claim.proposals.filter(each => each.status !== "open");
  if (!canPropose && claim.proposals.length === 0) return null;

  return (
    <Stage title="Decision" now={now}>
      {open && <OpenProposal {...props} proposal={open} returning={returning} />}
      {canPropose && <ProposeForm {...props} draft={proposal} />}
      {earlier.length > 0 && (
        <div className="space-y-4">
          <SubHeading>{open || canPropose ? "Earlier proposals" : "Proposals"}</SubHeading>
          <ul className="space-y-4">
            {earlier.map(each => (
              <li key={each.id} className="rounded-2xl border border-marino/10 p-4">
                <Proposal proposal={each} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Stage>
  );
}

function ProposeForm({ busy, refused, run, draft }: StageProps & { draft: ReturnType<typeof useDraft<typeof EMPTY>> }) {
  const { result, reason, message } = draft.value;
  const wrong = {
    result: result ? null : "Choose a decision.",
    reason: textProblem(reason, 10000, "Write the reason."),
    message: textProblem(message, 10000, "Write what the firm will read."),
  };
  return (
    <StageForm
      label="Propose a decision"
      type="propose_decision"
      submit="Propose decision"
      look="primary"
      busy={busy}
      refused={refused}
      valid={Object.values(wrong).every(problem => !problem)}
      send={async () => {
        const saved = await run({ type: "propose_decision", result: result!, reason: reason.trim(), message: message.trim() });
        if (saved) draft.clear();
        return saved;
      }}
    >
      {tried => (
        <>
          <Choice
            legend="Proposed decision"
            options={RESULTS}
            value={result}
            onChange={value => draft.set("result", value)}
            problem={tried && wrong.result}
          />
          <Box
            label="Reason"
            hint="Stays inside ARCA."
            rows={5}
            value={reason}
            onChange={text => draft.set("reason", text)}
            problem={tried && wrong.reason}
          />
          <Box
            label="Message to the firm"
            hint="The firm reads this, as written."
            rows={5}
            value={message}
            onChange={text => draft.set("message", text)}
            problem={tried && wrong.message}
          />
        </>
      )}
    </StageForm>
  );
}

function OpenProposal({ claim, busy, refused, run, proposal, returning }: StageProps & {
  proposal: OpsClaimProposalView;
  returning: ReturnType<typeof useDraft<{ note: string }>>;
}) {
  const { me } = useAccount();
  const [approving, setApproving] = useState(false);
  // Stable, so the dialog keeps the focus while the page re-renders under it.
  const close = useCallback(() => setApproving(false), []);
  const canApprove = claim.commands.includes("approve_decision");
  const canReturn = claim.commands.includes("return_decision");

  async function approve() {
    await run({ type: "approve_decision", proposalId: proposal.id });
    // Refused or not: the page says why, and the proposal may no longer be the one shown here.
    close();
  }

  return (
    <div className="space-y-5">
      <Proposal proposal={proposal} />
      {canApprove ? (
        <div className="space-y-2">
          <button type="button" disabled={busy !== null} onClick={() => setApproving(true)} className={buttonClass.primary}>
            Approve…
          </button>
          {refused === "approve_decision" && busy === null && <NotSaved>The decision was not approved.</NotSaved>}
        </div>
      ) : (
        <p className="text-sm">It waits for a claims lead, who approves it or returns it.</p>
      )}
      {canReturn && (
        <div className="border-t border-marino/10 pt-5">
          <StageNote
            label="Return the proposal"
            type="return_decision"
            submit="Return to coverage review"
            hint="What has to change. It stays inside ARCA."
            note={returning}
            run={note => run({ type: "return_decision", proposalId: proposal.id, note })}
            busy={busy}
            refused={refused}
          />
        </div>
      )}
      <Dialog
        open={approving && canApprove}
        onClose={close}
        title="Approve this decision?"
        description="The firm is told as soon as you approve it. A later decision is added to it, and does not erase it."
        footer={
          <>
            <button type="button" onClick={close} className={buttonClass.secondary}>
              Cancel
            </button>
            <button type="button" disabled={busy !== null} onClick={() => void approve()} className={buttonClass.primary}>
              {busy === "approve_decision" ? "Approving…" : "Approve and tell the firm"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {proposal.proposedBy.userId === me.user.id && (
            <p className="rounded-2xl bg-oro/25 p-3">
              You proposed this decision yourself. The record will say that you also approved it.
            </p>
          )}
          <p>
            The firm will read: <strong>{FIRM_DECISION_LABEL[proposal.result]}</strong>
          </p>
          <blockquote className="whitespace-pre-wrap break-words border-l-2 border-marino/20 pl-4">{proposal.message}</blockquote>
        </div>
      </Dialog>
    </div>
  );
}

const STATUS = { open: "Waiting for approval", approved: "Approved", returned: "Returned" } as const;

function Proposal({ proposal }: { proposal: OpsClaimProposalView }) {
  const { reviewedBy, reviewedAt } = proposal;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{OPS_DECISION_LABEL[proposal.result]}</p>
        <Badge tone={proposal.status === "open" ? "gold" : "neutral"}>{STATUS[proposal.status]}</Badge>
      </div>
      <p className="break-words text-sm text-marino/75">
        Proposed by {personName(proposal.proposedBy)} on {formatMoment(proposal.proposedAt)}.
        {reviewedBy && reviewedAt && ` ${STATUS[proposal.status]} by ${personName(reviewedBy)} on ${formatMoment(reviewedAt)}.`}
        {proposal.selfApproved && " The same person proposed it and approved it."}
      </p>
      <Facts>
        <Fact label="Reason, inside ARCA" wide>{proposal.reason}</Fact>
        <Fact label="Message to the firm" wide>{proposal.message}</Fact>
        {proposal.reviewNote && <Fact label="Why it was returned" wide>{proposal.reviewNote}</Fact>}
      </Facts>
    </div>
  );
}
